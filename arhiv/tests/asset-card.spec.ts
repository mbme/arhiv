import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';
import type { APIRequest, APIResponse } from '../src/ui/dto';
import { asset, assetFile, interceptRPCs, mockArhiv, note, origin } from './arhiv-fixture';

// Serve the file over HTTP so Chromium's download request can reach it outside page routing.
const assetTest = test.extend<{ assetOrigin: string }>({
  assetOrigin: async ({ page }, runTest) => {
    const server = createServer((request, response) => {
      if (request.url !== `/assets/${asset.id}`) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(assetFile);
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const assetOrigin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      await mockArhiv(page, assetOrigin);
      await runTest(assetOrigin);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }
  },
});

assetTest('an asset can be previewed, renamed, and downloaded', async ({ page, assetOrigin }) => {
  const filename = 'renamed.svg';
  let saved = false;
  await interceptRPCs(
    page,
    {
      GetDocument: (route) => {
        const request = route.request().postDataJSON() as APIRequest;
        if (!saved || request.typeName !== 'GetDocument' || request.id !== asset.id) {
          return route.fallback();
        }
        return route.fulfill({
          json: {
            ...asset,
            typeName: 'GetDocument',
            title: filename,
            data: { ...asset.data, filename },
            updatedAt: '2026-01-02T00:00:00Z',
          } satisfies APIResponse,
        });
      },
      SaveDocument: (route) => {
        expect(route.request().postDataJSON()).toMatchObject({
          id: asset.id,
          lockKey: 'test-lock',
          data: { filename },
        });
        saved = true;
        return route.fulfill({ json: { typeName: 'SaveDocument' } satisfies APIResponse });
      },
    },
    assetOrigin,
  );

  await page.goto(`${assetOrigin}/?id=${asset.id}`);
  const card = page.getByRole('group', { name: asset.title, exact: true });
  await expect(card.locator('img')).toHaveJSProperty('naturalWidth', 16);
  const preview = card.getByRole('button', { name: 'Open full-size image' });
  await preview.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: asset.title })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(preview).toBeFocused();
  await card.getByRole('button', { name: 'More actions' }).click();
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: 'Erase asset' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Clone asset' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  const locked = page.waitForResponse(
    (response) =>
      response.url() === `${assetOrigin}/api` &&
      (response.request().postDataJSON() as APIRequest).typeName === 'LockDocument',
  );
  await card.getByRole('textbox', { name: /^filename/ }).fill(filename);
  expect((await locked).ok()).toBe(true);

  const unlocked = page.waitForResponse(
    (response) =>
      response.url() === `${assetOrigin}/api` &&
      (response.request().postDataJSON() as APIRequest).typeName === 'UnlockDocument',
  );
  await card.getByRole('button', { name: 'Save', exact: true }).click();
  expect((await unlocked).ok()).toBe(true);

  const downloadReady = page.waitForEvent('download');
  await page
    .getByRole('group', { name: filename, exact: true })
    .getByRole('link', { name: 'Download file' })
    .click();
  const download = await downloadReady;
  expect(download.suggestedFilename()).toBe(filename);
  expect(await readFile(await download.path(), 'utf8')).toBe(assetFile);
});

test('confirming asset creation refreshes the open catalog', async ({ page }) => {
  const filePath = '/home/test/scan.svg';
  let created = false;
  let confirmed = false;
  await mockArhiv(page);
  await interceptRPCs(page, {
    ListDocuments: (route) =>
      route.fulfill({
        json: {
          typeName: 'ListDocuments',
          documents: created ? [asset] : [],
          total: created ? 1 : 0,
          hasMore: false,
        } satisfies APIResponse,
      }),
    CreateAsset: (route) => {
      expect(confirmed).toBe(true);
      expect(route.request().postDataJSON()).toMatchObject({
        filePath,
      });
      created = true;
      return route.fulfill({
        json: { typeName: 'CreateAsset', id: asset.id } satisfies APIResponse,
      });
    },
    ListDir: (route) =>
      route.fulfill({
        json: {
          typeName: 'ListDir',
          dir: '/home/test',
          entries: [
            { typeName: 'File', name: 'scan.svg', path: filePath, isReadable: true, size: 5 },
          ],
        } satisfies APIResponse,
      }),
  });
  await page.goto(origin);
  await page.getByRole('button', { name: 'Browse Arhiv' }).click();
  await page.getByRole('menuitem', { name: 'Open catalog' }).click();
  const catalog = page.getByRole('group', { name: 'Catalog', exact: true });
  await expect(catalog.getByText('No results', { exact: false })).toBeVisible();
  await page.keyboard.press('Control+n');
  await page.getByRole('button', { name: 'Create asset' }).click();
  const picker = page.getByRole('dialog', { name: 'Create asset' });

  await picker.getByText('scan.svg').click();
  const confirm = page
    .getByRole('dialog', { name: 'Create asset' })
    .getByRole('button', { name: 'Create asset' });
  await expect(confirm).toBeEnabled();
  expect(created).toBe(false);
  confirmed = true;
  await confirm.click();
  await expect(catalog.getByText(asset.title, { exact: true })).toBeVisible();
});

test('a failed catalog thumbnail shows the document icon without loading the original', async ({
  page,
}) => {
  await mockArhiv(page);
  await interceptRPCs(page, {
    ListDocuments: (route) =>
      route.fulfill({
        json: {
          typeName: 'ListDocuments',
          documents: [{ ...asset, cover: asset.id }],
          total: 1,
          hasMore: false,
        } satisfies APIResponse,
      }),
  });
  let originalRequests = 0;
  await page.route(`${origin}/assets/${asset.id}`, (route) => {
    originalRequests++;
    return route.fallback();
  });
  await page.route(`${origin}/assets/images/${asset.id}?*`, (route) =>
    route.fulfill({ status: 500 }),
  );
  await page.goto(origin);
  await page.getByRole('button', { name: 'Browse Arhiv' }).click();
  await page.getByRole('menuitem', { name: 'Open catalog' }).click();
  const catalog = page.getByRole('group', { name: 'Catalog', exact: true });
  await expect(catalog.getByText(asset.title, { exact: true })).toBeVisible();
  await expect(catalog.locator('.w-\\[64px\\] svg')).toBeVisible();
  await expect(catalog.getByRole('img', { name: 'cover' })).toHaveCount(0);
  expect(originalRequests).toBe(0);
});

for (const originalAvailable of [true, false]) {
  test(`a failed asset thumbnail ${originalAvailable ? 'shows the original' : 'leaves the file downloadable'}`, async ({
    page,
  }) => {
    await mockArhiv(page);
    await interceptRPCs(page, {
      GetDocument: (route) =>
        route.fulfill({
          json: {
            ...asset,
            typeName: 'GetDocument',
            data: { ...asset.data, size: 1_000_000 },
          } satisfies APIResponse,
        }),
    });
    await page.route(`${origin}/assets/images/${asset.id}?*`, (route) =>
      route.fulfill({ status: 500 }),
    );
    if (!originalAvailable) {
      await page.route(`${origin}/assets/${asset.id}`, (route) => route.fulfill({ status: 404 }));
    }
    await page.goto(`${origin}/?id=${asset.id}`);
    const card = page.getByRole('group', { name: asset.title, exact: true });
    if (originalAvailable) {
      await expect(card.locator('img')).toHaveJSProperty('naturalWidth', 16);
    } else {
      await expect(card.getByText('Preview unavailable', { exact: true })).toBeVisible();
      await expect(card.getByRole('button', { name: 'Open full-size image' })).toHaveCount(0);
      await expect(card.getByRole('link', { name: 'Download file' })).toHaveAttribute(
        'href',
        `/assets/${asset.id}`,
      );
    }
  });
}

for (const location of ['card', 'viewer'] as const) {
  test(`copies the full-resolution image from the ${location}`, async ({ page, context }) => {
    await mockArhiv(page);
    await interceptRPCs(page, {
      GetDocument: (route) =>
        route.fulfill({
          json: {
            ...asset,
            typeName: 'GetDocument',
            data: { ...asset.data, size: 1_000_000 },
          } satisfies APIResponse,
        }),
    });
    await page.route(`${origin}/assets/images/${asset.id}?*`, (route) =>
      route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>',
      }),
    );
    await page.goto(`${origin}/?id=${asset.id}`);
    const card = page.getByRole('group', { name: asset.title, exact: true });
    await expect(card.locator('img')).toHaveJSProperty('naturalWidth', 4);

    const surface = location === 'card' ? card : page.getByRole('dialog', { name: asset.title });
    if (location === 'viewer') {
      await card.getByRole('button', { name: 'Open full-size image' }).click();
    }
    const copy = surface.getByRole('button', { name: 'Copy image', exact: true });
    await expect(copy).toBeVisible();
    await copy.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Image copied', { exact: true })).toBeVisible();
    await expect(surface.getByText('Image copied', { exact: true })).toHaveCount(0);
    await context.grantPermissions(['clipboard-read'], { origin });
    const dimensions = await page.evaluate(async () => {
      const items = await navigator.clipboard.read();
      const item = items.find((item) => item.types.includes('image/png'));
      if (!item) {
        return null;
      }
      const image = await createImageBitmap(await item.getType('image/png'));
      try {
        return [image.width, image.height];
      } finally {
        image.close();
      }
    });
    expect(dimensions).toEqual([16, 16]);
  });
}

for (const { filename, mime, payload, width } of [
  {
    filename: 'pasted-image.png',
    mime: 'image/png',
    payload:
      ';base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=',
    width: 1,
  },
  {
    filename: 'pasted-image.svg',
    mime: 'image/svg+xml',
    payload: `,${encodeURIComponent(assetFile)}`,
    width: 16,
  },
]) {
  test(`pasting a ${mime} data URL previews it in the upload dialog`, async ({ page, context }) => {
    await mockArhiv(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    await page.goto(origin);
    await expect(page.getByText('Search or create a document to get started.')).toBeVisible();

    await page.evaluate((text) => navigator.clipboard.writeText(text), `data:${mime}${payload}`);
    await page.keyboard.press('Control+v');

    const dialog = page.getByRole('dialog', { name: 'Upload an image' });
    await expect(dialog.getByText(`${filename} [${mime}]`, { exact: false })).toBeVisible();
    await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth', width);
  });
}

test('image paste respects editable fields and otherwise offers standalone upload', async ({
  page,
  context,
}) => {
  let uploads = 0;
  await mockArhiv(page);
  await page.route(`${origin}/assets`, (route) => {
    uploads++;
    return route.fulfill({ json: { ids: [asset.id] } });
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await page.goto(`${origin}/?id=${note.id}`);
  const card = page.getByRole('group', { name: note.title, exact: true });
  const title = card.getByRole('textbox', { name: /^title/ });
  const editor = card.locator('.cm-content');
  const dialog = page.getByRole('dialog', { name: 'Upload an image' });
  const dataUrl = `data:image/svg+xml,${encodeURIComponent(assetFile)}`;
  await page.evaluate((text) => navigator.clipboard.writeText(text), dataUrl);

  await title.selectText();
  await page.keyboard.press('Control+v');
  await expect(title).toHaveValue(dataUrl);
  await expect(dialog).toHaveCount(0);

  await page.evaluate(() => {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    const readonlyInput = document.createElement('input');
    readonlyInput.readOnly = true;
    document.body.append(checkbox, readonlyInput);
  });

  for (const selector of ['body > input[type="checkbox"]', 'body > input[readonly]']) {
    const input = page.locator(selector);
    await input.focus();
    await expect(input).toBeFocused();
    await page.keyboard.press('Control+v');
    await expect(dialog.getByRole('button', { name: 'Create asset' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Close dialog' }).click();
    await expect(dialog).toHaveCount(0);
  }

  await editor.fill('before replace after');
  await editor.press('Home');
  await editor.press('Control+ArrowRight');
  await editor.press('ArrowRight');
  await editor.press('Control+Shift+ArrowRight');
  await page.keyboard.press('Control+v');
  await expect(dialog).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(editor).toHaveText('before replace after');
  expect(uploads).toBe(0);

  await expect(editor).toBeFocused();
  await page.keyboard.press('Control+v');
  await dialog.getByRole('button', { name: 'Attach and insert' }).click();
  await expect(editor).toHaveText(`before ![replace](ref:${asset.id}) after`);
  await expect(editor).toBeFocused();
  const assetCard = page.getByRole('group', { name: asset.title, exact: true });
  await expect(assetCard).toHaveCount(0);
  expect(uploads).toBe(1);
  await editor.press('Control+z');
  await expect(editor).toHaveText('before replace after');

  await card.getByRole('cell', { name: 'note', exact: true }).click();
  await page.keyboard.press('Control+v');
  await dialog.getByRole('button', { name: 'Create asset' }).click();
  await expect(assetCard).toBeVisible();
  await expect(editor).toHaveText('before replace after');
  expect(uploads).toBe(2);
});

test('reports an unavailable image in a toast', async ({ page }) => {
  await mockArhiv(page);
  await page.route(`${origin}/assets/${asset.id}`, (route) => route.fulfill({ status: 404 }));
  await page.goto(`${origin}/?id=${asset.id}`);
  const card = page.getByRole('group', { name: asset.title, exact: true });
  const copy = card.getByRole('button', { name: 'Copy image', exact: true });
  await copy.click();
  const message = 'Could not copy image. Try downloading the file instead.';
  await expect(page.getByText(message, { exact: true })).toBeVisible();
  await expect(card.getByText(message, { exact: true })).toHaveCount(0);
  await expect(copy).toBeEnabled();
});
