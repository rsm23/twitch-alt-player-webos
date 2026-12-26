# No Ads Purple for LG webOS

<img src="app/largeIcon-v033.png" width="100" height="100" align="right" alt="No Ads Purple icon">

No Ads Purple is an unofficial Twitch player for LG TVs. It keeps Twitch’s TV interface and remote controls, switches to an alternate stream during detected ad breaks and returns to your selected quality afterward. It also adds BetterTTV, 7TV and FrankerFaceZ emotes, automatic channel-point bonus and Drop claims, remote-controlled playback and chat customization, live favorite channel surfing, audio/video adjustments and experimental multiview.

Ad handling depends on Twitch making an alternate stream available. In-stream sponsorships remain part of the broadcast.

## Smart viewing in 1.2.0

Press **Blue** or hold **OK**, then open **Smart viewing**. If playback just froze, open **What did I miss?** and select **Missed footage**. For floating chat, open **Picture tools → Smart chat placement**. For simultaneous channel previews without a second video player, open **Ghost multiview → Ghost previews**.

### Replay and recovery

| Control | Default | Behavior |
| --- | --- | --- |
| Missed footage recovery | On | Marks a sustained stall, failed handoff or muted fallback. After playback resumes, select the moment in **What did I miss?** to try the live buffer. For breaks or expired footage the app looks for a recording. |
| Catch up after replay | On | Replays a recovered gap at 1.15× until close to the live edge. For a recording, it plays the estimated missing interval and returns to the channel. Switch off to stay at normal playback settings. |
| Stream repair | On | Checks playback time, buffered seconds and available frame counters. After five stalled checks it tries a small seek for a stuck decoder or a seek near live for an empty buffer. **Playback → Auto recovery** controls reloads when a stall persists. |
| Learn playback quality | Off | Two faults on a channel can cap the next load at 720p or 480p. Buffering can also change Normal delay to Stable. Explicit lower qualities and audio-only playback take priority. Three healthy five-minute intervals relax the cap by one step. Muted ad fallbacks are tracked separately. |
| Streamer volume memory | Off | Uses Web Audio to estimate typical loudness from up to 80 recent non-silent samples, ease the player gain toward 45–125%, and remember it by channel. The TV volume setting stays unchanged. Existing Volume boost still applies. |
| Playback profile / Clear learned profiles | Local | Inspect the last detected fault and quality cap. Clear removes all learned quality and gain values for this household viewer. |
| Chat time machine | On | During **Instant replay** or a live-buffer jump, replace live chat with up to five reactions from the preceding 12 seconds of video. This uses up to 600 messages seen on this TV in the last ten minutes. Select Instant replay again to return live. |
| Replay director | Off | **Offer** gives you ten seconds to press Yellow after a chat spike. **Auto** starts the slow replay directly. **Play slow replay** triggers it manually while either mode is on. The silent inset plays at half speed while the main feed and sound continue. |

Replay director holds up to eight seconds of 320×180 frames in memory at about four samples per second. It needs at least two seconds of accessible video and uses no second decoder. The Yellow prompt temporarily takes precedence over that color's normal assignment.

### What did I miss? and Personal highlights

- **What did I miss?** shows up to five trending words, recent hype peaks, bookmarks, interruptions and up to six highlighted or moderator/broadcaster messages from the current channel. Select a timestamped event for replay. Chat-based features depend on messages Twitch has loaded. Chat history stays in memory and clears on channel or viewer changes.
- **Personal highlights → Save highlights** starts off. Enable it to save up to 40 moment markers from the last 24 hours, including manual bookmarks made while live, hype spikes, emote bursts, sharp picture changes and audio peaks. Detection is approximate. Markers contain channel, time and event type. They do not contain recorded video or chat text.
- Select an individual marker or choose **Play highlights** to watch 20-second excerpts from available recordings, newest first. **Stop highlights** cancels the queue and **Clear highlights** deletes saved markers. A completed queue returns to the starting live channel when possible.
- Recording lookup checks up to 12 recent Twitch archives for the channel. Timing depends on the TV clock, stream delay and archive start time. A private, unpublished, deleted or incomplete VOD can leave a gap unavailable. No Ads Purple cannot reconstruct footage Twitch never delivered.

### Picture tools

| Control | Options and limits |
| --- | --- |
| Smart chat placement | Off by default. Enabling this also turns on Show chat and Floating overlay and turns off Cinema chat ticker. It tries to open Twitch chat, samples motion and detail in the four corners, avoids detected captions and learns a preference by game. It can still cover important content. |
| Preferred chat corner | Auto, Top left, Top right, Bottom left or Bottom right. Use a fixed corner for games where a minimap, webcam or score needs to stay visible. Requires a known category and Smart chat placement. |
| Static area dimming | 0% (off), 15%, 25% or 40%. A 24×14 grid checks for bright areas that barely change for about 30 seconds. The soft mask releases as activity returns. Suspended in Fill, full-picture zoom and dual-stream layouts. This cannot guarantee protection against OLED burn-in. |
| Game-aware settings | Off by default. With a known category, choose **Game scene** → Default, Esports, Chill, Podcast or Cinema. On category changes the scene temporarily adjusts picture contrast, saturation, fit, chat visibility, overlay, EQ and live delay. Default restores the underlying settings. |
| HUD magnifier / Crop zoom | Choose Off, Center or one of four corners at 2×, 3× or 4×. The separate inset leaves the full picture visible. Settings follow the channel and game. The existing Couch magnifier still zooms the entire picture. |

Frame-dependent effects require the TV to allow canvas access to the stream. If access fails, the player drops those effects and keeps playback running. **Preferences → Safe mode** suspends smart overlays and automation. For a lower workload, leave replay capture, dimming, highlights and magnification off.

### More channels and shortcuts

- **Ghost multiview → Ghost previews** is off by default. It shows up to three other live pins or recent channels as thumbnails refreshed every 30 seconds. Choose a channel in the submenu to tune in. These previews have no audio and may lag live video.
- **Tournament director → Channels** accepts up to ten comma-separated logins. Leave it empty to use pins. Tune to a participant first. The director ranks live participants using viewer counts, audience changes and recent chat activity where observed locally. It does not open a chat connection for every other channel. Live metadata is requested about every 45 seconds. Director mode takes precedence over Channel patrol.
- **Director mode** starts **Off**. **Suggest** names a recommended channel. **Auto** can switch at most once every three minutes. **PiP** tries a 20-second secondary feed on supported TVs. **Spoiler-free** announces that another perspective is available without naming it in the alert. Open Tournament director to select the suggested channel.
- **Remote** can assign Smart viewing, What did I miss?, Personal highlights, Play slow replay, Ghost multiview or Tournament director to a color button. Back returns to the previous menu. The main controls are available in English, French, Spanish, German and Portuguese. Some status messages and labels remain in English.

## Playback recovery since 1.1.2

An expired or unavailable backup playlist gets one fresh token and playlist attempt, limited to once every 15 seconds per session. With **Auto recovery** on, if the handoff fails and Twitch stops requesting video, the app checks the original stream every four seconds and reopens the channel when clean content returns. Three consecutive failed checks also trigger a reconnect. The existing one-minute reload limit still applies. **Mute if backup fails** remains optional.

## Features and options (1.2.0)

**Hold OK for 0.7 seconds or press Blue** to open No Ads Purple settings. Use Up and Down to browse, Left and Right to change a value, OK to select and Back to return. Changes save locally on the TV. To try the app from this checkout before the Homebrew catalog updates, use the [1.2.0 IPK](artifacts/org.twitch.altplayer.tv_1.2.0_all.ipk) and the installation instructions below.

### Living-room Smart TV features

- **Discord Watch-Party Sync Lock** — Dial an exact target live delay (`2s`–`30s`) so your TV holds itself locked to a friend's PC or phone latency, paired with an optional **UTC sync clock (`HH:MM:SS`)** and live edge indicator so everyone stays synchronized to the exact second without spoilers.
- **Chatter Spotlight (VIP Callout Card)** — Add up to 10 usernames (friends, pro players or VIPs) and/or toggle **Spotlight broadcaster**. Even when Twitch chat is **completely hidden** for full-screen cinema viewing, whenever a spotlighted chatter types, their message briefly pops up in a clean corner callout card for 8 seconds.
- **VOD / Clip A-B Loop, Slow-Motion & Frame-Step Lab** — Mark **Point A** and **Point B** (from **Playback** or the **A-B loop** shortcut) to loop any VOD or Clip segment endlessly, slow playback down to **`0.25×` / `0.5×`**, and step **frame-by-frame (`±33 ms`)** right from your TV remote.
- **OLED Corner Logo Dimmer (Anti-Burn-In Masks)** — Independently dim any of the 4 screen corners (**Top-left**, **Top-right**, **Bottom-left**, **Bottom-right**, `20%`–`60%` soft feathered mask) to tone down bright static scorebugs, channel logos and sub-goal banners without darkening the center action.
- **Center-Voice Isolation & Mono Downmix** — Web Audio Mid-Side stereo matrix (**Stereo**, **Center voice**, **Mono**) that sums centered microphone vocals while attenuating wide stereo game explosions, or cleanly downmixes to Mono.
- **Twitch Radio Mode (Audio-Only Station Deck)** — One-click mode combining low-bandwidth `audio_only` HLS, automatic Voice Clarity EQ, a minimal drifting station card (`🎧 RADIO · <channel> · <game>`), `CH+`/`CH-` station zapping without exiting, and automatic rollover to the next live pinned favorite when a stream ends.
- **Hype Emote Rain (Watch-Party Celebration)** — Optional (off by default): when **Hype Radar** catches a spike (or triggered manually via **Trigger emote rain** / shortcut), gently floats bursting 7TV/BTTV/FFZ emotes across the screen for 4 seconds like a stadium confetti burst—even with chat hidden.
- **Instant QR Handoff ("Scan to Chat / Exact VOD Timestamp")** — Pure client-side SVG QR code generator right on the TV screen (**Quick toggles → Scan QR on phone**, **Channels → Scan QR on phone**, or **QR handoff** shortcut). Point your phone camera to jump straight into the current channel, exact VOD timestamp (`?t=`), or mobile chat popout—with zero external servers and no TV-remote typing.
- **Cinema Chat Ticker (Sports News Crawl)** — Replaces the bulky chat sidebar with a razor-thin single-line scrolling broadcast crawl along the bottom edge (`Off`, `All filtered`, `Mods & highlights`) so video stays full 16:9 while key chat messages glide cleanly across the bottom.
- **Couch Magnifier (2× Quadrant Zoom)** — Smoothly zooms `2×` into **Center**, **Top left**, **Top right**, **Bottom left** or **Bottom right** (from **Video & Audio**, **Quick toggles**, or the **Magnifier** shortcut) so you can read tiny PC game HUDs, inventories, coding text or minimaps from across the room, then snap right back.
- **Channel Patrol (Hype-Aware Auto-Surf)** — Automatically rotates through your live pinned favorites every `2`, `5`, `10` or `15` minutes for effortless background TV, and automatically pauses rotation whenever **Hype Radar** detects an active spike (**Hold patrol on hype**).
- **Jumpscare & Flash Guard (Horror Mode)** — Combines a brickwall Web Audio scream ceiling (`-12 dB`, `20:1`, `1 ms` attack) with a real-time offscreen luminance flash detector that instantaneously drops a 600 ms soft dark veil on blinding white flashes.
- **Live Crowd Sentiment Bar** — Local real-time tug-of-war meter in the HUD measuring live chat consensus (`W` vs `L` or `YES` vs `NO`, e.g. `W 78% ████████░░ 22% L`) during boss attempts, clutches and stream votes.
- **Next Scheduled Stream Preview** — Anonymously reads offline streamers' public Twitch Schedule so **Channels** and the **Live TV Guide** show `Next: Today 20:00 · Elden Ring` instead of just `Offline`.
- **Live Hype Energy Sparkline** — Displays a crisp native SVG timeline graph of the last 30 minutes of chat energy, ad-break handoffs and saved bookmarks right at the top of **Diagnostics**.
- **Live Thumbnail TV Guide (Zapper Strip)** — Press **Guide** or **0** (or open **Live TV Guide** from Settings/Channels/Quick toggles) to pop up a cable-TV-style horizontal carousel of pinned and recent channels with **live stream thumbnails**, live viewer counts, games, titles and offline schedule previews while your current broadcast keeps playing full-screen behind it. Press **Left / Right** to browse, **OK** to tune in, or **Yellow** to launch that channel straight into **Multiview PiP**.
- **Couch Hype Radar & Peek-on-Hype** — Monitors local chat velocity and emote bursts against a 30-second rolling baseline. When a hype spike hits (`×2.8` normal pace or burst), it displays a `🔥 HYPE` HUD pulse, can **auto-peek hidden chat for 12 seconds** so full-screen viewers never miss chat's reaction to clutch plays, and can **auto-bookmark hype moments** automatically.
- **Esports Spoiler Shield** — One toggle turns No Ads Purple into a spoiler-free viewing mode: hides **VOD total duration and seek bars** (so you can't tell if a Best-of-5 went to Game 5), hides viewer counts and stream titles across banners/guides, and filters score/outcome spoilers (`3-0`, `2-1`, `won`, `eliminated`, `GG WP`, plus custom spoiler words) from chat.
- **Live Topic Pulse ("What's happening?")** — Local, zero-cloud analysis of up to 150 recent chat messages showing the **Top 5 trending keywords** and **Top 3 emotes** right now from a single click or shortcut.
- **Live Instant Replay (-15s / Back to Live)** — Jump back 15 seconds inside the live HLS seekable buffer with a `⏪ REPLAY` HUD indicator; press again to snap straight back to the live edge.
- **One-Button Scene Modes (Couch Macros)** — Instantly apply whole-app living-room presets from **Scene modes** or a single remote button: **Esports** (Low latency, Spoiler Shield, Sports preset, chat hidden), **Chill** (Floating quiet chat, Standard preset), **Podcast** (Voice clarity EQ, Normal night audio, Night OLED dim) and **Cinema** (Chat hidden, Clean fullscreen, Cinema preset, Crisp EQ).
- **Multiview Auto-Duck (Broadcast Mixer)** — When listening to **Both** streams in Multiview, uses Web Audio RMS loudness detection to automatically duck the secondary stream to 20% whenever the primary stream speaks loudly, then smoothly brings it back up during quiet pauses.
- **VOD Smart Silence Fast-Forward** — Uses Web Audio RMS detection on VODs to automatically fast-forward through dead air / BRB silences at `2×` and drop straight back to your configured VOD speed when voices or game audio resume.
- **Dynamic Ambient Glow (Virtual Ambilight)** — Low-FPS offscreen frame sampler (with graceful cross-origin fallback) that casts a soft matching ambient color glow behind letterboxed video, PiP borders and the Channel Info Banner.

### Quick toggles and Remote shortcuts

Open **Quick toggles** from the main settings menu for one-click access to daily switches (Live TV Guide, Scan QR on phone, Scene modes, Topic pulse, Instant replay, Spoiler Shield, Hype Radar, Cinema chat ticker, Crowd sentiment bar, Couch magnifier, Channel patrol, Jumpscare & flash guard, Show chat, Floating overlay, Ad handling, Screen dim, Warm night tint, Night audio, Audio EQ, Safe mode, Channel banner, Remote guide and Audio only). Open **Remote guide** (in **Remote**, **Quick toggles**, or via shortcut) to view a live cheat-sheet of every active remote key and pinned `1`–`9` channel slot.

| Button | Default action |
| --- | --- |
| Red | Hide or show Twitch's chat panel |
| Green | Return to the previous channel (or jump straight to a favorite during a 10-second go-live alert) |
| Yellow | Open quick quality selection (or launch highlighted channel in **Multiview PiP** inside the Live TV Guide) |
| Blue | Open settings |
| Hold OK | Open settings even after reassigning Blue |
| Hold Back | Return to Twitch Home |
| `Guide` / Key `0` | Open the **Live Thumbnail TV Guide (Zapper Strip)** over live playback |
| `CH+` / `CH-` | Surf forward or backward through live pinned favorites (falls back to all pins or recent channels) |
| Number keys `1`–`9` | Jump directly to pinned favorite #1–#9 (customizable via **Reorder pins**) |
| Rewind / Fast-Forward | Skip backward or forward by the configured VOD skip step on recorded videos and clips |

In **Remote**, assign any color button to **Settings**, **Chat**, **Previous**, **Quality**, **Channels**, **Go to channel**, **TV Guide**, **QR handoff**, **Magnifier**, **Channel patrol**, **Horror guard**, **Voice focus**, **A-B loop**, **Radio mode**, **Emote rain**, **Scene mode**, **Topic pulse**, **Instant replay**, **Spoiler Shield**, **Channel info**, **Remote guide**, **Bookmark**, **Audio only**, **Switch audio**, **Swap streams**, **Night audio**, **Night dim**, **Ad block**, **Statistics** or **Off**. Off leaves the key to Twitch. You can also toggle **CH+/CH- favorite surfing** and **Number keys 1–9 pins** independently. Some remotes and webOS versions reserve buttons or handle holds themselves. Text fields use the TV keyboard.

### Playback

| Option | What it does |
| --- | --- |
| Quality | **Auto** keeps Twitch's full adaptive list. **Source** chooses the original rendition when available. **1080p**, **720p** and **480p** choose the highest available resolution at or below that target, falling back to the lowest video rendition. **Audio only** selects Twitch's `audio_only` HLS rendition (falling back to the lowest video rendition if unavailable). |
| Apply & reopen stream | Reloads the channel with the saved quality. Otherwise the change takes effect on the next live stream load. Return to Auto to restore all native choices. |
| Ad handling | On by default. Turn off globally, or override per channel when a channel profile is active, to pass Twitch's live stream through unmodified. |
| Ad-break indicator | On by default. Shows a brief toast and subtle HUD badge when switching to the alternate stream during an ad break, when muted on fallback, and when normal quality resumes. |
| Mute if backup fails | Off by default. If Twitch refuses an alternate stream token during a detected ad break, automatically mutes playback until clean segments return instead of raising a network error. |
| Ad-break dim veil | On by default. Covers playback with a calm dark veil while **Mute if backup fails** is active so flashing commercials don't light up a dark room. |
| Post-ad catch-up | On by default. Gently nudges live playback back toward the live edge 3 seconds after returning from an ad break if latency drifted more than 4 seconds. |
| Channel banner | On by default. Briefly shows a cable-TV-style info banner (channel name, live badge, viewer count, game, uptime, quality and stream title) when switching channels, or anytime on demand via **Channel info**. |
| Spoiler Shield / Custom spoiler words | Hides VOD seekbars/durations, hides viewer counts and titles in overlays, and filters score/outcome spoilers (plus your custom comma-separated terms) from chat. |
| Hype Radar / Peek chat on hype / Auto-bookmark hype | Detects chat velocity & emote spikes locally, flashes a `🔥 HYPE` badge, can temporarily reveal hidden chat for 12s on spikes, and can auto-save a hype bookmark. |
| Instant replay (-15s) | Jumps back 15 seconds in the live seekable buffer; trigger again to jump right back to live. |
| Smart quality | Off by default. After six stalled checks above 480p, reload at 720p or 480p. Retry the preferred quality after three minutes and at least a minute of steady playback. Reloads briefly interrupt viewing. |
| Auto recovery | On by default. Reopen after 15 stalled checks or a player error. Automatic retries are spaced at least a minute apart and suspended in settings, audio-only mode and multiview. |
| Live delay | Normal leaves timing to Twitch. Low seeks toward two seconds behind the seekable edge. Stable aims for nine seconds of headroom. These are targets for seekable live streams. Low may buffer more. |
| Watch-party sync (sec) / UTC sync clock | Lock live playback to an exact target delay (`2s`–`30s`) and optionally display a `UTC HH:MM:SS` sync clock in the HUD to stay synchronized with friends on Discord. |
| Low-bandwidth audio | On by default. When opening **Audio only** or **Twitch Radio** while watching a channel, switches the HLS stream to Twitch's `audio_only` rendition and covers the screen in black, restoring video when you press a key or click. Turn off for an instant black-screen cover without reloading. |
| Audio-only screen | Choose **Pure black** or **Drifting clock** (displays an ultra-dim clock and channel label that slowly drifts around the screen to prevent OLED burn-in). |
| VOD speed | Adjusts playback speed (`0.25×`, `0.5×`, `0.75×`, `1×`, `1.25×`, `1.5×`, `2×`) for recorded VODs and clips. Live streams stay at `1×`. |
| A-B loop / Step frame ±1 | On VODs and Clips, mark **Point A** and **Point B** to loop a segment infinitely, or pause and step frame-by-frame (`±33 ms`). |
| VOD skip (sec) | Sets the jump interval (`10`, `30` or `60` seconds) for the remote Rewind/Fast-Forward keys and the in-menu **Skip back** / **Skip forward** controls on VODs and clips. |
| Remember VOD position | On by default. Automatically saves your playback position locally for up to 30 VODs and resumes where you left off when reopening a VOD. |
| VOD silence fast-forward | Off by default. Automatically speeds through silent stretches in VODs at `2×` using Web Audio loudness detection and returns to your VOD speed when audio resumes. |
| Auto-loop Clips | Off by default. Automatically loops Twitch Clips continuously until you navigate away. |
| Bookmark moment / Bookmarks | Save up to 25 timestamped live or VOD moments (or assign **Bookmark** to a color button). Open **Bookmarks** to jump straight back to a saved VOD timestamp or channel, or press Left to delete an entry. |
| When stream ends | Choose **Stay**, **Next live favorite** or **Following**. After a live stream ends, displays an 8-second cancelable countdown (press any key to cancel) before switching. |
| Statistics | Show decoded dimensions, estimated FPS, nominal normal-stream bitrate, buffer and distance from the seekable edge. Edge distance excludes broadcast and network delay upstream. |
| HUD clock | Show current wall-clock time (`Off`, `24h` or `12h`) in the HUD. |
| Watch timer | Show elapsed watch time for the current session in the HUD. |
| Stream uptime | Show how long the current live stream has been live in the HUD. |
| HUD corner | Move the HUD overlay to **Top left**, **Top right**, **Bottom left** or **Bottom right** so it avoids webcams and game UI. |
| Sleep timer | Pause the main player, close the second stream and black out the screen after 15, 30, 60, 90 or a custom 1–1,440 minutes, or toggle **Sleep when stream ends**. Includes an optional **30s gentle fade-out** (on by default) that smoothly lowers audio before sleeping. Choose Cancel timer to clear it. The TV stays on. |
| Audio only | From the main settings menu or shortcut, covers the screen (pure black or drifting clock) and switches to Twitch's `audio_only` HLS rendition when **Low-bandwidth audio** is on. Press a key or click to return. |

### Video & Audio

| Option | What it does |
| --- | --- |
| Night schedule | Automatic evening window (`Off`, `21:00–07:00`, `22:00–07:00`, `23:00–07:00`, `00:00–08:00`) that automatically activates dark-room dimming (`70%`), warm tint, Normal night audio and Bass cut at night without overwriting daytime preferences. |
| Night audio | Dynamic range compressor (**Off**, **Normal**, **Strong**) using Web Audio to level loud spikes and quiet voices without changing the TV's volume. Created lazily only when enabled. |
| Jumpscare & flash guard | Horror mode combining a brickwall Web Audio scream ceiling (`-12 dB`, `20:1`, `1 ms` attack) with real-time luminance flash detection that drops a 600 ms soft dark veil on blinding flashes. |
| Voice focus | Web Audio stereo matrix: **Stereo** (default), **Center voice** (isolates centered streamer microphones from wide stereo game audio) or **Mono** (clean mono downmix). |
| Audio EQ | 3-band Web Audio equalizer presets: **Off**, **Voice clarity** (boosts speech for commentary/Just Chatting), **Bass cut** (reduces late-night subwoofer rumble) and **Crisp**. Can be overridden per channel. |
| Volume boost % | Software gain boost (`100%`–`200%`) for quiet broadcasts. |
| Audio delay (ms) | Lip-sync delay (`0`–`500 ms` in 50 ms steps) via Web Audio `DelayNode` for Bluetooth headphones or soundbar audio drift. |
| Video preset | One-click picture profiles (**Standard**, **Night OLED**, **Sports**, **Cinema**) that tune contrast, saturation, dimming and warm tint together. |
| Contrast % / Saturation % | Software picture adjustments (`80%`–`130%` contrast, `70%`–`130%` saturation), applied only when non-default. |
| Screen dim % | Software dark overlay (`100%` down to `25%`) that dims the broadcast and Twitch interface for dark-room OLED viewing while keeping No Ads Purple menus readable. |
| Warm night tint | Blue-light reduction overlay (**Off**, **Warm**, **Amber**) for comfortable late-night viewing. |
| Ambient glow | Dynamic reactive ambient bias lighting sampled from the live video frame behind letterboxed edges and banners (gracefully skips if cross-origin prevents sampling). |
| OLED corner masks | Independently dim any combination of the 4 screen corners (**Top-left**, **Top-right**, **Bottom-left**, **Bottom-right**, `20%`–`60%` soft radial mask) to reduce OLED burn-in from bright static logos or scorebugs. |
| Video fit | Adjusts framing of the main player: **Fit** (native 16:9), **Fill** (`object-fit: cover` for letterboxed/ultrawide broadcasts), **Zoom 110%** or **Zoom 125%**. Can be overridden per channel. |
| Couch magnifier | Smooth `2×` quadrant zoom (**Off**, **Center**, **Top left**, **Top right**, **Bottom left**, **Bottom right**) for reading tiny PC HUDs, inventories or minimaps from across the room. |
| Hide idle cursor | On by default. Hides the LG Magic Remote pointer after 3 seconds of inactivity during playback. |
| Hide player chrome | Off by default. Hides lingering Twitch player overlay gradients after 3 seconds of idle playback, restoring immediately on input. |
| Captions size | Custom font size (`Native`, `24`, `32`, `40`, `48` px) for Twitch closed captions. |
| Captions color | Custom text color (`Native`, `White`, `Yellow`, `Cyan`) for closed captions. |
| Captions background % | Custom backdrop opacity (`Native`, `0%`, `50%`, `75%`, `100%`) for closed captions. |

### Channels, alerts and preferences

- **Channels** lists pinned favorites first (numbered `1`–`9` for direct keypad access), followed by up to 12 recent channels. Live status, viewer counts, stream titles and current game/category are fetched anonymously and sorted live-first.
- Use **Go to channel** to open any Twitch login directly without navigating Twitch's search UI, **Reorder pins** to move pinned favorites up/down into exact `1`–`9` keypad slots, **Channel banner** to display stream details on demand, **Refresh live status** to update immediately, pin/unpin the current channel, jump to the previous channel or clear recent history.
- **Favorite live alerts** (on by default) checks pinned favorites periodically in the background and shows a toast when a pinned streamer goes live while you are watching another channel. Press **Green** within 10 seconds to jump straight to them.
- **Blocked channels** and **Blocked categories** hide unwanted streams or game categories from Twitch's Home and Browse grids on this TV.
- Turn on **Remember for** while watching to give that streamer separate quality, chat visibility, channel volume (in 10% steps), **Channel ad handling**, **Channel video fit** and **Channel audio EQ** overrides. These controls affect the player, leaving the TV's master volume alone. Disable the profile to return to global settings.
- **Preferences → Viewer profile** lets up to three household viewers (`Default`, `Profile 2`, `Profile 3` — all renameable) keep separate pinned favorites, recent channels, bookmarks, multiview pairs, watch stats, chat layout, language and preferences on the same TV.
- **Preferences** also offers **UI language** (`English`, `Français`, `Español`, `Deutsch`, `Português`), **Menu theme** (`Purple`, `AMOLED Black`, `Midnight Blue`, `Emerald`, `High Contrast`), **Menu side** (`Right` or `Left`), **Menu scale** (`Compact`, `Normal` or `Large`), **Start on** (`Home`, `Following` or `Last channel`), **Dim idle overlays** (after 1 minute of inactivity), **OLED pixel shift** (gently shifts HUD and overlay chat every 2 minutes), **Safe mode** (temporarily pauses all CSS/chat/audio overlays while keeping core ad-blocking active), and **Update alerts** / **Check for updates**.
- **Export backup code** and **Import backup code** copy or restore the active viewer profile's settings, pinned favorites, filters, bookmarks, multiview pairs and per-channel profiles using a compact text code.
- **Reset section** resets just one category (`Playback`, `Video & Audio`, `Chat`, `Multiview` or `Remote`) back to defaults without losing your pins or profiles. **Reset all settings** (two-step confirmation) clears all saved data for the active viewer profile without signing you out of Twitch.

### Chat and rewards

- **Show chat** controls visibility of Twitch's existing panel. Floating overlay tries to open Twitch chat automatically when it recognizes the native Show chat button. Open chat in Twitch manually if it remains closed.
- **Floating overlay** floats chat on top of full-width 16:9 video with a translucent dark backdrop instead of shrinking the stream. Pair with **Quiet chat auto-hide** to fade the overlay out automatically after 20 seconds of silence and wake it when new messages arrive.
- Customize **Bold chat text**, **Chat line spacing** (`Normal`, `Compact`, `Relaxed`), **Text size** (`Native`, `22`, `28`, `34`, `40` px), **Opacity %** (`30%`–`100%`), **Width** (`Native` or `20%`–`40%`) and **Position** (`Native`, `Left`, `Right`).
- Enable **BetterTTV**, **7TV** and **FrankerFaceZ** independently for global and channel emotes. BetterTTV starts enabled. For duplicate codes, FrankerFaceZ takes priority over 7TV, then BetterTTV.
- **Animated emotes** (on by default) can be turned off to display animated third-party emotes as plain text codes, reducing motion and CPU load on older TVs.
- **Zero-width emotes** (on by default) layers zero-width overlay emotes from 7TV, BetterTTV and FrankerFaceZ directly on top of the preceding emote.
- Living-room readability tools include **High-contrast usernames** (brightens dark unreadable names on dark backgrounds), **Hide !commands & links** (filters `!command` and URL spam), **Hide chat badges** (declutters chat while keeping emotes), **Hide ALL-CAPS** (filters all-caps spam lines), **Chat pace limit** (`Off`, `1 / sec`, `2 / sec`, `3 / sec` — slows rapid chats while letting moderators, VIPs and highlighted lines through), **Chat timestamps** (`HH:MM`), **Alternating rows** shading, and comma-separated **Highlight keywords** (words or usernames highlighted with a soft purple accent).
- Chat filters include **Mods & VIPs only** (for high-volume chats), **Hide sub & gift notices**, **Hide common bots** (Nightbot, StreamElements, Streamlabs, Moobot, Fossabot and Wizebot), **Hide repeats**, **Hide emote spam** (six or more images), comma-separated **Blocked words** and comma-separated **Blocked users**. Matching ignores case and affects only this TV.
- **Rewards** has separate switches for bonus point claims, earned Drop claims and successful claim notifications, all on by default. **Drop progress** shows watched and required minutes for the eligible unclaimed inventory item closest to completion. The item can belong to another channel. Progress works with automatic claims disabled.

### Multiview (experimental)

1. Start a live channel, then open **Multiview**.
2. Choose **Layout** (**Picture in picture**, **Split 50/50** or **Split 70/30**), **PiP corner** (Bottom right, Top right, Bottom left, Top left), **PiP size** (Small, Medium, Large), **Second quality** (`360p`, `480p`, `720p`) and **Second volume %** (`10%`–`100%`).
3. Pick a favorite or recent channel (live channels appear first with viewer counts) or enter a second Twitch login.
4. The second player starts muted. Use **Listen to** or assign **Switch audio** to a color button to cycle audio between **Main**, **Second** and **Both** (using **Second volume %** and **Multiview Auto-Duck** to balance co-stream audio automatically). A glowing purple border highlights whichever stream(s) currently have active audio.
5. Use **Save current pair** to store up to 8 favorite 2-channel pairings (with layout) for one-click launch later (press Left on a saved pair to remove it).
6. Use **Swap Main ↔ Second** (or assign **Swap streams** to a color button) to trade the primary and secondary channels while preserving layout. **Stop second stream** restores the main view and its prior mute state.

The second player requests an H.264 rendition nearest to your chosen **Second quality** (`360p`, `480p` or `720p`). This requires native HLS playback, sufficient bandwidth and two simultaneous video decoders. If startup fails, the app removes the second player. Main-stream quality controls and automatic ad handoffs apply to the primary player. Switching the primary channel manually ends multiview.

### Diagnostics and Watch stats

Open **Diagnostics** from the main settings menu to inspect live runtime state from the couch without a web inspector: app version, active viewer profile, Safe mode and Night schedule state, active/bypassed ad handling state, current stream mode (`normal` / `alternate` / `ad-muted`), ad breaks handled and restored, normal/alternate stream resolutions, loaded and decorated emote counts, claimed point/Drop counts, recent timestamped ad-break transitions and any last error message. Open **Watch stats** inside Diagnostics to view local all-time watch hours, cumulative ad breaks handled and your top 5 most-watched channels (stored locally on the TV and clearable anytime).

### Data and compatibility

Settings, pins, recent channels, blocked terms/users, game rules, corner activity estimates, learned playback profiles, highlight markers and viewer profiles live in Twitch TV's local browser storage on this TV and can be shared by viewers using the same app. Clearing site data can erase them. Enabled emote providers receive anonymous API and image requests, including channel identifiers for channel sets. Live status and recording lookups use anonymous Twitch GraphQL requests without cookies or OAuth tokens. Update checks contact GitHub. Twitch credentials stay out of those requests. Web Audio processing (`Night audio` / `Volume boost`) depends on the TV browser permitting `createMediaElementSource` for the stream. Twitch can change its routes, chat markup, media behavior or service responses independently of this app.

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

## How it works

This app loads Twitch's TV interface from `https://lg.tv.twitch.tv/` and replaces the way live playback obtains its stream. Twitch continues to provide the home page, search, channel pages, sign-in, follows, chat, quality menu and player controls.

With Auto selected, normal viewing uses Twitch's original stream and complete quality selection. When ad segments appear, the adapter temporarily uses the `streamPlaybackAccessToken` / `picture-by-picture` method from [zixload/Twitch-Alt-Player](https://github.com/zixload/Twitch-Alt-Player). It continues checking the normal stream during the break and automatically returns to the selected normal quality when clean content resumes. Twitch's video renderer and controls stay in place throughout.

## Chat and reward claims

Version 0.3.0 introduced BetterTTV global, shared and channel emotes, including animated emotes, through [BetterTTV's public API](https://betterttv.com/developers). This is a TV integration; the desktop extension bundle is not included.

The original three features remain enabled by default.

- BetterTTV emotes render inside chat messages. Native Twitch text nodes, usernames, controls and focus are preserved.
- Available channel-point bonus chests are checked approximately once per minute while watching a channel. These are free bonus claims; existing points are not spent on channel rewards.
- Eligible, earned time-based Drops are checked approximately every two minutes while the app is visible. A Drop must have completed its required watch time, meet its prerequisites and have a claim ID returned by Twitch. Game-account linking remains the viewer's responsibility.

Claims use the existing Twitch sign-in. They pause when the app is hidden, avoid duplicate claims and back off after authentication or rate-limit failures. They do not generate watch time or change the playing channel. Signed-out viewing and playback continue normally.

## Optional command-line installation

If you have the webOS CLI and a configured device, run these commands from a checkout of this repository. Replace `YOUR_DEVICE` with the device name. The second command launches the app.

```powershell
ares-install --device YOUR_DEVICE artifacts/org.twitch.altplayer.tv_1.2.0_all.ipk
ares-launch --device YOUR_DEVICE org.twitch.altplayer.tv
```

### SSH helper for rooted TVs

Only use the SSH helper if you already have root SSH access. After `npm ci`, set `TV_HOST` to your TV’s address and `TV_SSH_KEY` to your key file path in the current shell. Alternatively, supply `TV_PASSWORD` through your environment. Keep credentials out of the repository. Homebrew Channel installation does not use this helper.

```powershell
npm run tv -- info
npm run tv -- install
npm run tv -- launch
npm run tv -- status
```

The helper transfers the IPK over the SSH connection, supports Homebrew servers without SFTP, and verifies that the TV registered the app after installation. Installation does not launch the app. The helper refuses to update while No Ads Purple is in the foreground, to avoid interrupting playback. It does not scan the network or modify another TV. If `info` fails, check the TV's current IP and Homebrew SSH settings, or use a working Dev Manager connection.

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

Version 0.3.3 renames the app and introduces the “No Ads Purple” wordmark: bold ivory typography on a rich violet background, with a subtle play motif. It was generated with the built-in image-generation tool. The [master artwork](assets/branding/no-ads-purple-master.png) and [exact prompt](assets/branding/no-ads-purple-prompt.txt) are preserved in the repository. The 80×80 and 130×130 PNGs in `app/` are downscaled packaging assets; the build validates their dimensions. Their versioned filenames refresh launcher image references without opening the app.

Glasshouse Home can keep showing an older icon after a successful update: the installed Glasshouse version serves `/api/home/icon?id=<app-id>` with a 24-hour HTTP cache lifetime, independently of the package's versioned filenames. Refreshing resources or restarting the TV can leave that cached image in place. Reinstalling the identical IPK does not change Glasshouse's icon URL.

`scripts/glasshouse-icon-patch.cjs` contains a targeted compatibility fix for that Glasshouse version. It adds the installed icon path as a URL version parameter for `org.twitch.altplayer.tv` only, so a new artwork filename gives the browser a new image URL. Other app tiles are unchanged. When copied to the TV, running it without arguments checks compatibility; `--apply` backs up `/var/lib/tvweb/lib/home.js` to `home.js.before-violet-icon-fix` and applies the change. It refuses unrecognized source or an existing backup instead of overwriting it. The patch itself does not restart anything; the Glasshouse service needs a restart to load the changed module. A future Glasshouse update may replace the patched module.

The patch changes the Glasshouse icon URL only. It leaves the app package and playback code unchanged.

## Publish Homebrew updates

Maintainers with write access to [the download repository](https://github.com/rsm23/violet-no-ads-webos) can publish using the authenticated GitHub CLI. Update the version in `app/appinfo.json` and `package.json` first.

```powershell
npm test
npm run package
npm run homebrew:publish -- --dry-run
npm run homebrew:publish
```

The publisher uploads only the exact current IPK, `apps.json`, its manifest, the launcher icon and third-party notices to the separate public download repository. It creates a draft, uploads all assets, then publishes it as the latest release. Source files, tests, credentials and Git history are not uploaded. The manifest hashes the exact IPK bytes and pins its download URL to that version, so an older fetched manifest remains usable when the latest release changes. Existing release tags are not overwritten.

`npm run homebrew:build` can generate the catalog independently when `HOMEBREW_BASE_URL` is set to an HTTP(S) hosting directory ending in `/`. The public repository's landing-page text is maintained in `distribution/README.md`. Keep that file in sync with the download repository’s README.

## Implementation

- `app/launch.js` opens Twitch TV and supports an optional `channel` launch parameter.
- `app/webOSUserScripts/userScript.js` observes live master playlists and their media-playlist requests through XHR or fetch. In Auto, the normal master stays unchanged, retaining Twitch's codecs and all available qualities. webOS injects this filename into the remote page; see [webOS Homebrew's documentation](https://www.webosbrew.org/pages/web-development).
- `app/playback/hls-core.js` parses ad segment titles, cue markers and dated ad ranges. Only current ad segments trigger the alternate stream; historical or future ad metadata does not keep playback in alternate mode. The build embeds this module ahead of the adapter in the injected script.
- During a break, each normal media-playlist refresh is still checked for clean content. The adapter serves clean segments from the alternate rendition until the normal stream resumes. A bounded timeline preserves segment order and inserts decoder discontinuities and init maps when the source changes, then restores the selected normal rendition. Timestamp overlap is filtered to avoid replaying buffered content.
- The alternate token and quality list are prepared when a stream opens. Alternate and normal live playlists are then fetched in parallel, so entering an ad does not start a chain of token, master and media requests. Standby sessions refresh in the background while the previous usable session stays available. The main player decodes the chosen rendition.
- The playback adapter passes existing Twitch GraphQL request bodies and responses, VODs, clips and segment downloads through unchanged, and preserves Twitch's player DOM, styles and remote event handlers.
- `app/addons/chat-rewards.js` implements optional chat decoration and reward claims. It captures its own native fetch transport before the playback adapter installs its hooks; add-on API calls cannot invalidate the player's authorization or standby-token cache. It does not replace fetch, XHR, Worker or keyboard APIs. Chat decoration is restricted to the chat sidebar, retains React-owned text nodes and does not use HTML string injection.
- The build assembles the HLS core, chat and rewards module, playback adapter, `app/addons/i18n.js`, `app/addons/smart-tv.js`, `app/addons/viewing.js`, `app/addons/session.js` and `app/addons/controls.js` into one webOS user script. The smart-TV module handles Hype Radar velocity math, local Topic Pulse analysis, Spoiler Shield detection, Scene Mode presets and ambient color sampling; the controls module handles remote shortcuts, the Live TV Guide zapper strip, preferences, playback monitoring and the secondary player.
- Existing Twitch authorization, when present on its GraphQL requests, is reused only in memory for Twitch's own token endpoint. The adapter does not log or persist credentials. Its diagnostics expose counters and error messages without signed playback URLs.
- H.264 is requested for the temporary alternate stream. Auto retains Twitch's original codec and quality choices.
- With muted fallback off, a refused alternate token during an ad fails through the existing player's network-error path. It does not return an ad playlist as a fallback.

For diagnostics in the web inspector:

```javascript
window.__twitchAltPlayer
window.__twitchAltPlayer.disable() // Reopen the stream to compare stock playback.
window.__twitchAltPlayer.enable()  // Reopen the stream to use alternate playback.
window.__twitchTVAddons           // Counts, enabled settings and generic errors; no credentials.
window.__twitchTVAddons.configure({ bttv: true, autoPoints: true, autoDrops: true })
```

## Verification and limits

The 1.2.0 browser tests cover simulated chat, missed footage, playback repair, game changes, ghost previews, a recording queue, blocked frame access and a live local video test pattern with an independent magnifier and replay inset. These checks do not establish live Twitch archive availability, hardware decoder behavior or resource usage on the LG CX or B4.

The existing browser fixtures exercise the assembled script with simulated remote input, Discord Watch-Party Sync Lock & UTC clock, Chatter Spotlight VIP callout cards, VOD/Clip A-B Loop + 0.25×/0.5× slow-motion + frame-by-frame stepping, OLED corner anti-burn-in logo masks, Center-Voice Isolation & Mono Downmix, Twitch Radio Mode, Hype Emote Rain, Instant QR Handoff, Cinema Chat Ticker, Couch Magnifier, Channel Patrol, Jumpscare & Flash Guard, Live Crowd Sentiment Bar, Next Scheduled Stream Preview, Live Hype Energy Sparkline in Diagnostics, the Live Thumbnail TV Guide, One-Button Scene Modes, Live Topic Pulse, Live Instant Replay, Esports Spoiler Shield, Couch Hype Radar, Quick toggles, Remote guide, TV channel info banner, scheduled Auto Night mode, Safe mode, single-section reset, local watch stats, household viewer profiles, menu themes, ad-block controls, chat upgrades, Home/Browse declutter, VOD/Clips tools, backup/import, reset and mocked multiview. Unit tests cover the smart-TV engines (watch-party sync seek math, UTC clock formatting, A-B loop state machine, spotlight parsing/matching, OLED corner mask CSS generation, ISO byte-mode QR encoder, Crowd Sentiment Bar, luminance flash detector, Hype Energy Sparkline, Hype Radar, Topic Pulse, Spoiler Shield, Scene Modes, ambient color sampling and thumbnail URL validation), quality selection, per-channel ad-block bypass, optional ad-break mute fallback, anonymous live status with schedules, animated/zero-width emotes, localization fallbacks and reward claims. Physical LG remote behavior, Web Audio CORS/Analyser/Mid-Side/EQ/delay handling on TV firmware, canvas cross-origin ambient/flash sampling, real simultaneous decoding, live latency and recovery, account-specific rewards and third-party service availability still need verification on a TV. The hardware results below refer to earlier versions.

The automated checks cover the existing playback behavior plus add-on transport isolation, emote token parsing, signed-out sessions, bonus eligibility, earned Drop eligibility, duplicate claims, stale channel/authentication changes, claim failures and rate limiting. `npm run test:browser` verifies emote rendering, native text-node identity across React-style updates, preserved focus/network APIs, reversible emote display and mocked point/Drop claims. It performs no claims against a real account.

The real Twitch TV interface was tested in desktop Chromium at 1920×1080 using document-start injection. A controlled test inserted ad markers into normal playlist responses while playing a real live stream: decoded video changed from 1920×1080 to 640×360, then returned to 1920×1080 when the markers were removed. Playback time kept advancing through both transitions with no page errors. This exercises real backup requests and media decoding with a simulated break, rather than claiming a naturally occurring ad break was observed.

The 0.2.1 playback engine was verified on the LG webOS TV: controlled switch tests exercised 1920×1080 -> 640×360 -> 1920×1080 with no `waiting` or `stalled` events during either handoff. The TV kept about 8.35 seconds buffered at each resolution change. The combined 0.3.0 package was also checked against the real Twitch TV site in an isolated browser, including live BetterTTV API/CDN loading and the playback handoffs. Actual account reward grants, long-running real mid-rolls, HEVC transitions on 2K/4K streams and other TV models remain outside completed verification.

Ad avoidance depends on Twitch continuing to serve this alternate stream. A successful sample does not guarantee that every channel or later ad break will be ad-free. In-stream sponsorships remain part of the broadcast.

This is an unofficial local homebrew app. Twitch serves its own interface remotely; the package does not redistribute Twitch's website or artwork. Attribution and the BSD license for the adapted method are included in `THIRD_PARTY_NOTICES.txt` and in the IPK.
