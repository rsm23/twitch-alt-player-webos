# Twitch Alt Player for LG webOS

This app loads Twitch's TV interface from `https://lg.tv.twitch.tv/` and replaces the way live playback obtains its stream. Twitch continues to provide the home page, search, channel pages, sign-in, follows, chat, quality menu and player controls.

Normal viewing uses Twitch's original stream and complete quality selection. When ad segments appear, the adapter temporarily uses the `streamPlaybackAccessToken` / `picture-by-picture` method from [zixload/Twitch-Alt-Player](https://github.com/zixload/Twitch-Alt-Player). It continues checking the normal stream during the break and automatically returns to the selected normal quality when clean content resumes. Twitch's video renderer and controls stay in place throughout.

## Chat and reward claims

Version 0.3.0 adds BetterTTV global, shared and channel emotes, including animated emotes, through [BetterTTV's public API](https://betterttv.com/developers). This is a TV integration; the desktop extension bundle is not included.

All three features are enabled by default:

- BetterTTV emotes render inside chat messages. Native Twitch text nodes, usernames, controls and focus are preserved.
- Available channel-point bonus chests are checked approximately once per minute while watching a channel. These are free bonus claims; existing points are not spent on channel rewards.
- Eligible, earned time-based Drops are checked approximately every two minutes while the app is visible. A Drop must have completed its required watch time, meet its prerequisites and have a claim ID returned by Twitch. Game-account linking remains the viewer's responsibility.

Claims use the existing Twitch sign-in. They pause when the app is hidden, avoid duplicate claims and back off after authentication or rate-limit failures. They do not generate watch time or change the playing channel. Signed-out viewing and playback continue normally.

## Install

Install `artifacts/org.twitch.altplayer.tv_0.3.2_all.ipk` with webOS Dev Manager or an existing webOS CLI connection:

```powershell
ares-install --device YOUR_DEVICE artifacts/org.twitch.altplayer.tv_0.3.2_all.ipk
ares-launch --device YOUR_DEVICE org.twitch.altplayer.tv
```

The app appears as **Twitch Alt Player**. It uses a separate app ID (`org.twitch.altplayer.tv`) so it can be tested alongside the existing Twitch app. Twitch may ask you to sign in again in this app.

For a rooted TV, set `TV_HOST` to its address and use `TV_SSH_KEY`, `TV_PASSWORD` or your local SSH key.

```powershell
npm run tv -- info
npm run tv -- install
npm run tv -- launch
npm run tv -- status
```

The helper transfers the IPK over the SSH connection, supports Homebrew servers without SFTP, and verifies that the TV registered the app after installation. Installation does not launch the app. The helper refuses to update while Twitch Alt Player is in the foreground, to avoid interrupting playback. It does not scan the network or modify another TV. If `info` fails, check the TV's current IP and Homebrew SSH settings, or use a working Dev Manager connection.

## Build and preview

Requires Node.js 20+ on the development PC and LG's `ares-package` CLI.

```powershell
npm ci
npm test
npm run test:browser
npm run package
npm run preview
```

The preview opens Twitch's real TV website in Chromium and injects the same playback adapter at document start. A local Playwright browser or installed Chrome is required. The packaged TV app runs independently of the PC and has no separate backend.

## Launcher artwork

Version 0.3.2 introduces the “Violet No Ads” wordmark: bold ivory typography on a rich violet background, with a subtle play motif. It was generated with the built-in image-generation tool. The [master artwork](assets/branding/violet-no-ads-master.png) and [exact prompt](assets/branding/violet-no-ads-prompt.txt) are preserved in the repository. The 80×80 and 130×130 PNGs in `app/` are downscaled packaging assets; the build validates their dimensions. Their versioned filenames refresh launcher image references without opening the app.

## Implementation

- `app/launch.js` opens Twitch TV and supports an optional `channel` launch parameter.
- `app/webOSUserScripts/userScript.js` observes live master playlists and their media-playlist requests through XHR or fetch. The normal master stays unchanged, retaining Twitch's codecs and all available qualities. webOS injects this filename into the remote page; see [webOS Homebrew's documentation](https://www.webosbrew.org/pages/web-development).
- `app/playback/hls-core.js` parses ad segment titles, cue markers and dated ad ranges. Only current ad segments trigger the alternate stream; historical or future ad metadata does not keep playback in alternate mode. The build embeds this module ahead of the adapter in the injected script.
- During a break, each normal media-playlist refresh is still checked for clean content. The adapter serves clean segments from the alternate rendition until the normal stream resumes. A bounded timeline preserves segment order and inserts decoder discontinuities and init maps when the source changes, then restores the selected normal rendition. Timestamp overlap is filtered to avoid replaying buffered content.
- The alternate token and quality list are prepared when a stream opens. Alternate and normal live playlists are then fetched in parallel, so entering an ad does not start a chain of token, master and media requests. Standby sessions refresh in the background while the previous usable session stays available. Normal viewing still decodes the full-quality stream.
- The playback adapter passes existing Twitch GraphQL request bodies and responses, VODs, clips and segment downloads through unchanged, and preserves Twitch's player DOM, styles and remote event handlers.
- `app/addons/chat-rewards.js` implements optional chat decoration and reward claims. It captures its own native fetch transport before the playback adapter installs its hooks; add-on API calls cannot invalidate the player's authorization or standby-token cache. It does not replace fetch, XHR, Worker or keyboard APIs. Chat decoration is restricted to the chat sidebar, retains React-owned text nodes and does not use HTML string injection.
- The build assembles the HLS core, optional add-ons and playback adapter into the webOS user script, in that order. The playback source and its HLS core are unchanged from the verified 0.2.1 engine.
- Existing Twitch authorization, when present on its GraphQL requests, is reused only in memory for Twitch's own token endpoint. The adapter does not log or persist credentials. Its diagnostics expose counters and error messages without signed playback URLs.
- H.264 is requested for the temporary alternate stream. Normal viewing retains Twitch's original codec and quality choices.
- A refused alternate token during an ad fails through the existing player's network-error path. It does not return an ad playlist as a fallback.

For diagnostics in the web inspector:

```javascript
window.__twitchAltPlayer
window.__twitchAltPlayer.disable() // Reopen the stream to compare stock playback.
window.__twitchAltPlayer.enable()  // Reopen the stream to use alternate playback.
window.__twitchTVAddons           // Counts, enabled settings and generic errors; no credentials.
window.__twitchTVAddons.configure({ bttv: true, autoPoints: true, autoDrops: true })
```

## Verification and limits

The 39 automated checks cover the existing playback behavior plus add-on transport isolation, emote token parsing, signed-out sessions, bonus eligibility, earned Drop eligibility, duplicate claims, stale channel/authentication changes, claim failures and rate limiting. `npm run test:browser` verifies emote rendering, native text-node identity across React-style updates, preserved focus/network APIs, reversible emote display and mocked point/Drop claims. It performs no claims against a real account.

The real Twitch TV interface was tested in desktop Chromium at 1920×1080 using document-start injection. A controlled test inserted ad markers into normal playlist responses while playing a real live stream: decoded video changed from 1920×1080 to 640×360, then returned to 1920×1080 when the markers were removed. Playback time kept advancing through both transitions with no page errors. This exercises real backup requests and media decoding with a simulated break, rather than claiming a naturally occurring ad break was observed.

The 0.2.1 playback engine was verified on the LG webOS TV: controlled switch tests exercised 1920×1080 -> 640×360 -> 1920×1080 with no `waiting` or `stalled` events during either handoff. The TV kept about 8.35 seconds buffered at each resolution change. The combined 0.3.0 package was also checked against the real Twitch TV site in an isolated browser, including live BetterTTV API/CDN loading and the playback handoffs. The 0.3.0 TV installation is performed without launching the app, so the new features load on the viewer's next launch. Actual account reward grants, long-running real mid-rolls, HEVC transitions on 2K/4K streams and other TV models remain outside completed verification.

Ad avoidance depends on Twitch continuing to serve this alternate stream. A successful sample does not guarantee that every channel or later ad break will be ad-free. In-stream sponsorships remain part of the broadcast.

This is an unofficial local homebrew app. Twitch serves its own interface remotely; the package does not redistribute Twitch's website or artwork. Attribution and the BSD license for the adapted method are included in `THIRD_PARTY_NOTICES.txt` and in the IPK.
