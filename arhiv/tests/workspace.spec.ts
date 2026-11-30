import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  NOTE_DOCUMENT_TYPE,
  type APIRequest,
  type APIResponse,
  type ArhivUIConfig,
  type DocumentDTO,
  type DocumentId,
  type DocumentLockKey,
} from '../src/ui/dto';

const origin = 'http://arhiv.localhost';
const note: DocumentDTO = {
  id: '10000000-0000-0000-0000-000000000001' as DocumentId,
  documentType: NOTE_DOCUMENT_TYPE,
  title: 'Fixture note',
  updatedAt: '2026-01-01T00:00:00Z',
  data: { title: 'Fixture note' },
  backrefs: [],
  collections: [],
  refs: [],
  snapshotsCount: 1,
  hasConflict: false,
  isStaged: false,
};
const secondNote: DocumentDTO = {
  ...note,
  id: '10000000-0000-0000-0000-000000000002' as DocumentId,
  title: 'Second note',
  data: { title: 'Second note' },
};
const config: ArhivUIConfig = {
  basePath: '',
  storageDir: '',
  schema: {
    modules: [
      {
        document_type: NOTE_DOCUMENT_TYPE,
        fields: [{ name: 'title', field_type: { String: {} }, mandatory: true, readonly: false }],
      },
    ],
  },
  useLocalStorage: true,
  minPasswordLength: 8,
  arhivMissing: false,
  arhivKeyMissing: false,
  arhivLocked: false,
  devMode: false,
  arhivVersion: 'test',
  documentIdLength: note.id.length,
};

const responses: Partial<Record<APIRequest['typeName'], APIResponse>> = {
  CountConflicts: { typeName: 'CountConflicts', conflictsCount: 0 },
  ListDocuments: {
    typeName: 'ListDocuments',
    documents: [note, secondNote],
    hasMore: false,
    total: 2,
  },
  LockDocument: { typeName: 'LockDocument', lockKey: 'test-lock' as DocumentLockKey },
  UnlockDocument: { typeName: 'UnlockDocument' },
};

test.beforeEach(async ({ page }) => {
  // Load the built frontend without a running server or access to any local Arhiv data.
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      return route.abort();
    }

    switch (url.pathname) {
      case '/':
        return route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html>
            <link rel="stylesheet" href="/index.css">
            <main></main>
            <script>window.CONFIG = ${JSON.stringify(config)}</script>
            <script src="/index.js"></script>`,
        });
      case '/index.css':
      case '/index.js':
        return route.fulfill({
          path: fileURLToPath(new URL(`../public${url.pathname}`, import.meta.url)),
        });
      case '/api': {
        const request = route.request().postDataJSON() as APIRequest;
        const document =
          request.typeName === 'GetDocument'
            ? [note, secondNote].find(({ id }) => id === request.id)
            : undefined;
        const response = document
          ? { typeName: 'GetDocument', ...document }
          : responses[request.typeName];
        return response
          ? route.fulfill({ json: response })
          : route.fulfill({ status: 400, body: `Unexpected RPC: ${request.typeName}` });
      }
      default:
        return route.fulfill({ status: 404 });
    }
  });
});

test('keyboard search restores focus on Escape and opens a selected record', async ({ page }) => {
  await page.goto(origin);
  const searchButton = page.getByRole('button', { name: 'Search', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Search', exact: true });
  const searchField = dialog.getByRole('searchbox');

  await searchButton.focus();
  await page.keyboard.press('Control+k');
  await expect(searchField).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(searchButton).toBeFocused();

  await page.keyboard.press('Control+k');
  await dialog.getByText(note.title, { exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('textbox', { name: /^title/ })).toHaveValue(note.title);
});

test('dismissing erase confirmation returns focus to the document menu button', async ({
  page,
}) => {
  await page.goto(`${origin}/?id=${note.id}`);
  const menuButton = page.locator('.card-container').getByRole('button', { name: 'More actions' });
  const menu = page.getByRole('menu');
  const eraseAction = menu.getByRole('menuitem', { name: 'Erase note', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Erase note', exact: true });

  await menuButton.focus();
  await page.keyboard.press('ArrowDown');
  await expect(menu).toBeVisible();
  await page.keyboard.press('e');
  await expect(eraseAction).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await expect(menu).toBeHidden();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(menuButton).toBeFocused();
});

test('open cards and keyboard navigation preserve an unsaved edit', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto(`${origin}/?id=${note.id}`);
  const draft = 'Unsaved title';
  const first = page.getByRole('group', { name: note.title, exact: true });
  const second = page.getByRole('group', { name: secondNote.title, exact: true });
  const title = first.getByRole('textbox', { name: /^title/ });

  await title.fill(draft);
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog', { name: 'Search' }).getByText(secondNote.title).click();
  await expect(second).toBeVisible();

  await page.getByRole('button', { name: 'Open cards' }).click();
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem')).toHaveText([note.title, secondNote.title]);
  await menu.getByRole('menuitem', { name: note.title }).click();
  await expect(first).toBeFocused();
  await expect(first).toBeInViewport({ ratio: 0.9 });
  await page.keyboard.press('h');
  await expect(first).toBeFocused();
  await page.keyboard.press('l');
  await expect(second).toBeFocused();
  await expect(second).toBeInViewport({ ratio: 0.9 });
  await page.keyboard.press('l');
  await expect(second).toBeFocused();
  await page.keyboard.press('h');
  await expect(first).toBeFocused();
  await expect(title).toHaveValue(draft);

  await title.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('l');
  await expect(title).toBeFocused();
  await expect(title).toHaveValue(`${draft}l`);

  await page.getByRole('button', { name: 'Open cards' }).click();
  await page.keyboard.press('l');
  await expect(menu).toBeVisible();
  await expect(second).not.toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();

  await page.keyboard.press('Control+n');
  const newDocument = page.getByRole('dialog', { name: 'Create new document' });
  await expect(newDocument.getByRole('searchbox')).toBeFocused();
  await page.keyboard.press('l');
  await expect(newDocument.getByRole('searchbox')).toBeFocused();
  await expect(newDocument.getByRole('searchbox')).toHaveValue('l');
  await page.keyboard.press('Escape');

  await page.getByRole('navigation').getByRole('button', { name: 'More actions' }).click();
  await menu.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click();
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(help.getByText('Next open card')).toBeVisible();
});

test('card shortcuts work immediately after restoring the workspace', async ({ page }) => {
  await page.goto(origin);
  const search = page.getByRole('dialog', { name: 'Search' });
  const first = page.getByRole('group', { name: note.title, exact: true });
  const second = page.getByRole('group', { name: secondNote.title, exact: true });

  for (const title of [note.title, secondNote.title]) {
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await search.getByText(title, { exact: true }).click();
    await expect(search).toBeHidden();
  }
  await expect(second).toBeVisible();

  await page.reload();
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect(page.locator('body')).toBeFocused();
  await page.keyboard.press('l');
  await expect(first).toBeFocused();
});
