# Crisp Focus

Crisp Focus adds a spring-eased caret, tactile typing feedback, and local
ambient soundscapes to Obsidian.

## Features

- One Focus mode master switch that preserves individual feature choices.
- Four atomic Focus scenes for silent, typewriter, rainy, and ocean writing.
- Clean typing (requires activation): collapses both sidebars and hides tabs, view header, ribbon and (optionally) the status bar, leaving only the page (desktop).
- Auto-fold note properties (off by default): collapses the properties block when opening an existing note, leaves newly created notes expanded, and never edits the note's YAML.
- Structured reading (requires activation): breaks Chinese and English prose into reading lines with indentation, highlighted logic words and optional line numbers.
- Restorable 1–240 minute focus sessions with pause, resume, and status-bar controls.
- Pomodoro timer (requires activation): focus and break phases with a long break after each set, a status-bar panel, phase chimes, and a daily goal.
- Dual-mode typewriter scrolling (requires activation) with adjustable eye-line height, a soft tolerance band, and viewport-aware end padding.
- Manual wheel, touch, and scrollbar movement temporarily yields control until writing resumes; mouse clicks and drag selections never move the page.
- Adjustable animated cursor with reduced-motion support.
- Ink drop effect (requires activation): choose **Characters**, **Dots** or **Snowflakes** under **Ink drop effect → Style**. In every style, text is readable the moment you type it and nothing is drawn over the caret line. Characters and Dots splash beside the line as you type. With Snowflakes, ice crystals turn in the space beside the caret, a gold star blooms at sentence endings, and Enter sends out a small flurry. When neither side of the line has room, the snow disappears rather than covering text. All three styles stay off with reduced motion, on mobile and in Canvas cards.
- Six typing themes with a shared output limiter, including the sample-based Mac 1986 keyboard.
- Independent space/IME confirmation and Enter bell switches. The space preference survives scene changes.
- Six bundled local ambient soundscapes, including the quieter **Wood-burning fireplace** and **Hearth and snow outside** under **Ambient sound → Background ambience**. Both winter tracks are original synthesized audio for offline playback, with no bells, music, voices or third-party recordings. Recreate them with `python3 scripts/render-winter-ambience.py` (requires NumPy and FFmpeg with libmp3lame).
- IME-aware typing feedback and pop-out window support.
- Local Ed25519 signature validation with online license and vault verification.
- No analytics or telemetry.

## Focus scenes

Choose a scene from the settings page or the command palette. A scene applies
its cursor, typewriter scrolling, typing feedback, and ambient sound choices as one atomic preset.
All scenes require a verified Crisp license. Changing an
individual scene-controlled setting marks the setup as `Custom`.

## Clean typing

Run `Toggle clean typing` or use the switch in settings. Both sidebars collapse
and the tab bar, view header, left ribbon and sidebar buttons disappear; the
status bar hides too unless you keep it in settings. Move the pointer to the top
of the window to bring the tab bar back while switching notes; the top strip
still drags the window. Leaving clean typing reopens only the sidebars that were
open before. The mode is not saved: it ends when the plugin unloads or Obsidian
restarts. The view header is hidden in note and structured reading views.
Desktop only. Requires a valid Crisp license.

## Auto-fold note properties

Turn on **Auto-fold note properties** in Focus settings to collapse the
properties block when you open an existing note. Newly created notes stay
expanded. If you expand properties by hand, switching to another tab and
returning keeps them open. The option is off by default, works without a Crisp
license, and uses Obsidian's native properties collapse without editing the
note's frontmatter. Notes opened in source mode are left unchanged.

## Mechanical pointer

On desktop, Crisp Focus can replace the mouse pointer with small metal ones: arrow, hand, text, zoom, move and wait. Each holds a gear and a ruby bearing that turn when you press. Choose steel, titanium, brass or blued, one of three sizes, and whether the pointer moves. It works outside focus mode too and is off by default.

## Structured reading

Run `Toggle structured reading` in a Markdown note to read in its current tab,
or `Open structured reading side-by-side` to read beside the original. Both
layouts are also available from the note's right-click menu. Switch between
Original, Structured, and Sentence focus from the reading toolbar.
In Sentence focus, use ↑ and ↓ to move between sentences. Press Esc or use
Back to note to exit. The toolbar hides as you scroll down and reappears
when you scroll up. The Show line numbers switch in Focus settings under
Structured reading applies across reading views.
The sun button in the reading toolbar (or the Light and shade switch in
settings) adds static leaf shadows, window light and paper grain behind the
reader, with separate light and dark variants.

Formatted paragraphs and Markdown lists also participate in sentence focus.
Links remain clickable, and ordered, unordered, nested, and task lists keep
their markers and checkboxes.

In side-by-side mode, the reader refreshes after you pause typing in the
source note. It keeps the current sentence and scroll position where possible.

Structured reading formats the display without editing the Markdown file.
On desktop, opening the reader also enters Clean typing. It requires a
valid Crisp license.

## Focus sessions

Start a custom-duration session from settings, use the 25/50-minute command
palette shortcuts, or open the panel from the status bar. The status bar shows
the remaining time; clicking it opens the pomodoro panel, where a running
session can be paused, resumed or ended. Ambient sound stays silent while a session is paused. Session state is stored in the
current vault so an unfinished countdown survives plugin reloads. Completing
or stopping a session turns Focus mode off and stops ambient audio.

## Pomodoro

Click the status-bar item (or run `Open pomodoro timer`) to open the pomodoro
panel. A pomodoro alternates focus and break phases: 25-minute focus and
5-minute short breaks by default, with a 15-minute long break after every four.
Breaks turn Focus effects and ambient sound off; the next focus phase turns them
back on. By default the next focus waits for you after a break. A soft two-note
chime marks the end of each phase. The pomodoro timer requires a valid Crisp
license, including single focus sessions.

The panel draws the set as a row of tomato plants: the current one grows with
the timer and its tomato turns red when the pomodoro is done, while the sun
crosses the sky once per phase (a rain cloud during breaks). With Crisp Tempo
installed, pick one of up to three tasks in the panel and the focus time is
recorded on it; you can switch tasks at any point in the cycle.

Other plugins can follow sessions through the `crisp-focus:session` workspace
event (`apiVersion` 3). Each event carries the session id, `kind` (`focus` or
`break`), `phase`, planned minutes, elapsed time, whether it completed, and
`task` (`{ source, id, title }` or `null`); Crisp Pulse uses it to record focus
time.

From `focusApiVersion` 2, `startFocusSession(minutes, { task })` and
`startPomodoro({ task })` bind a session to a task from another plugin. Crisp
Tempo uses this to start focus from a task and record the time on it. A pomodoro
keeps the task until another one is picked in the panel; starting another session ends the running
one under its own task. The panel shows the task title.

From `focusApiVersion` 3 (1.9.0), every focus session that completes, or ends
early after at least a minute, is added to a session log before its end event
fires, and the end event carries the entry's `seq`. `getSessionLog()` returns
`{ apiVersion, sessions }`: copies of the last 300 entries, oldest first, each the
end event's fields plus `seq`. A plugin that was disabled or reloading when a
session ended can read the log later and record what it missed, deduplicating
by session `id`. Breaks are not logged.

## License verification and privacy

Focus mode, the animated cursor, all scenes, single focus sessions, typewriter
scrolling, clean typing, structured reading, the pomodoro timer, typing feedback and ambient
soundscapes require a valid Crisp license. Without one,
saved typewriter choices are kept but have no effect until activation. A
license with an expiry date stops unlocking these features at that moment,
even while Obsidian stays open. License signatures are
validated locally first. Online verification sends the license key, plugin ID, vault ID when available, and device identifier to verify the license and its seats. The verification request does not include note content. The first activation needs an internet
connection. After that, this device works offline for up to 45 days, and going online once renews it.
An explicit rejection from the service (for example, a revoked license or no seats left) disables these features and pauses an active session. The same-vault device warning is not a rejection.

The license code is stored only in the current vault's plugin `data.json`.
Keep that file private and exclude it from shared archives.
If `data.json` becomes unreadable (for example after an interrupted sync), the
plugin copies it to `data.json.corrupt-<timestamp>` before falling back to
defaults, and never overwrites it when that copy cannot be made.

## Release files

The two winter tracks are built into `main.js` and play offline after installing
only the three standard release files (`main.js`, `manifest.json`, `styles.css`).
The ZIP includes the `audio/` directory with all six tracks, including the
original rain, campfire, ocean, and wind. Keep each vault's `data.json` when
deploying an update.

To update by hand, replace only the three release files in the existing plugin
folder. Do not install GitHub's "Source code" archive; it unpacks to a new
folder for every version. If the folder did change, Crisp Focus takes settings
and focus sessions over from the old one at startup, or from a copy it keeps on
this device (without the license key).

更新时只替换这三个发布文件，保留原文件夹；不要用 GitHub 的 Source code 压缩包安装。
文件夹换了，启动时会从旧文件夹或本机备份自动接回设置和专注记录。

## Distribution checklist

Before public distribution, verify that all bundled audio files have
redistribution rights compatible with the repository's source-code license.

## 多设备与授权名额 / Vault seats and devices

同一授权下，同一个库在多台设备上共用一个名额。请同步库标识后在新设备上联网验证。过去 30 天内，同一个库有 6 台或更多设备联网验证时只显示提醒，不会因此锁定授权。

库标识保存在库配置目录的 `crisp-vault-id.json`（默认目录为 `.obsidian`）。如果没有同步这个文件，不同设备可能被当作不同的库。无法读取或创建库标识时，兼容验证可能按旧的设备方式计数。请勿把授权码粘贴到公开反馈里。

Devices that share the same vault ID use one seat on the same license. Sync the vault ID before verifying on a new device. Six or more devices using that vault in the last 30 days trigger a warning, not a lock.

The vault ID lives in the vault configuration folder in `crisp-vault-id.json` (under `.obsidian` by default). If this file does not sync, devices may count as separate vaults. When a vault ID cannot be read or created, compatibility checks can still count by device. Never paste your license key into a public issue.
