# Development and packaging

[Developer guide](README.md)

## Run from source

Open a terminal in the directory containing [package.json](../package.json) and [App.js](../App.js). Use Node.js 24 as pinned by [.nvmrc](../.nvmrc). The package accepts Node 24 or newer and [.npmrc](../.npmrc) enables strict engine checks.

```powershell
node --version
npm ci
npm start
```

`npm ci` replaces the installed dependency tree using the lockfile. The start script runs `electron .`. Startup contacts GitHub for updates. Choose **No** if prompted during development to keep testing the checkout. See [update behavior](Electron.md#updates) for what accepting does.

## Resolve files from the document

[Directory.js](../Modules/Directory.js) and [Modules.js](../Modules/Modules.js) use relative URLs. In a source run the base is the directory of [index.html](../index.html). Inspect the actual targets in the renderer console.

```js
new URL('../../Bin/Images/example.png', document.baseURI).href
new URL('../../API/Apikeys.js', document.baseURI).href
```

For example, if the document is at `D:\Projects\Elsa\Elsa\Elsa\index.html`, the image resolves to `D:\Projects\Elsa\Bin\Images\example.png`. The other Bin subdirectories are `Videos`, `Audios`, `Documents`, `Applications` and `Scripts`. A source run does not search `dist/Bin` or `dist/API` as a fallback.

[Gemini.js](../Modules/Models/Gemini/Gemini.js) reads the global `geminiapi` and sends it as the `x-goog-api-key` header with a generation request. A missing binding can throw before the empty-string check. For local development without Gemini, an external `Apikeys.js` containing `const geminiapi = ''` skips that request. Keep credentials out of tracked files and distributable assets. Renderer scripts can read this value.

## Smoke checks

There is no npm test script. After the renderer finishes loading, check these paths in order.

| Action | Expected result |
| --- | --- |
| Enter `ver` | The displayed version matches `currentVersion` in Modules.js. |
| Enter `echo:hello*2` | Two separate lines read `hello`. |
| Press Up | The last submitted line returns to the input. |
| Enter `cpuinfo` in Electron | CPU details appear if the bridge is available and the OS returns processors. |
| Enter `clear` | The page reloads and the previous history is gone. |

If the banner fails but manual `ver` works later, see [startup order](Architecture.md#startup-order). For dependency advisories the project exposes `npm run audit`.

## Windows release handoffs

1. Compare the version in [package.json](../package.json), the root lockfile entry, [Modules.js](../Modules/Modules.js) and `AppVersion` in [Elsa.iss](../dist/Elsa.iss). Each has its own stored value.
2. `npm run package` calls `electron-packager` for Windows x64 with `--out=dist --overwrite`. The manifest does not declare that CLI. Check that it is available before running the script. The dependency named `package` does not supply it.
3. Inspect the output directory before compiling the Inno Setup script. Its file rule copies only `dist/Elsa/*` recursively and expects `Elsa.exe` at the root of that tree. Stage the packaged application there if its folder name differs. Sibling directories such as `dist/Bin` are outside that rule. Verify the document-relative URLs again in the staged build.
4. Inno Setup produces `dist/Output/Setup.exe`. The updater requests an asset named `Elsa.exe` under a tag like `v3.0.0`. Check the published filename and verify that the asset works on a clean installation. The npm script does not compile the installer or publish a release.
