import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  NOTE_DOCUMENT_TYPE,
  type APIRequest,
  type APIResponse,
  type ArhivUIConfig,
  type DocumentDTO,
  type DocumentId,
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
  ListDocuments: { typeName: 'ListDocuments', documents: [note], hasMore: false, total: 1 },
  GetDocument: { typeName: 'GetDocument', ...note },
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
        const response = responses[request.typeName];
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
