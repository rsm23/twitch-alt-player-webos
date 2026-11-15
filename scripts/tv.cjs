const { Client } = require('ssh2');
const fs = require('node:fs');
const path = require('node:path');
const host = process.env.TV_HOST?.trim();
  if (!host) {
    console.error('Set TV_HOST to your TV hostname or IP address.');
    process.exit(1);
  }
const command = process.argv[2] || 'info';
const conn = new Client();
const commands = {
  info: 'id; node --version; luna-send -n 1 luna://com.webos.service.tv.systemproperty/getSystemInfo \'{"keys":["modelName","sdkVersion","firmwareVersion"]}\'',
  list: 'luna-send -n 1 luna://com.webos.applicationManager/listApps \'{}\'',
  launch: 'luna-send -n 1 luna://com.webos.applicationManager/launch \'{"id":"org.twitch.altplayer.tv"}\'',
  close: 'luna-send -n 1 luna://com.webos.applicationManager/closeByAppId \'{"id":"org.twitch.altplayer.tv"}\'',
};
function exec(cmd, quiet = false) {
  return new Promise((resolve, reject) => conn.exec(cmd, (err, stream) => {
    if (err) return reject(err);
    let output = '';
    stream.on('data', data => { output += data; if (!quiet) process.stdout.write(data); });
    stream.stderr.on('data', data => process.stderr.write(data));
    stream.on('close', code => code ? reject(new Error('Remote command failed: ' + code)) : resolve(output));
  }));
}
async function appStatus() {
  const output = await exec(commands.list, true);
  const result = JSON.parse(output);
  if (!result.returnValue) throw new Error(result.errorText || 'Could not query installed apps.');
  const app = result.apps.find(app => app.id === 'org.twitch.altplayer.tv');
  return app ? { installed: true, id: app.id, title: app.title, version: app.version, folderPath: app.folderPath, main: app.main } : { installed: false };
}
function uploadOverSSH(local) {
  return new Promise((resolve, reject) => conn.exec('cat > /tmp/twitch-alt-player.ipk', (err, stream) => {
    if (err) return reject(err);
    const source = fs.createReadStream(local);
    source.on('error', reject);
    stream.on('error', reject);
    stream.resume();
    stream.stderr.on('data', data => process.stderr.write(data));
    stream.on('close', code => code ? reject(new Error('Package transfer failed: ' + code)) : resolve());
    source.pipe(stream);
  }));
}
conn.on('ready', async () => {
  try {
    if (command === 'install') {
      const foreground = JSON.parse(await exec('timeout 5 luna-send -n 1 luna://com.webos.applicationManager/getForegroundAppInfo \'{}\'', true));
      if (!foreground.returnValue) throw new Error('Could not verify the TV foreground app; installation was skipped.');
      if (foreground.appId === 'org.twitch.altplayer.tv') throw new Error('Twitch Alt Player is currently in the foreground. Close it before installing so playback is not interrupted.');
      const artifact = fs.readdirSync('artifacts').filter(x => /^org\.twitch\.altplayer\.tv_.*\.ipk$/.test(x)).sort().pop();
      if (!artifact) throw new Error('Run npm run package first.');
      const local = path.resolve('artifacts', artifact);
      const expectedVersion = JSON.parse(fs.readFileSync(path.resolve('app/appinfo.json'), 'utf8')).version;
      await uploadOverSSH(local);
      await exec('timeout 15 luna-send -n 1 -w 10000 luna://com.webos.appInstallService/dev/install \'{"id":"org.twitch.altplayer.tv","ipkUrl":"/tmp/twitch-alt-player.ipk","subscribe":true}\'');
      let status;
      for (let attempt = 0; attempt < 20; attempt++) {
        status = await appStatus();
        if (status.installed && status.version === expectedVersion) break;
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      console.log(JSON.stringify(status, null, 2));
      if (!status.installed || status.version !== expectedVersion) throw new Error('TV has not registered app version ' + expectedVersion + '.');
    } else if (command === 'status') {
      console.log(JSON.stringify(await appStatus(), null, 2));
    } else if (command === 'exec') {
      if (!process.argv[3]) throw new Error('Supply a remote command.');
      await exec(process.argv[3]);
    } else {
      if (!commands[command]) throw new Error('Use info, install, launch, close, status, list, or exec.');
      await exec(commands[command]);
    }
  } catch (err) { console.error(err.message); process.exitCode = 1; }
  finally { conn.end(); }
});
conn.on('error', err => { console.error(err.message); process.exitCode = 1; });
const options = { host, port: 22, username: 'root', readyTimeout: 10000 };
const localKey = path.join(require('node:os').homedir(), '.ssh', 'id_ed25519');
if (process.env.TV_SSH_KEY) options.privateKey = fs.readFileSync(process.env.TV_SSH_KEY);
else if (process.env.TV_PASSWORD) options.password = process.env.TV_PASSWORD;
else if (fs.existsSync(localKey)) options.privateKey = fs.readFileSync(localKey);
else {
    console.error('Set TV_SSH_KEY or TV_PASSWORD to authenticate with your TV.');
    process.exit(1);
  }
conn.connect(options);
