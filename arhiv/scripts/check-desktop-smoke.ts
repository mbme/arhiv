import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron, expect } from '@playwright/test';
import { mockArhiv, note, origin } from '../tests/arhiv-fixture';

type ShortcutWindow = {
  webContents: {
    focus(): void;
    sendInputEvent(event: {
      type: 'keyDown' | 'keyUp';
      keyCode: string;
      modifiers: ['control'];
    }): void;
  };
};

const requireDesktop = createRequire(new URL('../../arhiv-desktop/package.json', import.meta.url));
const executablePath: unknown = requireDesktop('electron');
if (typeof executablePath !== 'string') {
  throw new Error('Could not resolve the desktop workspace Electron executable');
}

// Use the desktop window's menu setup without starting the real launcher or server.
const tempDir = await mkdtemp(join(tmpdir(), 'arhiv-desktop-smoke-'));
try {
  const entry = join(tempDir, 'main.cjs');
  await writeFile(
    entry,
    `const { app, BrowserWindow } = require('electron');
app.whenReady().then(() => {
  globalThis.smokeWindow = new BrowserWindow({ autoHideMenuBar: true, width: 800, height: 600 });
  return globalThis.smokeWindow.loadURL('about:blank');
});`,
  );

  const desktop = await _electron.launch({
    executablePath,
    args: [`--user-data-dir=${join(tempDir, 'profile')}`, entry],
    timeout: 10_000,
  });
  try {
    const page = await desktop.firstWindow({ timeout: 10_000 });
    await mockArhiv(page);
    await page.goto(`${origin}/?id=${note.id}`, { timeout: 10_000 });
    await expect(page.getByRole('group', { name: note.title })).toBeVisible();

    const window = await desktop.browserWindow(page);
    await window.evaluate(({ webContents }: ShortcutWindow) => {
      webContents.focus();
      webContents.sendInputEvent({ type: 'keyDown', keyCode: 'O', modifiers: ['control'] });
      webContents.sendInputEvent({ type: 'keyUp', keyCode: 'O', modifiers: ['control'] });
    });

    const dialog = page.getByRole('dialog', { name: 'Open cards' });
    await expect(dialog.getByRole('searchbox')).toBeFocused();
    console.log('Desktop smoke passed: Ctrl+O opens Open cards and focuses the filter.');
  } finally {
    await desktop.close();
  }
} finally {
  await rm(tempDir, { recursive: true, force: true });
}
