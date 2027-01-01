# Command development

[Developer guide](README.md)

## Trace a submission

The form in [index.html](../index.html) calls `runCmd(input.value, true, true)`. The parameters in [Commands.js](../Modules/Commands.js) are independent.

| Parameter | Effect |
| --- | --- |
| `command` | Original string. The dispatcher does no global trimming or case conversion. |
| `inMemory` | Stores nonempty input unless it matches the most recent entry. Updates history navigation state. |
| `fromInput` | Clears the field and echoes the prompt plus raw input before dispatch. Resets the prompt at the end of normal execution. |

The startup call `runCmd("ver")` omits both flags. It produces output without adding a history entry or echoing the submitted line.

## Command history

`history` lists the commands saved in the current session. `history:search:<text>` filters them without changing the original entry numbers, and `history:clear` empties the session list and resets Up-arrow recall. History stays in memory and is discarded when Elsa closes.

```text
history
history:search:update
history:clear
```

In normal mode, the first matching branch wins. Exact comparisons, `startsWith` and `includes` coexist. An earlier substring test can intercept a later command through its payload. A case-insensitive replacement inside a branch cannot make the preceding match case-insensitive. An unmatched line reaches `errorhandling()` in [System.js](../Modules/System.js).

For example, `echo:hello*2` enters the prefix branch. It strips the prefix and trims the payload. `echoFunction` matches the repetition count and `outputRepeat` calls [echo](../Scripts/Process.js) twice. Direct calls to `echo` have special cases. The values `on` and `off` change echo state, and blank input reports the state. Prefix arbitrary output with a label if these values must display literally.

## Add a renderer command

Here is an illustrative command that counts Unicode code points. The example is not installed. Add the helper to [String.js](../Modules/String.js), which is already loaded.

```js
function showCodePointCount(value) {
    if (!value) {
        echo("Usage: codepoints:<text>")
        return
    }
    echo("Code points: " + Array.from(value).length)
}
```

In the existing chain, insert this branch immediately before the `ver` branch, keeping the following branch intact. Placing it early protects payloads containing other command prefixes.

```js
} else if (commandName.startsWith("codepoints:")) {
    showCodePointCount(commandName.slice("codepoints:".length))
```

Slicing preserves spaces and embedded colons. If creating a new file, add its exact path to [Modules.js](../Modules/Modules.js). Add a `codepoints` entry to `commandDictionary` in System.js for `whatis: codepoints`. That dictionary supplies descriptions only. Dispatch still requires the branch. Document the public syntax separately in [Help.md](../Documentation/Help.md), then run `npm run help:pdf` to regenerate the PDF.

| Test after adding the example | Expected output |
| --- | --- |
| `codepoints:A😀` | `Code points: 2` |
| `codepoints: a:b` | `Code points: 4` |
| `codepoints:github:x` | `Code points: 8` without opening a site |
| `codepoints:` | Usage message |

For asynchronous handlers, catch failures inside the handler and print a useful message. The dispatcher does not await handler promises. The prompt can reset before results appear. For native capabilities, follow the [IPC path](Electron.md) and handle the browser case explicitly.
