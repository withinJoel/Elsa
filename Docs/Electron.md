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
| `openclock()` | `open-clock` | Runs a platform-specific clock command. See `openClock()` in [OS.js](../Modules/OS.js). |
| `opensetting()` | `open-settings` | Requests the OS settings application. |
| `systemscreenshot()` | `take-screenshot` | Requests a desktop capture. |

For disk reporting, App.js uses `wmic logicaldisk` on Windows and `df -h /` on macOS, Linux, OpenBSD and FreeBSD. Hash.js splits the second line and expects at least five fields in df order. A successful Windows call can still produce no disk line. Check the returned format before changing the IPC channel.

## Extend the bridge

The window enables sandboxing and context isolation and disables renderer Node integration. Keep native work in App.js. Add one narrowly scoped handler, expose a matching method in preload.js and call it from the renderer. Validate the sender and any arguments in the main process. Keep shell commands fixed and avoid exposing a general command runner. Page scripts have access to the exposed methods, including power controls.

Test a read-only method first. Check for an absent bridge before invoking it and catch rejected promises. Format the error into a single string because `echo(text)` ignores extra arguments. Avoid testing shutdown, restart or sign-out as general connectivity checks.

## Updates

The startup check and the terminal command take separate paths.

- **Startup** runs `checkForUpdates()` in App.js. It checks GitHub API quota, reads the local package version and compares it for equality with the latest release tag after removing `v`. Any difference can trigger a prompt, including a local version ahead of the release.
- **Accepting the prompt** streams the release asset to `Elsa.exe` in the downloads directory. After the completion dialog, the code calls `exec(filePath)`. Its success callback calls `app.quit()` and attempts another launch. The code does not verify the downloaded artifact before execution.
- **Terminal** dispatches `update` to `getUpdate()` in System.js. It checks `navigator.onLine` and compares `currentVersion` with a renderer variable named `latestVersion`. The local variable inside App.js is inaccessible here. If no renderer script defines that name, the online path throws. When the comparison indicates an update, it opens the download URL in a new window.

See [Windows release handoffs](Development.md#windows-release-handoffs) for the expected asset name and installer layout.
