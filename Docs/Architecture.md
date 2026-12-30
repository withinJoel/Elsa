# Runtime architecture

[Developer guide](README.md)

## Startup order

1. Electron reads the `main` entry in [package.json](../package.json). [App.js](../App.js) runs as an ES module, creates a BrowserWindow, selects [preload.js](../preload.js) and loads [index.html](../index.html). On DOM readiness it injects additional body and scrollbar CSS.
2. The page creates `#log`, `#prompt` and `#input`. Its classic scripts load TensorFlow.js, BodyPix, DeepLab, OpenCV, Tone, Face API and DOMPurify before the terminal scripts.
3. [Variables.js](../Scripts/Variables.js) stores DOM references and initializes per-window state. [Modules.js](../Modules/Modules.js) loads configuration, datasets, helpers and feature packages in insertion order and exposes a promise for completion. The external API key file is optional.
4. [Commands.js](../Modules/Commands.js) defines `runCmd`. [Process.js](../Scripts/Process.js) installs keyboard handling and waits for the module promise before calling `cmd()`, which runs `ver`, prints the welcome lines and resets the prompt.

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
