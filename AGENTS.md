# Working on Elsa

Keep shared instructions here. Agent-specific files should only load or point to this file.

## Find the relevant code

- `App.js` runs the Electron main process. Keep privileged operations behind the narrow API in `preload.js`.
- `index.html` loads classic renderer scripts that share globals. Check for name collisions and avoid assuming dynamically loaded scripts execute in order.
- For terminal changes, trace keyboard handling in `Scripts/Process.js` through `runCmd` in `Modules/Commands.js` to the feature handler in `Modules/`. Register new scripts in `Modules/Modules.js`. Update `Documentation/Help.md` whenever a command is added or its syntax changes, then regenerate `Documentation/Help.pdf` with `npm run help:pdf`. The PDF layout lives in `Documentation/HelpTemplate.html`.
- Resolve renderer paths relative to `index.html`. Keep local API keys out of the repository and packaged assets.

## Run and verify

Use Node.js 24 from `.nvmrc`. Run `npm ci` for a clean install and `npm start` to launch Electron. The start lifecycle installs the pinned Electron binary if it is missing. Decline any update prompt while testing the checkout.

There is no npm test script. Run `node --check <file>` on changed JavaScript files. For terminal changes, try `ver`, then `echo:hello*2` and confirm two lines of output. Press Up to recall the command. Exercise the changed behavior and report any checks you could not run.

For local packaging, use `npm run package`; electron-builder writes output under the ignored `release/` directory. For GitHub releases, push a matching version tag or run `.github/workflows/release.yml` from `main` in the Actions tab. `npm run version:next` advances the UTC `YYYY.MMDD.N` version and synchronizes the package, lockfile and renderer version before release.
