# Development and packaging

[Developer guide](README.md)

## Run from source

Open a terminal in the directory containing [package.json](../package.json) and [App.js](../App.js). Use Node.js 24 as pinned by [.nvmrc](../.nvmrc). The package accepts Node 24 or newer and [.npmrc](../.npmrc) enables strict engine checks.

```powershell
node --version
npm ci
npm start
```

`npm ci` replaces the installed dependency tree using the lockfile. The start lifecycle installs the Electron binary pinned by the package when it is missing, then runs `electron .`. Automatic update checks run only in packaged builds. See [update behavior](Electron.md#updates) for the installed app flow.

## Update the command reference

Edit [Help.md](../Documentation/Help.md), which is the source for the user guide. The pink and plum PDF layout is in [HelpTemplate.html](../Documentation/HelpTemplate.html). Regenerate the PDF from the repository root with:

```powershell
npm run help:pdf
```

This writes [Help.pdf](../Documentation/Help.pdf) using the version in `package.json`.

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

## GitHub releases

The release workflow runs from the repository root, regardless of where the repository sits in a local folder tree. Start it by pushing a matching `v*` version tag or by choosing **Actions → Build and publish release → Run workflow** on `main`. A manual run uses the version in `package.json` and creates its matching tag. GitHub Actions builds Windows x64, Linux x64 and universal macOS packages on their native runners, then publishes one release after the platform jobs finish.

Prepare a release with the UTC date format `YYYY.MMDD.N`. For the first release on a date, the version starts at `.0`. The release workflow validates the package, lockfile and renderer versions before building. After the release publishes successfully, it runs `npm run version:next` and pushes a commit that advances [package.json](../package.json), [package-lock.json](../package-lock.json) and the renderer version in [Modules.js](../Modules/Modules.js). The next release is then ready from `main` without a manual version edit.

If the automatic bump cannot push to `main`, check that the repository allows the Actions token to push to the branch, then rerun the failed bump job. `npm run version:next` can also prepare the next version locally.

The workflow rejects a tag if its version differs from the package, lockfile or renderer. It generates the release body from all commit subjects between the previous `v*` tag and the tagged commit. The app displays that release body in its update prompt.

The Windows NSIS installer is published as `Elsa.exe`; this is both the current updater's installer and the asset name older Windows versions already request. Linux publishes `Elsa-linux-x64.AppImage`. macOS publishes `Elsa-mac-universal.dmg` and `Elsa-mac-universal.zip`. Releases are drafted first so electron-builder can attach each platform's updater metadata and assets, then published when all platform builds succeed.

Automatic macOS updates require Apple code signing and notarization. Without those repository secrets, the macOS packages still build and publish, but users must install them manually.
