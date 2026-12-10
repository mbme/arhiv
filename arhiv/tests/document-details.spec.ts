import { expect, test } from '@playwright/test';
import { PROJECT_DOCUMENT_TYPE, TASK_DOCUMENT_TYPE } from '../src/ui/dto';
import type { APIRequest, APIResponse, DocumentDTO, TaskData } from '../src/ui/dto';
import { asset, interceptRPCs, mockArhiv, note, origin, secondNote } from './arhiv-fixture';

test('saving a document refreshes related metadata without losing a draft', async ({ page }) => {
  const updatedTitle = 'Saved title';
  const draftTitle = 'Unfinished second note';
  let saved = false;

  await mockArhiv(page);
  await interceptRPCs(page, {
    GetDocument: (route) => {
      const request = route.request().postDataJSON() as Extract<
        APIRequest,
        { typeName: 'GetDocument' }
      >;
      const title = saved ? updatedTitle : note.title;
      const document =
        request.id === note.id
          ? {
              ...note,
              title,
              data: { title },
              updatedAt: saved ? '2026-01-02T00:00:00Z' : note.updatedAt,
            }
          : {
              ...secondNote,
              backrefs: [{ id: note.id, documentType: note.documentType, title }],
            };
      return route.fulfill({
        json: { typeName: 'GetDocument', ...document } satisfies APIResponse,
      });
    },
    SaveDocument: (route) => {
      expect(route.request().postDataJSON()).toMatchObject({
        id: note.id,
        data: { title: updatedTitle },
      });
      saved = true;
      return route.fulfill({ json: { typeName: 'SaveDocument' } satisfies APIResponse });
    },
  });

  await page.goto(`${origin}/?id=${note.id}`);
  await page.evaluate((id) => {
    window.APP.workspace.$active.value.controller.openDocument(id);
  }, secondNote.id);
  const editor = page.getByRole('group', { name: note.title, exact: true });
  const relatedCard = page.getByRole('group', { name: secondNote.title, exact: true });
  await relatedCard.getByText('Linked by 1 documents', { exact: true }).click();
  await expect(relatedCard.getByText(note.title, { exact: true })).toBeVisible();

  const draft = relatedCard.getByRole('textbox', { name: /^title/ });
  await draft.fill(draftTitle);
  await editor.getByRole('textbox', { name: /^title/ }).fill(updatedTitle);
  await editor.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(relatedCard.getByText(updatedTitle, { exact: true })).toBeVisible();
  await expect(draft).toHaveValue(draftTitle);
  await expect(relatedCard.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
});

test('a document list replaces an in-flight read after a save', async ({ page }) => {
  const updatedTitle = 'Renamed before the list loaded';
  let signalFirstRead!: () => void;
  const firstRead = new Promise<void>((resolve) => {
    signalFirstRead = resolve;
  });
  let releaseFirstRead!: () => void;
  const firstReadGate = new Promise<void>((resolve) => {
    releaseFirstRead = resolve;
  });
  const batchIds = [secondNote.id, note.id];
  let saved = false;

  await mockArhiv(page);
  await interceptRPCs(page, {
    GetDocuments: async (route) => {
      const request = route.request().postDataJSON() as Extract<
        APIRequest,
        { typeName: 'GetDocuments' }
      >;
      expect(request.ids).toEqual(batchIds);
      const title = saved ? updatedTitle : note.title;
      if (!saved) {
        signalFirstRead();
        await firstReadGate;
      }
      await route.fulfill({
        json: {
          typeName: 'GetDocuments',
          documents: [secondNote, { ...note, title }],
        } satisfies APIResponse,
      });
    },
    SaveDocument: (route) => {
      expect(route.request().postDataJSON()).toMatchObject({
        id: note.id,
        data: { title: updatedTitle },
      });
      saved = true;
      return route.fulfill({ json: { typeName: 'SaveDocument' } satisfies APIResponse });
    },
  });

  await page.goto(`${origin}/?id=${note.id}`);
  const editor = page.getByRole('group', { name: note.title, exact: true });
  await editor.getByRole('textbox', { name: /^title/ }).fill(updatedTitle);
  try {
    await page.evaluate((ids) => {
      window.APP.workspace.$active.value.controller.openDocumentsList('Reading list', ids);
    }, batchIds);
    await firstRead;
    await editor.getByRole('button', { name: 'Save', exact: true }).click();

    // The fresh result must render without waiting for the pre-save response.
    const list = page.getByRole('group', { name: 'Reading list: 2 documents' });
    await expect(list.locator('ol > li').getByRole('link')).toHaveText([
      secondNote.title,
      updatedTitle,
    ]);
  } finally {
    releaseFirstRead();
  }
});

test('reopening a document requires a fresh read before editing', async ({ page }) => {
  const newerBody = 'Body changed by another client';
  const updatedTitle = 'Renamed after retry';
  let stored = secondNote;
  let failRead = false;

  await mockArhiv(page);
  await interceptRPCs(page, {
    GetDocument: (route) => {
      const { id } = route.request().postDataJSON() as Extract<
        APIRequest,
        { typeName: 'GetDocument' }
      >;
      if (id !== secondNote.id) {
        return route.fallback();
      }
      return failRead
        ? route.fulfill({ status: 500, body: 'Could not reopen the note' })
        : route.fulfill({ json: { typeName: 'GetDocument', ...stored } satisfies APIResponse });
    },
    SaveDocument: (route) => {
      const { data, id } = route.request().postDataJSON() as Extract<
        APIRequest,
        { typeName: 'SaveDocument' }
      >;
      expect(id).toBe(secondNote.id);
      expect(data).toEqual({ title: updatedTitle, body: newerBody });
      stored = { ...stored, title: updatedTitle, data, updatedAt: '2026-01-03T00:00:00Z' };
      return route.fulfill({ json: { typeName: 'SaveDocument' } satisfies APIResponse });
    },
  });

  await page.goto(`${origin}/?id=${secondNote.id}`);
  const editor = page.getByRole('group', { name: secondNote.title, exact: true });
  const title = editor.getByRole('textbox', { name: /^title/ });
  await expect(title).toHaveValue(secondNote.title);
  await editor.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(editor).toHaveCount(0);

  stored = {
    ...stored,
    data: { ...stored.data, body: newerBody },
    updatedAt: '2026-01-02T00:00:00Z',
  };
  failRead = true;
  await page.evaluate((id) => {
    window.APP.workspace.$active.value.controller.openDocument(id);
  }, secondNote.id);
  await expect(page.getByText(/Could not reopen the note/)).toBeVisible();
  await expect(page.getByRole('textbox', { name: /^title/ })).toHaveCount(0);

  failRead = false;
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await title.fill(updatedTitle);
  await editor.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('group', { name: updatedTitle, exact: true })).toBeVisible();
});

test('a failed detail refresh leaves the related editor and its draft open', async ({ page }) => {
  let saved = false;
  await mockArhiv(page);
  await interceptRPCs(page, {
    GetDocument: (route) => {
      const { id } = route.request().postDataJSON() as Extract<
        APIRequest,
        { typeName: 'GetDocument' }
      >;
      if (id !== secondNote.id) {
        return route.fallback();
      }
      return saved
        ? route.fulfill({ status: 500, body: 'Could not refresh the related note' })
        : route.fulfill({
            json: {
              typeName: 'GetDocument',
              ...secondNote,
              backrefs: [{ id: note.id, documentType: note.documentType, title: note.title }],
            } satisfies APIResponse,
          });
    },
    SaveDocument: (route) => {
      saved = true;
      return route.fulfill({ json: { typeName: 'SaveDocument' } satisfies APIResponse });
    },
  });
  await page.goto(`${origin}/?id=${note.id}`);
  await page.evaluate((id) => {
    window.APP.workspace.$active.value.controller.openDocument(id);
  }, secondNote.id);

  const related = page.getByRole('group', { name: secondNote.title, exact: true });
  const draft = related.getByRole('textbox', { name: /^title/ });
  await draft.fill('Unfinished title');
  const editor = page.getByRole('group', { name: note.title, exact: true });
  await editor.getByRole('textbox', { name: /^title/ }).fill('Accepted title');
  await editor.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(related.getByText(/Could not refresh the related note/)).toBeVisible();
  await expect(draft).toHaveValue('Unfinished title');
  await expect(related.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
});

test('reordering tasks refreshes the open project with the saved order', async ({ page }) => {
  const projectTitle = 'Fixture project';
  const firstTask = {
    ...secondNote,
    documentType: TASK_DOCUMENT_TYPE,
    data: { title: 'First task', status: 'InProgress' } satisfies TaskData,
  };
  const secondTask = {
    ...asset,
    documentType: TASK_DOCUMENT_TYPE,
    data: { title: 'Second task', status: 'InProgress' } satisfies TaskData,
  };
  let taskOrder = [firstTask.id, secondTask.id];

  await mockArhiv(page);
  await interceptRPCs(page, {
    GetDocument: (route) => {
      const project: DocumentDTO = {
        ...note,
        documentType: PROJECT_DOCUMENT_TYPE,
        title: projectTitle,
        data: { name: projectTitle, description: '', tasks: taskOrder },
        refs: taskOrder,
      };
      return route.fulfill({ json: { typeName: 'GetDocument', ...project } satisfies APIResponse });
    },
    GetDocuments: (route) =>
      route.fulfill({
        json: {
          typeName: 'GetDocuments',
          documents: [firstTask, secondTask],
        } satisfies APIResponse,
      }),
    ParseMarkup: (route) =>
      route.fulfill({
        json: {
          typeName: 'ParseMarkup',
          ast: { typeName: 'Document', children: [] },
        } satisfies APIResponse,
      }),
    ReorderCollectionRefs: (route) => {
      expect(route.request().postDataJSON()).toMatchObject({
        collectionId: note.id,
        id: firstTask.id,
        newPos: 1,
      });
      taskOrder = [secondTask.id, firstTask.id];
      return route.fulfill({ json: { typeName: 'ReorderCollectionRefs' } satisfies APIResponse });
    },
  });

  await page.goto(`${origin}/?id=${note.id}`);
  const tasks = page.getByRole('group', { name: projectTitle, exact: true }).locator('li');
  await expect(tasks).toHaveText([firstTask.data.title, secondTask.data.title]);
  const first = tasks.filter({ hasText: firstTask.data.title });
  const second = tasks.filter({ hasText: secondTask.data.title });
  await first.hover();
  await first.locator('.cursor-grab').dragTo(second);
  await expect(tasks).toHaveText([secondTask.data.title, firstTask.data.title]);
});
