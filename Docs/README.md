# Elsa developer guide

Elsa runs a terminal-style interface in an Electron window. The renderer interprets each line as an Elsa command. Only specific features cross into the main process to perform native operations.

| Task | Start here |
| --- | --- |
| Run from source, check paths or prepare a Windows build | [Development and packaging](Development.md) |
| Debug the startup banner, a missing function or a media preview | [Runtime architecture](Architecture.md) |
| Add a command and verify dispatch, output and history | [Command development](Commands.md) |
| Trace a native call or investigate an update prompt | [Electron integration](Electron.md) |

For the command reference, see [Syntax](../Documentation/Syntax.md). The existing [Documentation](../Documentation/) folder also contains the user help PDF and terms.

## Where to start debugging

Enter `echo:hello` after the window loads. If the input line appears but the response does not, inspect the renderer console and check whether `typeof echoFunction` returns `"function"`. If echo works but `cpuinfo` fails, check `typeof window.electronAPI?.getCPUInfo` in the same window. These probes separate a renderer loading issue from a missing desktop bridge.
