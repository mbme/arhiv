import { expect, test, type Page } from '@playwright/test';
import type { APIRequest } from '../src/ui/dto';
import { interceptRPCs, mockArhiv, note, origin } from './arhiv-fixture';

async function showStagedChanges(page: Page) {
  await page.getByRole('button', { name: 'Commit options', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Show staged changes', exact: true }).click();
}

test('archive-wide list cards refresh on save and commit without switching workspaces', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await mockArhiv(page);
  const changedTitle = 'Reviewed note';
  let currentNote = { ...note, hasConflict: true };
  let commitRequests = 0;
  await interceptRPCs(page, {
    CountConflicts: (route) =>
      route.fulfill({
        json: { typeName: 'CountConflicts', conflictsCount: Number(currentNote.hasConflict) },
      }),
    ListReviewDocuments: (route) => {
      const request = route.request().postDataJSON() as Extract<
        APIRequest,
        { typeName: 'ListReviewDocuments' }
      >;
      const documents = [currentNote].filter((document) =>
        request.queue === 'conflicts' ? document.hasConflict : document.isStaged,
      );
      return route.fulfill({
        json: {
          typeName: 'ListReviewDocuments',
          documents,
          total: documents.length,
          hasMore: false,
        },
      });
    },
    GetDocument: (route) => {
      const { id } = route.request().postDataJSON() as Extract<
        APIRequest,
        { typeName: 'GetDocument' }
      >;
      return id === note.id
        ? route.fulfill({ json: { typeName: 'GetDocument', ...currentNote } })
        : route.fallback();
    },
    SaveDocument: (route) => {
      const { id, data } = route.request().postDataJSON() as Extract<
        APIRequest,
        { typeName: 'SaveDocument' }
      >;
      expect(id).toBe(note.id);
      expect(data.title).toBe(changedTitle);
      currentNote = { ...currentNote, data, title: changedTitle, isStaged: true };
      return route.fulfill({ json: { typeName: 'SaveDocument' } });
    },
    Commit: (route) => {
      commitRequests++;
      currentNote = { ...currentNote, isStaged: false, hasConflict: false };
      return route.fulfill({ json: { typeName: 'Commit', committedIds: [note.id] } });
    },
  });
  await page.goto(origin);
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'Create workspace' });
  await create.getByRole('textbox', { name: 'Workspace name' }).fill('Research');
  await create.getByRole('button', { name: 'Create', exact: true }).click();
  const workspace = page.getByRole('button', { name: 'Workspaces: Research' });
  const staged = page.getByRole('group', { name: 'Staged changes', exact: true });
  const conflicts = page.getByRole('group', { name: 'Merge conflicts', exact: true });

  await showStagedChanges(page);
  await expect(staged.getByText('No staged changes')).toBeVisible();
  expect(commitRequests).toBe(0);
  await expect(workspace).toBeVisible();
  await page.getByRole('button', { name: 'Conflicts: 1' }).click();
  await expect(workspace).toBeVisible();
  await conflicts.getByText(note.title, { exact: true }).click();
  await expect(workspace).toBeVisible();
  const record = page.getByRole('group', { name: note.title, exact: true });
  await record.getByRole('textbox', { name: /^title/ }).fill(changedTitle);
  await record.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(staged.getByText(changedTitle, { exact: true })).toBeVisible();
  await expect(conflicts.getByText(changedTitle, { exact: true })).toBeVisible();

  await staged.getByText(changedTitle, { exact: true }).click();
  await expect(workspace).toBeVisible();
  const savedRecord = page.getByRole('group', { name: changedTitle, exact: true });
  await expect(savedRecord).toHaveCount(1);
  await page.getByRole('button', { name: 'Commit all staged changes' }).click();
  await expect(staged.getByText('No staged changes')).toBeVisible();
  await expect(conflicts.getByText('No merge conflicts')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Conflicts: 1' })).toHaveCount(0);
  expect(commitRequests).toBe(1);

  await page.reload();
  await expect(workspace).toBeVisible();
  await expect(staged.getByText('No staged changes')).toBeVisible();
  await expect(conflicts.getByText('No merge conflicts')).toBeVisible();
  await expect(savedRecord).toBeVisible();

  await expect(staged.getByRole('button', { name: 'More actions' })).toHaveCount(0);
  await expect(conflicts.getByRole('button', { name: 'More actions' })).toHaveCount(0);
  await page.getByRole('button', { name: 'General', exact: true }).click();
  await expect(staged).toHaveCount(0);
  await expect(conflicts).toHaveCount(0);
  await expect(savedRecord).toHaveCount(0);
  await showStagedChanges(page);
  await expect(staged.getByText('No staged changes')).toBeVisible();
});

test('on a phone, the card picker returns to the staged list without closing its record', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 750 });
  await mockArhiv(page);
  await interceptRPCs(page, {
    ListReviewDocuments: (route) =>
      route.fulfill({
        json: { typeName: 'ListReviewDocuments', documents: [note], total: 1, hasMore: false },
      }),
  });
  await page.goto(origin);
  await showStagedChanges(page);
  const staged = page.getByRole('group', { name: 'Staged changes', exact: true });
  await expect(staged).toBeInViewport();
  await staged.getByText(note.title, { exact: true }).click();
  const card = page.getByRole('group', { name: note.title, exact: true });
  await expect(card).toBeInViewport({ ratio: 0.5 });
  await expect(page.getByRole('button', { name: 'Workspaces: General' })).toBeVisible();
  await page.getByRole('button', { name: 'Open cards', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Open cards' })
    .getByRole('button', { name: 'Staged changes', exact: true })
    .click();
  await expect(staged).toBeInViewport({ ratio: 0.5 });
  await staged.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(staged).toHaveCount(0);
  await expect(card).toBeInViewport({ ratio: 0.5 });
});
