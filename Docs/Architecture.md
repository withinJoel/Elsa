# Runtime architecture

[Developer guide](README.md)

## Startup order

1. Electron reads the `main` entry in [package.json](../package.json). [App.js](../App.js) runs as an ES module, creates a BrowserWindow, selects [preload.js](../preload.js) and loads [index.html](../index.html). On DOM readiness it injects additional body and scrollbar CSS.
2. The page creates `#log`, `#prompt` and `#input`. Its classic scripts load TensorFlow.js, BodyPix, DeepLab, OpenCV, Tone and Face API before the terminal scripts.
3. [Variables.js](../Scripts/Variables.js) stores DOM references and initializes per-window state. [Modules.js](../Modules/Modules.js) defines the version and appends script elements for configuration, datasets, helpers and feature packages.
4. [Commands.js](../Modules/Commands.js) defines `runCmd`. [Process.js](../Scripts/Process.js) installs keyboard handling and immediately calls `cmd()`, which runs `ver`, prints the welcome lines and resets the prompt.

The loader appends external scripts without waiting for their load events. Their listing order does not guarantee execution order. In particular, `ver` needs `Version()` from [System.js](../Modules/System.js). If that script is still loading, the initial call can throw and skip the remaining welcome lines. Check the first console error and the request for System.js before debugging prompt styling.

Two lifecycle paths in App.js call `createWindow()` at startup, one in `app.whenReady().then(...)` and one in `app.on('ready', ...)`. This can produce two independent terminals. There are also two activation handlers. One checks the window count and the other references `mainWindow`, which is undeclared in App.js.

## State and rendering

| State | Owner and lifetime |
| --- | --- |
| Command history | `memory`, `memoryPos` and `navigatingInMemory` are shared by dispatch and arrow-key navigation within one document. |
| Prompt | `resetPrompt()` derives the default text from the `path` array, updates `#prompt` and measures its width for `--prompt-offset`. This path starts at `$` and is independent of filesystem URLs. |
| Output | `echo()` appends a div using `innerText`. The log lives in the DOM. The clear aliases call `refreshPage()`, which reloads the entire document. |
| Feature globals | Classic scripts share the renderer scope. Check for duplicate names before adding a top-level function or constant. |

## Media and models

[Media.js](../Modules/Media.js) builds URLs from [directory prefixes](../Modules/Directory.js) and supplied filenames. [Drag And Drop.js](../Modules/Drag%20And%20Drop.js) takes the first dropped File directly, then uses FileReader or object URLs. A successful drop therefore does not verify a Bin path. The text preview writes file contents into a new document using `document.write`. Use trusted text fixtures for testing.

[Detect Face.js](../Modules/Packages/Detect%20Face.js) illustrates a third dependency. It loads detector, landmark, recognition and expression weights from `Modules/Models/Faceapi/` before setting the image source. If the library exists but detection fails, inspect requests for manifests and shards as well as the input image. The handler removes an existing preview selected by its `data-role` before validating the new input, so a disappearing preview alone does not indicate success.
