import { BrowserWindow } from 'electron';
import { marked } from 'marked';
import { randomUUID } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, '..');
const documentationDirectory = path.join(projectRoot, 'Documentation');
const markdownPath = path.join(documentationDirectory, 'Help.md');
const templatePath = path.join(documentationDirectory, 'HelpTemplate.html');
const outputPath = path.join(documentationDirectory, 'Help.pdf');
const packagePath = path.join(projectRoot, 'package.json');

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function prepareMarkdown(markdown) {
  const titleMatch = markdown.match(/^#\s+(.+)\s*$/m);
  const title = titleMatch?.[1]?.trim() || 'Elsa';
  let body = titleMatch ? markdown.replace(titleMatch[0], '') : markdown;

  const creditMatch = body.match(/^\*\s*(Made with .+? by Joel Jolly\.)\s*$/m);
  if (creditMatch) body = body.replace(creditMatch[0], '');

  return { title, body };
}

export async function generateHelpPdf() {
  let helpWindow;
  const renderPath = path.join(documentationDirectory, `.help-pdf-render-${randomUUID()}.html`);
  try {
    const [markdown, template, packageJson] = await Promise.all([
      readFile(markdownPath, 'utf8'),
      readFile(templatePath, 'utf8'),
      readFile(packagePath, 'utf8').then(JSON.parse),
    ]);
    const { title, body } = prepareMarkdown(markdown);
    const contentHtml = await marked.parse(body, { gfm: true });
    const baseUrl = pathToFileURL(`${documentationDirectory}${path.sep}`).href;
    const html = template
      .replaceAll('{{BASE_URL}}', escapeHtml(baseUrl))
      .replaceAll('{{TITLE}}', escapeHtml(title))
      .replaceAll('{{VERSION}}', escapeHtml(packageJson.version))
      .replace('{{CONTENT}}', contentHtml);

    await writeFile(renderPath, html, 'utf8');
    helpWindow = new BrowserWindow({
      show: false,
      backgroundColor: '#fff8fb',
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webSecurity: true,
      },
    });
    await helpWindow.loadFile(renderPath);
    await helpWindow.webContents.executeJavaScript('document.fonts.ready.then(() => true)');

    const pdf = await helpWindow.webContents.printToPDF({
      pageSize: 'A4',
      preferCSSPageSize: true,
      printBackground: true,
      generateDocumentOutline: true,
    });
    await writeFile(outputPath, pdf);
    console.log(`Generated ${path.relative(projectRoot, outputPath)} from ${path.relative(projectRoot, markdownPath)}.`);
  } finally {
    if (helpWindow && !helpWindow.isDestroyed()) helpWindow.destroy();
    await rm(renderPath, { force: true });
  }
}
