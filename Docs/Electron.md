# Electron integration

[Developer guide](README.md)

## Trace a native request

Follow `cpuinfo` through these four files when debugging a missing result.

1. [Commands.js](../Modules/Commands.js) matches the exact command and calls the renderer function `getCPUInfo()`.
2. [System.js](../Modules/System.js) awaits `window.electronAPI.getCPUInfo()` and reads the first processor entry to format its output.
3. [preload.js](../preload.js) uses `contextBridge.exposeInMainWorld` to expose a fixed set of functions. The CPU function returns the promise from `ipcRenderer.invoke('get-cpu-info')`.
4. [App.js](../App.js) registers `ipcMain.handle('get-cpu-info', ...)` and returns the array from `os.cpus()`.

A browser loading the HTML directly has no Electron preload. The CPU handler assumes the bridge exists. By contrast, `getResources()` in [Hash.js](../Modules/Hash.js) checks for the disk method and prints a fallback when absent.

## Selected bridge contracts

| Preload method | IPC channel | Main process behavior |
| --- | --- | --- |
| `getCPUInfo()` | `get-cpu-info` | Returns processor records including model, speed and timings. |
| `getDiskInfo()` | `get-disk-info` | Resolves to raw command output. Rejects for an unsupported platform or execution failure. |
| `checkappupdates()` | `check-app-updates` | Starts the packaged app's electron-updater check. |
| `openclock()` | `open-clock` | Runs a platform-specific clock command. See `openClock()` in [OS.js](../Modules/OS.js). |
| `opensetting()` | `open-settings` | Requests the OS settings application. |
| `systemscreenshot()` | `take-screenshot` | Requests a desktop capture. |

For disk reporting, App.js uses `wmic logicaldisk` on Windows and `df -h /` on macOS, Linux, OpenBSD and FreeBSD. Hash.js splits the second line and expects at least five fields in df order. A successful Windows call can still produce no disk line. Check the returned format before changing the IPC channel.

## Extend the bridge

The window enables sandboxing and context isolation and disables renderer Node integration. Keep native work in App.js. Add one narrowly scoped handler, expose a matching method in preload.js and call it from the renderer. Validate the sender and any arguments in the main process. Keep shell commands fixed and avoid exposing a general command runner. Page scripts have access to the exposed methods, including power controls.

Directory navigation uses a narrow bridge that stores the current directory in App.js. `cd`, `pwd`, `ls` and `dir` resolve against that directory without opening a shell. Git commands also run from the current directory, allowing Git to discover a repository from any subfolder. Keep Git arguments fixed and pass commit messages as separate arguments with `execFile`. `git:commit:<message>` commits staged changes only, and `git:push:origin` finds and pushes only the current branch to `origin`.

Test a read-only method first. Check for an absent bridge before invoking it and catch rejected promises. Format the error into a single string because `echo(text)` ignores extra arguments. Avoid testing shutdown, restart or sign-out as general connectivity checks.

## Updates

Packaged builds use `electron-updater` from App.js. Startup and the terminal's `update` command use the same updater check. The GitHub publisher configuration in `package.json` supplies the repository and release metadata. Windows uses an NSIS installer, macOS uses universal DMG and ZIP packages, and Linux uses an x64 AppImage. The release workflow publishes each platform's updater metadata beside its installer assets.

When a release is available, Elsa shows the full GitHub release description before downloading. The release workflow fills that description with each commit subject since the preceding version tag. After download, Elsa offers to restart immediately or install the update the next time the app exits.

The Windows installer is named `Elsa.exe`, which keeps the download URL expected by existing Windows versions while also serving as the NSIS update package for current builds. The NSIS installer uses the previous Windows install directory so the first new release can replace the existing app files.

electron-updater requires signed macOS applications for automatic macOS updates. The GitHub workflow can build the universal packages without signing credentials, but macOS automatic updates need Apple signing and notarization credentials configured in the repository.
