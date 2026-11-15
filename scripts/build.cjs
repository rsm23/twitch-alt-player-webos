const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist', 'app');
if (!output.startsWith(root + path.sep) || output !== path.join(root, 'dist', 'app')) throw new Error('Unexpected build output path.');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
fs.cpSync(path.join(root, 'app'), output, { recursive: true });
const core = fs.readFileSync(path.join(root, 'app/playback/hls-core.js'), 'utf8');
const adapter = fs.readFileSync(path.join(root, 'app/webOSUserScripts/userScript.js'), 'utf8');
const addons = fs.readFileSync(path.join(root, 'app/addons/chat-rewards.js'), 'utf8');
fs.writeFileSync(path.join(output, 'webOSUserScripts/userScript.js'), core + '\n' + addons + '\n' + adapter);
fs.copyFileSync(path.join(root, 'THIRD_PARTY_NOTICES.txt'), path.join(output, 'THIRD_PARTY_NOTICES.txt'));

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([size, name, data, crc]);
}
function icon(size) {
  const pixels = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inside = x >= size * 0.36 && x <= size * 0.72 &&
        Math.abs(y - size * 0.5) <= (size * 0.72 - x) * 0.8;
      const offset = y * (size * 4 + 1) + 1 + x * 4;
      const color = inside ? [255, 255, 255, 255] : [111, 36, 214, 255];
      for (let c = 0; c < 4; c++) pixels[offset + c] = color[c];
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}
fs.writeFileSync(path.join(output, 'icon.png'), icon(80));
fs.writeFileSync(path.join(output, 'largeIcon.png'), icon(130));
fs.mkdirSync(path.join(root, 'artifacts'), { recursive: true });
console.log('Built ' + output);
