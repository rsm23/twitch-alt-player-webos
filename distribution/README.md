# No Ads Purple for LG webOS

![No Ads Purple](https://github.com/rsm23/violet-no-ads-webos/releases/latest/download/icon.png)

This repository hosts the installation packages and Homebrew Channel catalog. See [the No Ads Purple source code](https://github.com/rsm23/twitch-alt-player-webos) for development, tests and build instructions.

## Install with webOS Homebrew Channel

You need an LG webOS TV with internet access and **Homebrew Channel**. No Ads Purple runs on the TV without a computer or root access. If you already have Homebrew Channel, start at step 1.

1. Open **Homebrew Channel** on the TV. Go to **Settings → Repositories → Add repository**.
2. Enter this entire catalog URL, including `apps.json`, and select **Add repository** again.

   ```text
   https://github.com/rsm23/violet-no-ads-webos/releases/latest/download/apps.json
   ```

3. Go back to the catalog, select **No Ads Purple** and choose **Install**.
4. Open **No Ads Purple** from the LG Home screen. Installation leaves it closed. You can browse signed out or use Twitch’s on-screen sign-in instructions for follows, chat and rewards.

### If you need Homebrew Channel first

If your TV is already set up for sideloading, follow the [Homebrew Channel installation guide](https://github.com/webosbrew/webos-homebrew-channel#installation). Otherwise, you can use LG Developer Mode to get started.

1. Install **Developer Mode** from the LG Content Store. Sign in with an LG developer account, enable **Dev Mode Status** and let the TV restart. See [LG’s Developer Mode guide](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app).
2. On a computer on the same network, open [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest). Add your TV using the address shown in Developer Mode. Turn on **Key Server** and enter the TV’s passphrase in Dev Manager when prompted.
3. Download the `.ipk` from the [latest Homebrew Channel release](https://github.com/webosbrew/webos-homebrew-channel/releases/latest) and install it with Dev Manager. Open Homebrew Channel and follow steps 1–4 above. To skip the catalog, install the [No Ads Purple release IPK](https://github.com/rsm23/violet-no-ads-webos/releases/latest) directly instead.

Keep your Developer Mode session active. LG can remove sideloaded apps when it expires.

### Updates and troubleshooting

- **Update** — Close No Ads Purple, open its Homebrew Channel listing and select **Update**. The catalog URL stays the same. The app ID is `org.twitch.altplayer.tv`, so updates replace earlier versions in place and leave the official Twitch app alone.
- **Missing listing** — Check that the saved URL ends in `/latest/download/apps.json`. The catalog is hosted separately from the source code. Reopen Homebrew Channel and check the TV’s internet connection.
- **Update disabled** — The installed version may already be current. Press **5** on the app’s details screen to enable **Reinstall**.
- **Download failed** — Use the [latest release](https://github.com/rsm23/violet-no-ads-webos/releases/latest) for a manual install. Compare the IPK’s SHA-256 with the value in the release notes or manifest before installing.

## Features

- Twitch TV navigation, sign-in, chat, quality selection and remote controls.
- Original full-quality playback, with temporary alternate playback during detected ad breaks.
- BetterTTV global and channel emotes.
- Automatic claims for available channel-point bonus chests and eligible earned time-based Drops.

Ad avoidance depends on Twitch continuing to serve the alternate stream. In-stream sponsorships remain part of the broadcast. Drops still require the necessary watch time, eligibility and any game-account linking.

This is an unofficial app, unaffiliated with Twitch or BetterTTV. It loads Twitch's remotely served TV interface; that website is not bundled in the package.
