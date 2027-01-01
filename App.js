// Import necessary modules
import { app, BrowserWindow, screen, Menu } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import contextMenu from 'electron-context-menu';
import os from 'os'; // For OS details
import { dialog } from 'electron';
import { ipcMain } from 'electron';
import { exec, execFile } from 'child_process'; // To execute fixed OS commands and Git arguments
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import electronUpdater from 'electron-updater';

// Handle __dirname and __filename in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const { autoUpdater } = electronUpdater;
const execFileAsync = promisify(execFile);
const buildingHelpPdf = process.argv.includes('--help-pdf');

let currentWorkingDirectory = os.homedir();
let previousWorkingDirectory = null;

function assertTrustedGitSender(event) {
  try {
    if (event.senderFrame !== event.sender.mainFrame) throw new Error();
    const senderPath = path.resolve(fileURLToPath(event.senderFrame.url));
    const appPagePath = path.resolve(__dirname, 'index.html');
    if (senderPath !== appPagePath) throw new Error();
  } catch {
    throw new Error('Git commands can only be used from the Elsa window.');
  }
}

async function runGit(args, cwd) {
  try {
    const { stdout = '', stderr = '' } = await execFileAsync('git', args, {
      cwd,
      encoding: 'utf8',
      windowsHide: true,
      maxBuffer: 8 * 1024 * 1024,
      timeout: 60_000,
    });
    return [stdout, stderr].filter(Boolean).join('\n').trimEnd();
  } catch (error) {
    const details = [error?.stdout, error?.stderr].filter(Boolean).join('\n').trim();
    throw new Error(details || `Git could not run: ${error?.message || error}`);
  }
}

function limitCommandOutput(output) {
  const maxCharacters = 20_000;
  if (output.length <= maxCharacters) return output || 'Command completed with no output.';
  return `${output.slice(0, maxCharacters)}\n\nOutput truncated. Run the command in a full terminal for the complete result.`;
}

if (!buildingHelpPdf) {
  contextMenu({
    showInspectElement: true,
  });
}

// Function to create the main application window
function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  const win = new BrowserWindow({
    title: "Elsa",
    backgroundColor: "#090909",
    width: 1250,
    minWidth: 1250,
    height: 600,
    frame: true,
    closable: true,
    center: true,
    hasShadow: true,
    fullscreen: false,
    fullscreenable: true,
    opacity: 1.0,
    autoHideMenuBar: true,
    resizable: true,
    maximizable: true,
    icon: path.join(app.getAppPath(), 'Logo/Elsa.ico'),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      enableRemoteModule: false,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      worldSafeExecuteJavaScript: true,
      additionalArguments: ['--allow-file-access-from-files'],
      safeDialogs: true,
      preload: path.join(__dirname, 'preload.js'), // Load the preload script
    },
  });

  // Load the local HTML file
  win.loadFile('index.html');

  // Set window margins and padding to 0
  win.webContents.on('dom-ready', () => {
    win.webContents.insertCSS(`
      html, body {
        margin: 0;
        padding: 0;
        width: 100vw;
        height: 100vh;
        overflow: auto;
      }
      #app {
        width: 100%;
        height: 100%;
      }
      /* Custom scrollbar styles to ensure they are visible */
      ::-webkit-scrollbar {
        width: 3px;
        height: 12px;
      }
      ::-webkit-scrollbar-track {
        background: transparent;
        -webkit-app-region: no-drag; /* Make scrollbar track non-draggable */
      }
      ::-webkit-scrollbar-thumb {
        background: white;
        border-radius: 30px;
        -webkit-app-region: no-drag; /* Make scrollbar thumb non-draggable */
      }
      ::-webkit-scrollbar-thumb:hover {
        background: #555;
      }
    `);
  });
}

// Electron app lifecycle events
if (buildingHelpPdf) {
  app.whenReady().then(async () => {
    try {
      const { generateHelpPdf } = await import('./Scripts/generate-help-pdf.mjs');
      await generateHelpPdf();
    } catch (error) {
      console.error(`Could not generate Help.pdf: ${error?.stack || error}`);
      process.exitCode = 1;
    } finally {
      app.quit();
    }
  });
} else {
  app.whenReady().then(() => {
    createWindow();
    checkForUpdates();

    app.on('activate', () => {
      // On macOS, recreate a window when the dock icon is clicked and there are no other windows open.
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  // On macOS, it's common for applications to stay open until the user explicitly quits.
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

///////////////////////////////Update
let isCheckingForUpdates = false;
let isUpdatePromptOpen = false;
let pendingReleaseNotes = '';

function formatReleaseNotes(releaseNotes) {
  if (typeof releaseNotes === 'string' && releaseNotes.trim()) {
    return releaseNotes.trim();
  }

  if (Array.isArray(releaseNotes)) {
    const notes = releaseNotes
      .map((entry) => typeof entry === 'string' ? entry : entry?.note)
      .filter((note) => typeof note === 'string' && note.trim());
    if (notes.length > 0) return notes.join('\n\n');
  }

  return 'No commit messages were included with this release.';
}

autoUpdater.autoDownload = false;

async function checkForUpdates() {
  if (!app.isPackaged || isCheckingForUpdates) return;
  isCheckingForUpdates = true;

  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    console.error(`Error checking for updates: ${error}`);
  } finally {
    isCheckingForUpdates = false;
  }
}

autoUpdater.on('update-available', async (updateInfo) => {
  if (isUpdatePromptOpen) return;
  isUpdatePromptOpen = true;
  pendingReleaseNotes = formatReleaseNotes(updateInfo.releaseNotes);

  try {
    const result = await dialog.showMessageBox({
      type: 'info',
      buttons: ['Update now', 'Later'],
      defaultId: 0,
      cancelId: 1,
      title: 'Update Available',
      message: `Elsa ${updateInfo.version} is available. Download and install it?`,
      detail: pendingReleaseNotes,
    });

    if (result.response === 0) {
      await autoUpdater.downloadUpdate();
    }
  } catch (error) {
    console.error(`Error downloading update: ${error}`);
  } finally {
    isUpdatePromptOpen = false;
  }
});

autoUpdater.on('update-downloaded', async () => {
  const result = await dialog.showMessageBox({
    type: 'info',
    buttons: ['Restart now', 'Later'],
    defaultId: 0,
    cancelId: 1,
    title: 'Update Ready',
    message: 'The update is ready to install.',
    detail: `${pendingReleaseNotes}\n\nChoose Restart now to apply it immediately.`,
  });

  if (result.response === 0) {
    autoUpdater.quitAndInstall();
  }
});

autoUpdater.on('error', (error) => {
  console.error(`Automatic update error: ${error}`);
});

ipcMain.handle('check-app-updates', async () => {
  if (!app.isPackaged) {
    return 'Automatic updates are available in the installed app.';
  }

  await checkForUpdates();
  return 'Update check complete.';
});

ipcMain.handle('get-working-directory', (event) => {
  assertTrustedGitSender(event);
  return currentWorkingDirectory;
});

ipcMain.handle('change-working-directory', async (event, requestedPath = '') => {
  assertTrustedGitSender(event);
  if (typeof requestedPath !== 'string' || requestedPath.length > 4096 || requestedPath.includes('\0')) {
    throw new Error('Invalid directory path.');
  }

  const target = requestedPath.trim();
  let resolvedPath;
  if (!target || target === '~') {
    resolvedPath = os.homedir();
  } else if (target === '-') {
    if (!previousWorkingDirectory) throw new Error('There is no previous directory yet.');
    resolvedPath = previousWorkingDirectory;
  } else {
    const expandedPath = target.replace(/^~(?=$|[\\/])/, os.homedir());
    resolvedPath = path.resolve(currentWorkingDirectory, expandedPath);
  }

  let directoryInfo;
  try {
    directoryInfo = await fs.stat(resolvedPath);
  } catch {
    throw new Error(`Directory not found: ${resolvedPath}`);
  }
  if (!directoryInfo.isDirectory()) throw new Error(`Not a directory: ${resolvedPath}`);

  const canonicalPath = await fs.realpath(resolvedPath);
  if (canonicalPath !== currentWorkingDirectory) previousWorkingDirectory = currentWorkingDirectory;
  currentWorkingDirectory = canonicalPath;
  return currentWorkingDirectory;
});

ipcMain.handle('list-working-directory', async (event) => {
  assertTrustedGitSender(event);
  const entries = await fs.readdir(currentWorkingDirectory, { withFileTypes: true });
  const listing = entries
    .sort((first, second) => first.name.localeCompare(second.name, undefined, { sensitivity: 'base' }))
    .map((entry) => `${entry.isDirectory() ? '[DIR] ' : '       '}${entry.name}`)
    .join('\n');
  return limitCommandOutput(listing || '(empty directory)');
});

ipcMain.handle('git-run-command', async (event, action, value = '') => {
  assertTrustedGitSender(event);

  if (!['status', 'log', 'diff', 'branch', 'commit', 'push'].includes(action)) {
    throw new Error('Unsupported Git command.');
  }
  const cwd = currentWorkingDirectory;
  let args;
  switch (action) {
    case 'status':
      args = ['status', '--short', '--branch'];
      break;
    case 'log':
      args = ['log', '-10', '--oneline', '--decorate'];
      break;
    case 'diff':
      args = ['--no-pager', 'diff', '--no-ext-diff', '--color=never'];
      break;
    case 'branch':
      args = ['branch', '--show-current'];
      break;
    case 'commit': {
      const message = typeof value === 'string' ? value.trim() : '';
      if (!message || message.length > 500 || message.includes('\0')) {
        throw new Error('Usage: git:commit:<message> (message must be 1–500 characters).');
      }
      args = ['commit', '-m', message];
      break;
    }
    case 'push': {
      const branch = (await runGit(['branch', '--show-current'], cwd)).trim();
      if (!branch) throw new Error('Cannot push while HEAD is detached; switch to a branch first.');
      await runGit(['check-ref-format', '--branch', branch], cwd);
      args = ['push', 'origin', branch];
      break;
    }
  }

  const output = await runGit(args, cwd);
  if (action === 'branch' && !output) return 'HEAD is detached; there is no current branch name.';
  if (action === 'diff' && !output) return 'No unstaged changes.';
  return limitCommandOutput(output);
});

///////////////////////////////Open Clock
ipcMain.handle('open-clock', () => {
  return new Promise((resolve, reject) => {
    let clockCommand;
    switch (process.platform) {
      case 'win32':
        clockCommand = 'start /max ms-clock:';
        break;
      case 'darwin':
        clockCommand = 'open -a Clock';
        break;
      case 'linux':
        clockCommand = 'gnome-clocks';
        break;
      default:
        reject(new Error('Opening clock is not supported on this platform.'));
        return;
    }

    exec(clockCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing clock command: ${error.message}`));
        return;
      }
      resolve('Clock is opened.');
    });
  });
});

///////////////////////////////Open Map
ipcMain.handle('open-maps', () => {
  return new Promise((resolve, reject) => {
    let mapsCommand;
    switch (process.platform) {
      case 'win32':
        mapsCommand = 'start ms-drive-to:';
        break;
      case 'darwin':
        mapsCommand = 'open -a Maps';
        break;
      case 'linux':
        mapsCommand = 'xdg-open https://www.google.com/maps'; // Opens Google Maps in the default browser
        break;
      default:
        reject(new Error('Opening maps is not supported on this platform.'));
        return;
    }

    exec(mapsCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing maps command: ${error.message}`));
        return;
      }
      resolve('Maps is opened.');
    });
  });
});
///////////////////////////////Open Calendar
ipcMain.handle('open-calendar', () => {
  return new Promise((resolve, reject) => {
    let calendarCommand;
    switch (process.platform) {
      case 'win32':
        calendarCommand = 'start /max outlookcal:';
        break;
      case 'darwin':
        calendarCommand = 'open -a Calendar';
        break;
      case 'linux':
        calendarCommand = 'gnome-calendar';
        break;
      default:
        reject(new Error('Opening calendar is not supported on this platform.'));
        return;
    }

    exec(calendarCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing calendar command: ${error.message}`));
        return;
      }
      resolve('Calendar is opened.');
    });
  });
});

///////////////////////////////Shutdown
ipcMain.handle('shutdown-system', () => {
  return new Promise((resolve, reject) => {
    let shutdownCommand;
    switch (process.platform) {
      case 'win32':
        shutdownCommand = 'shutdown /s /t 0';
        break;
      case 'darwin':
      case 'linux':
      case 'openbsd':
      case 'freebsd':
        shutdownCommand = 'sudo shutdown -h now';
        break;
      default:
        reject(new Error('System shutdown is not supported on this platform.'));
        return;
    }

    exec(shutdownCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing shutdown command: ${error.message}`));
        return;
      }
      resolve('System is shutting down...');
    });
  });
});

///////////////////////////////Restart
ipcMain.handle('restart-system', () => {
  return new Promise((resolve, reject) => {
    let restartCommand;
    switch (process.platform) {
      case 'win32':
        restartCommand = 'shutdown /r /t 0';
        break;
      case 'darwin':
      case 'linux':
      case 'openbsd':
      case 'freebsd':
        restartCommand = 'sudo shutdown -r now';
        break;
      default:
        reject(new Error('System restart is not supported on this platform.'));
        return;
    }

    exec(restartCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing restart command: ${error.message}`));
        return;
      }
      resolve('System is restarting...');
    });
  });
});

// Sign out
ipcMain.handle('sign-out-system', () => {
  return new Promise((resolve, reject) => {
    let signOutCommand;
    switch (process.platform) {
      case 'win32':
        signOutCommand = 'shutdown /l';
        break;
      case 'darwin':
      case 'linux':
      case 'openbsd':
      case 'freebsd':
        signOutCommand = 'sudo pkill -KILL -u $USER';
        break;
      default:
        reject(new Error('Sign out is not supported on this platform.'));
        return;
    }

    exec(signOutCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing sign out command: ${error.message}`));
        return;
      }
      resolve('User is signing out...');
    });
  });
});

// Sleep
ipcMain.handle('sleep-system', () => {
  return new Promise((resolve, reject) => {
    let sleepCommand;
    switch (process.platform) {
      case 'win32':
        sleepCommand = 'rundll32.exe powrprof.dll,SetSuspendState 0,1,0';
        break;
      case 'darwin':
      case 'linux':
      case 'openbsd':
      case 'freebsd':
        sleepCommand = 'sudo pm-suspend';
        break;
      default:
        reject(new Error('System sleep is not supported on this platform.'));
        return;
    }

    exec(sleepCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing sleep command: ${error.message}`));
        return;
      }
      resolve('System is going to sleep...');
    });
  });
});

///////////////////////////////Open File Explorer
ipcMain.handle('open-file-explorer', () => {
  return new Promise((resolve, reject) => {
    let openCommand;
    const homeDir = os.homedir();

    switch (process.platform) {
      case 'win32':
        openCommand = `explorer.exe ${homeDir}`;
        break;
      case 'darwin':
        openCommand = `open ${homeDir}`;
        break;
      case 'linux':
      case 'openbsd':
      case 'freebsd':
        openCommand = `xdg-open ${homeDir}`;
        break;
      default:
        reject(new Error('Opening file explorer is not supported on this platform.'));
        return;
    }

    exec(openCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing open command: ${error.message}`));
        return;
      }
      resolve('File explorer opened.');
    });
  });
});

///////////////////////////////Open Calculator
ipcMain.handle('open-calculator', () => {
  return new Promise((resolve, reject) => {
    let command;

    switch (process.platform) {
      case 'win32':
        command = 'calc'; // Windows command to open the calculator
        break;
      case 'darwin':
        command = 'open -a Calculator'; // macOS command to open the calculator
        break;
      case 'linux':
        command = 'gnome-calculator'; // Linux command to open the calculator (GNOME desktop)
        break;
      default:
        reject(new Error('Opening the calculator is not supported on this platform.'));
        return;
    }

    exec(command, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing command: ${error.message}`));
        return;
      }
      resolve('Calculator opened successfully.');
    });
  });
});
///////////////////////////////Installed APPS
ipcMain.handle('get-installed-programs', () => {
  return new Promise((resolve, reject) => {
    let listProgramsCommand;
    switch (process.platform) {
      case 'win32':
        listProgramsCommand = 'powershell -Command "Get-ItemProperty HKLM:\\Software\\Wow6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* | Select-Object DisplayName, DisplayVersion"';
        break;
      case 'darwin':
        listProgramsCommand = 'system_profiler SPApplicationsDataType';
        break;
      case 'linux':
        // This is a generic command and might vary depending on the Linux distribution.
        listProgramsCommand = 'dpkg-query -W -f=\'${binary:Package} ${Version}\n\''; // For Debian-based systems.
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Listing installed programs is not supported on this platform.'));
        return;
      default:
        reject(new Error('Listing installed programs is not supported on this platform.'));
        return;
    }

    exec(listProgramsCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing command: ${error.message}`));
        return;
      }
      resolve(stdout);
    });
  });
});
///////////////////////////////System Mute
ipcMain.handle('mute-audio', () => {
  return new Promise((resolve, reject) => {
    let muteAudioCommand;

    switch (process.platform) {
      case 'win32':
        muteAudioCommand = 'powershell -Command "(New-Object -ComObject WScript.Shell).SendKeys([char]173)"'; // This sends the mute key to the system.
        break;
      case 'darwin':
        muteAudioCommand = 'osascript -e "set volume output muted true"';
        break;
      case 'linux':
        muteAudioCommand = 'amixer set Master mute'; // This command assumes 'amixer' is installed.
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Muting audio is not supported on this platform.'));
        return;
      default:
        reject(new Error('Muting audio is not supported on this platform.'));
        return;
    }

    exec(muteAudioCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error muting audio: ${error.message}`));
        return;
      }
      resolve('Audio muted successfully.');
    });
  });
});
//////////////////////////////Task Manager
ipcMain.handle('open-taskmanager', () => {
  return new Promise((resolve, reject) => {
    let openTaskManagerCommand;

    switch (process.platform) {
      case 'win32':
        openTaskManagerCommand = 'taskmgr';
        break;
      case 'darwin':
        openTaskManagerCommand = 'open /Applications/Utilities/Activity\ Monitor.app';
        break;
      case 'linux':
        openTaskManagerCommand = 'gnome-system-monitor';
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Opening Task Manager is not supported on this platform.'));
        return;
      default:
        reject(new Error('Opening Task Manager is not supported on this platform.'));
        return;
    }

    exec(openTaskManagerCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error opening Task Manager: ${error.message}`));
        return;
      }
      resolve('Task Manager opened successfully.');
    });
  });
});
//////////////////////////////Open Browser
ipcMain.handle('open-browser', () => {
  return new Promise((resolve, reject) => {
    let openBrowserCommand;
    const url = 'https://duckduckgo.com'; // Change this URL to the desired website

    switch (process.platform) {
      case 'win32':
        openBrowserCommand = `start ${url}`;
        break;
      case 'darwin':
        openBrowserCommand = `open ${url}`;
        break;
      case 'linux':
        openBrowserCommand = `xdg-open ${url}`;
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Opening browser is not supported on this platform.'));
        return;
      default:
        reject(new Error('Opening browser is not supported on this platform.'));
        return;
    }

    exec(openBrowserCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error opening browser: ${error.message}`));
        return;
      }
      resolve('Browser opened successfully.');
    });
  });
});
//////////////////////////////Open Notepad
ipcMain.handle('open-notepad', () => {
  return new Promise((resolve, reject) => {
    let openNotepadCommand;

    switch (process.platform) {
      case 'win32':
        openNotepadCommand = 'start notepad';
        break;
      case 'darwin':
        openNotepadCommand = 'open -a "TextEdit"';
        break;
      case 'linux':
        openNotepadCommand = 'xdg-open /path/to/notepad';
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Opening Notepad is not supported on this platform.'));
        return;
      default:
        reject(new Error('Opening Notepad is not supported on this platform.'));
        return;
    }

    exec(openNotepadCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error opening Notepad: ${error.message}`));
        return;
      }
      resolve('Notepad opened successfully.');
    });
  });
});
///////////////////////////////Switch to light theme
ipcMain.handle('switch-to-light-theme', () => {
  return new Promise((resolve, reject) => {
    let switchThemeCommand;

    switch (process.platform) {
      case 'win32':
        switchThemeCommand = 'powershell -Command "Set-ItemProperty -Path HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize -Name AppsUseLightTheme -Value 1"';
        break;
      case 'darwin':
        switchThemeCommand = 'osascript -e \'tell application "System Events" to tell appearance preferences to set dark mode to false\'';
        break;
      case 'linux':
        // This example assumes GNOME. Commands will vary based on the desktop environment.
        switchThemeCommand = 'gsettings set org.gnome.desktop.interface gtk-theme "Adwaita"';
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Switching to light theme is not supported on this platform.'));
        return;
      default:
        reject(new Error('Switching to light theme is not supported on this platform.'));
        return;
    }

    exec(switchThemeCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error switching to light theme: ${error.message}`));
        return;
      }
      resolve('Switched to light theme successfully.');
    });
  });
});
///////////////////////////////Switch to dark theme
ipcMain.handle('switch-to-dark-theme', () => {
  return new Promise((resolve, reject) => {
    let switchThemeCommand;

    switch (process.platform) {
      case 'win32':
        switchThemeCommand = 'powershell -Command "Set-ItemProperty -Path HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize -Name AppsUseLightTheme -Value 0"';
        break;
      case 'darwin':
        switchThemeCommand = 'osascript -e \'tell application "System Events" to tell appearance preferences to set dark mode to true\'';
        break;
      case 'linux':
        // This example assumes GNOME. Commands will vary based on the desktop environment.
        switchThemeCommand = 'gsettings set org.gnome.desktop.interface gtk-theme "Adwaita-dark"';
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Switching to dark theme is not supported on this platform.'));
        return;
      default:
        reject(new Error('Switching to dark theme is not supported on this platform.'));
        return;
    }

    exec(switchThemeCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error switching to dark theme: ${error.message}`));
        return;
      }
      resolve('Switched to dark theme successfully.');
    });
  });
});
///////////////////////////////Report Bug
ipcMain.handle('report-bug', () => {
  return new Promise((resolve, reject) => {
    let openBugReportCommand;

    switch (process.platform) {
      case 'win32':
        openBugReportCommand = 'start https://github.com/withinJoel/Elsa/issues';
        break;
      case 'darwin':
        openBugReportCommand = 'open https://github.com/withinJoel/Elsa/issues';
        break;
      case 'linux':
        openBugReportCommand = 'xdg-open https://github.com/withinJoel/Elsa/issues';
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Opening bug report site is not supported on this platform.'));
        return;
      default:
        reject(new Error('Opening bug report site is not supported on this platform.'));
        return;
    }

    exec(openBugReportCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error opening bug report site: ${error.message}`));
        return;
      }
      resolve('Bug report site opened successfully.');
    });
  });
});
///////////////////////////////System Screenshot
ipcMain.handle('take-screenshot', () => {
  return new Promise((resolve, reject) => {
    // Start a countdown from 1 seconds
    let count = 1;
    const countdownInterval = setInterval(() => {
      if (count > 0) {
        console.log(count);
        count--;
      } else {
        clearInterval(countdownInterval);

        // Take screenshot after countdown
        let screenshotCommand;

        switch (process.platform) {
          case 'win32':
            screenshotCommand = 'start /wait ms-screenclip:';
            break;
          case 'darwin':
            screenshotCommand = 'screencapture -T 5 -C screenshot.png'; // Delayed capture after 5 seconds
            break;
          case 'linux':
            screenshotCommand = 'gnome-screenshot -d 5'; // Delayed capture after 5 seconds
            break;
          case 'openbsd':
          case 'freebsd':
            reject(new Error('Taking screenshots is not supported on this platform.'));
            return;
          default:
            reject(new Error('Taking screenshots is not supported on this platform.'));
            return;
        }

        exec(screenshotCommand, (error, stdout, stderr) => {
          if (error) {
            reject(new Error(`Error taking screenshot: ${error.message}`));
            return;
          }
          resolve('Screenshot captured successfully.');
        });
      }
    }, 1000); // Countdown interval in milliseconds
  });
});
///////////////////////////////System Unmute
ipcMain.handle('unmute-audio', () => {
  return new Promise((resolve, reject) => {
    let unmuteAudioCommand;

    switch (process.platform) {
      case 'win32':
        unmuteAudioCommand = 'powershell -Command "(New-Object -ComObject WScript.Shell).SendKeys([char]173)"'; // This sends the mute key to the system.
        break;
      case 'darwin':
        unmuteAudioCommand = 'osascript -e "set volume output muted false"';
        break;
      case 'linux':
        unmuteAudioCommand = 'amixer set Master unmute'; // This command assumes 'amixer' is installed.
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Unmuting audio is not supported on this platform.'));
        return;
      default:
        reject(new Error('Unmuting audio is not supported on this platform.'));
        return;
    }

    exec(unmuteAudioCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error unmuting audio: ${error.message}`));
        return;
      }
      resolve('Audio unmuted successfully.');
    });
  });
});
///////////////////////////////Screen keyboard
ipcMain.handle('open-screen-keyboard', () => {
  return new Promise((resolve, reject) => {
    let openKeyboardCommand;

    switch (process.platform) {
      case 'win32':
        openKeyboardCommand = 'powershell -Command "Start-Process -FilePath \'osk.exe\' -Verb RunAs"';
        break;
      case 'darwin':
        openKeyboardCommand = 'open -a KeyboardViewer';
        break;
      case 'linux':
        openKeyboardCommand = 'onboard'; // Assuming 'onboard' is installed.
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Bringing up the on-screen keyboard is not supported on this platform.'));
        return;
      default:
        reject(new Error('Bringing up the on-screen keyboard is not supported on this platform.'));
        return;
    }

    exec(openKeyboardCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error opening on-screen keyboard: ${error.message}`));
        return;
      }
      resolve(`On-screen keyboard opened successfully. Output: ${stdout}`);
    });
  });
});
///////////////////////////////Check System Update
ipcMain.handle('check-system-update', () => {
  return new Promise((resolve, reject) => {
    let checkUpdateCommand;
    switch (process.platform) {
      case 'win32':
        checkUpdateCommand = 'powershell -Command "Start-Process -FilePath \'control.exe\' -ArgumentList \'/name Microsoft.WindowsUpdate\' -Verb RunAs"';
        break;
      case 'darwin':
        checkUpdateCommand = 'softwareupdate -l';
        break;
      case 'linux':
        // This is a generic command and might vary depending on the Linux distribution.
        checkUpdateCommand = 'sudo apt update && sudo apt list --upgradable'; // For Debian-based systems.
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Checking for updates is not supported on this platform.'));
        return;
      default:
        reject(new Error('Checking for updates is not supported on this platform.'));
        return;
    }

    exec(checkUpdateCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing command: ${error.message}`));
        return;
      }
      resolve(`System update check completed. Output: ${stdout}`);
    });
  });
});

///////////////////////////////Open Settings
ipcMain.handle('open-settings', () => {
  return new Promise((resolve, reject) => {
    let openSettingsCommand;
    switch (process.platform) {
      case 'win32':
        openSettingsCommand = 'start ms-settings:';
        break;
      case 'darwin':
        openSettingsCommand = 'open /System/Library/PreferencePanes';
        break;
      case 'linux':
        // This is a generic command and might vary depending on the Linux distribution and desktop environment.
        openSettingsCommand = 'gnome-control-center'; // Change this to the appropriate command for your Linux environment.
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Opening settings is not supported on this platform.'));
        return;
      default:
        reject(new Error('Opening settings is not supported on this platform.'));
        return;
    }

    exec(openSettingsCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing command: ${error.message}`));
        return;
      }
      resolve('Settings opened.');
    });
  });
});

///////////////////////////////Open Terminal
ipcMain.handle('open-cmd', () => {
  return new Promise((resolve, reject) => {
    let openCmdCommand;
    switch (process.platform) {
      case 'win32':
        openCmdCommand = 'start cmd';
        break;
      case 'darwin':
        openCmdCommand = 'open -a Terminal';
        break;
      case 'linux':
        // This is a generic command and might vary depending on the Linux distribution and desktop environment.
        openCmdCommand = 'x-terminal-emulator';
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Opening CMD is not supported on this platform.'));
        return;
      default:
        reject(new Error('Opening CMD is not supported on this platform.'));
        return;
    }

    exec(openCmdCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing command: ${error.message}`));
        return;
      }
      resolve('Command prompt opened.');
    });
  });
});

///////////////////////////////Open ENV Variables
ipcMain.handle('open-env-variables', () => {
  return new Promise((resolve, reject) => {
    let openEnvCommand;
    switch (process.platform) {
      case 'win32':
        openEnvCommand = 'rundll32.exe sysdm.cpl,EditEnvironmentVariables';
        break;
      case 'darwin':
        openEnvCommand = 'open /System/Library/PreferencePanes/JavaPreferences.prefPane';
        break;
      case 'linux':
        // This is a generic command and might vary depending on the Linux distribution and desktop environment.
        openEnvCommand = 'env'; // Change this to the appropriate command for your Linux environment.
        break;
      case 'openbsd':
      case 'freebsd':
        reject(new Error('Opening environment variables is not supported on this platform.'));
        return;
      default:
        reject(new Error('Opening environment variables is not supported on this platform.'));
        return;
    }

    exec(openEnvCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error executing command: ${error.message}`));
        return;
      }
      resolve('Environment variables settings opened.');
    });
  });
});

///////////////////////////////CPU Info
ipcMain.handle('get-cpu-info', () => {
  return os.cpus();
});

///////////////////////////////Disk Info
ipcMain.handle('get-disk-info', () => {
  return new Promise((resolve, reject) => {
    let diskCommand;
    switch (process.platform) {
      case 'win32':
        diskCommand = 'wmic logicaldisk get size,freespace,caption';
        break;
      case 'darwin':
      case 'linux':
      case 'openbsd':
      case 'freebsd':
        diskCommand = 'df -h /';
        break;
      default:
        reject(new Error('Getting disk info is not supported on this platform.'));
        return;
    }

    exec(diskCommand, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Error getting disk info: ${error.message}`));
        return;
      }
      resolve(stdout);
    });
  });
});
