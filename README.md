# Twitch Alt Player for LG webOS

This app loads Twitch's TV interface from `https://lg.tv.twitch.tv/` and replaces the way live playback obtains its stream. Twitch continues to provide the home page, search, channel pages, sign-in, follows, chat, quality menu and player controls.

Normal viewing uses Twitch's original stream and complete quality selection. When ad segments appear, the adapter temporarily uses the `streamPlaybackAccessToken` / `picture-by-picture` method from [zixload/Twitch-Alt-Player](https://github.com/zixload/Twitch-Alt-Player). It continues checking the normal stream during the break and automatically returns to the selected normal quality when clean content resumes. Twitch's video renderer and controls stay in place throughout.

## Install

Install `artifacts/org.twitch.altplayer.tv_0.2.1_all.ipk` with webOS Dev Manager or an existing webOS CLI connection:

```powershell
ares-install --device YOUR_DEVICE artifacts/org.twitch.altplayer.tv_0.2.1_all.ipk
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

The helper transfers the IPK over the SSH connection, supports Homebrew servers without SFTP, and verifies that the TV registered the app after installation. It does not scan the network or modify another TV. If `info` fails, check the TV's current IP and Homebrew SSH settings, or use a working Dev Manager connection.

## Build and preview

Requires Node.js 20+ on the development PC and LG's `ares-package` CLI.

```powershell
npm ci
npm test
npm run package
npm run preview
```

The preview opens Twitch's real TV website in Chromium and injects the same playback adapter at document start. A local Playwright browser or installed Chrome is required. The packaged TV app runs independently of the PC and has no separate backend.

## Implementation

- `app/launch.js` opens Twitch TV and supports an optional `channel` launch parameter.
- `app/webOSUserScripts/userScript.js` observes live master playlists and their media-playlist requests through XHR or fetch. The normal master stays unchanged, retaining Twitch's codecs and all available qualities. webOS injects this filename into the remote page; see [webOS Homebrew's documentation](https://www.webosbrew.org/pages/web-development).
- `app/playback/hls-core.js` parses ad segment titles, cue markers and dated ad ranges. Only current ad segments trigger the alternate stream; historical or future ad metadata does not keep playback in alternate mode. The build embeds this module ahead of the adapter in the injected script.
- During a break, each normal media-playlist refresh is still checked for clean content. The adapter serves clean segments from the alternate rendition until the normal stream resumes. A bounded timeline preserves segment order and inserts decoder discontinuities and init maps when the source changes, then restores the selected normal rendition. Timestamp overlap is filtered to avoid replaying buffered content.
- The alternate token and quality list are prepared when a stream opens. Alternate and normal live playlists are then fetched in parallel, so entering an ad does not start a chain of token, master and media requests. Standby sessions refresh in the background while the previous usable session stays available. Normal viewing still decodes the full-quality stream.
- Existing Twitch GraphQL request bodies and responses, VODs, clips, segment downloads, DOM, CSS and remote event handlers pass through unchanged.
- Existing Twitch authorization, when present on its GraphQL requests, is reused only in memory for Twitch's own token endpoint. The adapter does not log or persist credentials. Its diagnostics expose counters and error messages without signed playback URLs.
- H.264 is requested for the temporary alternate stream. Normal viewing retains Twitch's original codec and quality choices.
- A refused alternate token during an ad fails through the existing player's network-error path. It does not return an ad playlist as a fallback.

For diagnostics in the web inspector:

```javascript
window.__twitchAltPlayer
window.__twitchAltPlayer.disable() // Reopen the stream to compare stock playback.
window.__twitchAltPlayer.enable()  // Reopen the stream to use alternate playback.
```

## Verification and limits

The 26 automated checks cover ad classification, stale and future ad metadata, source transitions, segment sequence continuity, decoder init maps, bounded memory, launch parameters, unchanged Twitch requests, fetch Request options and cancellation signals, synthetic XHR responses and reuse, authentication forwarding, token failures, slow standby preparation, and standby refresh during playback.

The real Twitch TV interface was tested in desktop Chromium at 1920×1080 using document-start injection. A controlled test inserted ad markers into normal playlist responses while playing a real live stream: decoded video changed from 1920×1080 to 640×360, then returned to 1920×1080 when the markers were removed. Playback time kept advancing through both transitions with no page errors. This exercises real backup requests and media decoding with a simulated break, rather than claiming a naturally occurring ad break was observed.

Version 0.2.1 is installed on the LG webOS TV. Controlled switch tests exercise 1920×1080 -> 640×360 -> 1920×1080. Both desktop and TV tests of standby preparation reported no `waiting` or `stalled` events during either handoff; startup buffering is excluded. The TV kept about 8.35 seconds buffered at each resolution change, and playback time advanced continuously. Temporary test hooks were removed afterward and the TV was left on normal 1080p playback. Long-running real mid-rolls, HEVC-to-H.264 transitions on 2K/4K streams and other TV models remain outside the completed verification.

Ad avoidance depends on Twitch continuing to serve this alternate stream. A successful sample does not guarantee that every channel or later ad break will be ad-free. In-stream sponsorships remain part of the broadcast.

This is an unofficial local homebrew app. Twitch serves its own interface remotely; the package does not redistribute Twitch's website or artwork. Attribution and the BSD license for the adapted method are included in `THIRD_PARTY_NOTICES.txt` and in the IPK.
