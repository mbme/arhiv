import { expect, test } from '@playwright/test';
import type { APIRequest, APIResponse } from '../src/ui/dto';
import { interceptRPCs, mockArhiv, note, origin, secondNote } from './arhiv-fixture';

test('a catalog restores its scroll position after results load on reload', async ({ page }) => {
  const cardId = 'reading-catalog';
  const scrollKey = `workspace-card-${cardId}-scroll`;
  const savedTop = 400;
  const documents = Array.from({ length: 24 }, (_, index) => ({
    ...note,
    id: `${note.id.slice(0, -4)}${String(index).padStart(4, '0')}`,
    title: `Reading note ${index + 1}`,
  }));
  let holdResults = false;
  let releaseResults!: () => void;
  const resultsGate = new Promise<void>((resolve) => {
    releaseResults = resolve;
  });

  await page.addInitScript((id) => {
    if (!localStorage.getItem('named-workspaces')) {
      localStorage.setItem(
        'named-workspaces',
        JSON.stringify({
          activeId: 'general',
          workspaces: [
            {
              id: 'general',
              name: 'General',
              cards: [{ id, variant: 'catalog', openTime: 1 }],
            },
          ],
        }),
      );
    }
  }, cardId);
  await mockArhiv(page);
  await interceptRPCs(page, {
    ListDocuments: async (route) => {
      if (holdResults) {
        await resultsGate;
      }
      await route.fulfill({
        json: { typeName: 'ListDocuments', documents, total: documents.length, hasMore: false },
      });
    },
  });

  await page.goto(origin);
  const catalog = page.getByRole('group', { name: 'Catalog', exact: true });
  const scroller = catalog.locator('.card-content');
  const lastRow = catalog.getByText('Reading note 24', { exact: true });
  await expect(lastRow).toBeAttached();
  await scroller.evaluate((element, top) => {
    element.scrollTop = top;
  }, savedTop);
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), scrollKey))
    .toBe(JSON.stringify([savedTop, 0]));

  holdResults = true;
  try {
    await page.reload();
    await expect(catalog).toBeVisible();
    await expect(lastRow).not.toBeAttached();
  } finally {
    releaseResults();
  }
  await expect(lastRow).toBeAttached();
  await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBe(savedTop);
});

test('an accepted edit refreshes both open catalogs and the conflict count', async ({ page }) => {
  const searches = [
    { query: 'reading', existingTitle: 'Existing reading note' },
    { query: 'plan', existingTitle: 'Existing plan' },
  ];
  const updatedTitle = 'New reading plan';
  let saved = false;
  let saveAttempts = 0;
  await page.addInitScript(
    ({ searches, id, documentType }) => {
      const catalog = {
        variant: 'catalog',
        page: 1,
        documentTypes: [documentType],
        openTime: 1,
      };
      if (!localStorage.getItem('named-workspaces')) {
        localStorage.setItem(
          'named-workspaces',
          JSON.stringify({
            activeId: 'general',
            workspaces: [
              {
                id: 'general',
                name: 'General',
                cards: [
                  ...searches.map(({ query }) => ({ ...catalog, id: query, query })),
                  { id: 'edit', variant: 'document', documentId: id, openTime: 2 },
                ],
              },
            ],
          }),
        );
      }
    },
    { searches, id: note.id, documentType: note.documentType },
  );

  await mockArhiv(page);
  await interceptRPCs(page, {
    CountConflicts: (route) =>
      route.fulfill({
        json: {
          typeName: 'CountConflicts',
          conflictsCount: saved ? 1 : 2,
        } satisfies APIResponse,
      }),
    ListDocuments: (route) => {
      const { query } = route.request().postDataJSON() as Extract<
        APIRequest,
        { typeName: 'ListDocuments' }
      >;
      const search = searches.find((search) => search.query === query);
      if (!search) {
        return route.fallback();
      }
      const documents = [
        { ...secondNote, title: search.existingTitle },
        ...(saved ? [{ ...note, title: updatedTitle }] : []),
      ];
      return route.fulfill({
        json: {
          typeName: 'ListDocuments',
          documents,
          hasMore: false,
          total: 20 + documents.length,
        } satisfies APIResponse,
      });
    },
    SaveDocument: (route) => {
      expect(route.request().postDataJSON()).toMatchObject({
        id: note.id,
        data: { title: updatedTitle },
      });
      if (++saveAttempts === 1) {
        return route.fulfill({
          json: {
            typeName: 'SaveDocument',
            errors: { documentErrors: ['Title needs review'], fieldErrors: {} },
          } satisfies APIResponse,
        });
      }
      saved = true;
      return route.fulfill({ json: { typeName: 'SaveDocument' } satisfies APIResponse });
    },
  });

  await page.goto(origin);
  const catalogs = page.getByRole('group', { name: 'Catalog', exact: true });
  for (const { existingTitle } of searches) {
    await expect(catalogs.getByText(existingTitle, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Conflicts: 2', exact: true })).toBeVisible();
  const editor = page.getByRole('group', { name: note.title, exact: true });
  await editor.getByRole('textbox', { name: /^title/ }).fill(updatedTitle);
  const save = editor.getByRole('button', { name: 'Save', exact: true });
  await save.click();
  await expect(editor.getByText('Title needs review')).toBeVisible();

  await save.click();
  for (const { query, existingTitle } of searches) {
    const catalog = catalogs.filter({ has: page.getByText(existingTitle, { exact: true }) });
    await expect(catalog.getByText(updatedTitle, { exact: true })).toBeVisible();
    await expect(catalog.getByRole('searchbox')).toHaveValue(query);
    await expect(catalog.getByText('Page 1', { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Conflicts: 1', exact: true })).toBeVisible();
});

test('a catalog shows a newly created note without waiting for commit', async ({ page }) => {
  const title = 'Reading plan';
  const createdNote = {
    ...note,
    title,
    data: { title },
    isStaged: true,
  };
  let created = false;
  await mockArhiv(page);
  await interceptRPCs(page, {
    ListDocuments: (route) => {
      const request = route.request().postDataJSON() as APIRequest;
      if (request.typeName !== 'ListDocuments' || request.query !== title) {
        return route.fallback();
      }

      return route.fulfill({
        json: {
          typeName: 'ListDocuments',
          documents: created ? [createdNote] : [],
          total: created ? 1 : 0,
          hasMore: false,
        } satisfies APIResponse,
      });
    },
    CreateDocument: (route) => {
      expect(route.request().postDataJSON()).toMatchObject({
        documentType: note.documentType,
        data: { title },
      });
      created = true;
      return route.fulfill({
        json: { typeName: 'CreateDocument', id: createdNote.id } satisfies APIResponse,
      });
    },
    GetDocument: (route) =>
      route.fulfill({ json: { typeName: 'GetDocument', ...createdNote } satisfies APIResponse }),
  });

  await page.goto(origin);
  await page.getByRole('button', { name: 'Browse Arhiv' }).click();
  await page.getByRole('menuitem', { name: 'Open catalog' }).click();
  const catalog = page.getByRole('group', { name: 'Catalog', exact: true });
  const search = catalog.getByRole('searchbox');
  await search.fill(title);
  await expect(catalog.getByText('No results', { exact: false })).toBeVisible();

  await catalog.getByTitle('Create note', { exact: true }).click();
  const editor = page.getByRole('group', { name: 'New note', exact: true });
  const create = editor.getByRole('button', { name: 'Create', exact: true });
  await create.click();
  await expect(page.getByRole('group', { name: title, exact: true })).toBeVisible();
  await expect(catalog.getByText(title, { exact: true })).toBeVisible();
  await expect(search).toHaveValue(title);
});
