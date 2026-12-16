import { expect, test, type Page } from '@playwright/test';
import type { APIRequest, APIResponse, DocumentLockKey } from '../src/ui/dto';
import {
  asset,
  assetFile,
  interceptRPCs,
  mockArhiv,
  note,
  origin,
  secondNote,
} from './arhiv-fixture';

test.beforeEach(async ({ page }) => {
  await mockArhiv(page);
});

const archiveSearch = 'Search all Arhiv';

async function findNote(page: Page, title: string) {
  await page.getByRole('button', { name: archiveSearch, exact: true }).click();
  await page.getByRole('dialog', { name: archiveSearch }).getByText(title, { exact: true }).click();
}

async function createWorkspace(page: Page, name: string) {
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Create workspace' });
  await dialog.getByRole('textbox', { name: 'Workspace name' }).fill(name);
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(
    page.getByRole('button', { name: `Workspaces: ${name}`, exact: true }),
  ).toBeVisible();
}

test('startup restores the legacy card stack in General', async ({ page }) => {
  await page.addInitScript(
    ({ firstId, secondId }) => {
      localStorage.setItem(
        'workspace-state',
        JSON.stringify([
          {
            id: 'front',
            variant: 'document',
            documentId: secondId,
            openTime: 2,
            previousCard: { id: 'back', variant: 'document', documentId: firstId, openTime: 1 },
          },
        ]),
      );
    },
    { firstId: note.id, secondId: secondNote.id },
  );
  await page.goto(origin);
  await expect(page.getByRole('button', { name: 'Workspaces: General' })).toBeVisible();
  const restored = page.getByRole('group', { name: secondNote.title });
  await restored.getByRole('button', { name: 'More actions' }).click();
  await expect(page.getByRole('menuitem', { name: 'Erase note' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: /Move to workspace/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByRole('group', { name: note.title })).toBeVisible();
});

test('named workspaces retain their own open cards and active selection on reload', async ({
  page,
}) => {
  await page.goto(origin);
  await findNote(page, note.title);
  await createWorkspace(page, 'Research');
  await findNote(page, secondNote.title);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Workspaces: Research' })).toBeVisible();
  await expect(page.getByRole('group', { name: secondNote.title })).toBeVisible();
  await page.getByRole('button', { name: 'General', exact: true }).click();
  await expect(page.getByRole('group', { name: note.title })).toBeVisible();
  await expect(page.getByRole('group', { name: secondNote.title })).toHaveCount(0);
});

test('global New creates and selects a workspace with the sidebar closed', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 750 });
  await page.goto(origin);
  await findNote(page, note.title);
  const newButton = page.getByRole('button', { name: 'New', exact: true });
  await newButton.click();
  const picker = page.getByRole('dialog', { name: 'Create', exact: true });
  await picker.getByRole('searchbox').fill('workspace');
  const option = picker.getByRole('button', { name: 'Create workspace', exact: true });
  await option.click();

  const naming = page.getByRole('dialog', { name: 'Create workspace' });
  const name = naming.getByRole('textbox', { name: 'Workspace name' });
  await expect(name).toBeFocused();
  await naming.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(option).toBeFocused();
  await option.click();
  await name.fill('Research');
  await naming.getByRole('button', { name: 'Create', exact: true }).click();

  await expect(naming).toBeHidden();
  await expect(picker).toBeHidden();
  await expect(page.getByRole('button', { name: 'Workspaces: Research' })).toBeVisible();
  await expect(page.getByText('Search or create a document to get started.')).toBeVisible();
  await expect(newButton).toBeFocused();
});

test('moving a card resets its reading position but keeps its back history and destination', async ({
  page,
}) => {
  await page.addInitScript(
    ({ firstId, secondId }) => {
      if (localStorage.getItem('named-workspaces')) {
        return;
      }
      localStorage.setItem(
        'named-workspaces',
        JSON.stringify({
          activeId: 'general',
          workspaces: [
            {
              id: 'general',
              name: 'General',
              cards: [
                {
                  id: 'front',
                  variant: 'document',
                  documentId: secondId,
                  openTime: 2,
                  previousCard: {
                    id: 'back',
                    variant: 'document',
                    documentId: firstId,
                    openTime: 1,
                  },
                },
              ],
            },
            {
              id: 'research',
              name: 'Research',
              cards: [{ id: 'copy', variant: 'document', documentId: secondId, openTime: 3 }],
            },
          ],
        }),
      );
    },
    { firstId: note.id, secondId: secondNote.id },
  );
  await page.goto(origin);
  const sidebar = page.getByRole('complementary', { name: 'Workspaces' });
  const generalRow = sidebar.getByRole('button', { name: 'General', exact: true });
  const researchRow = sidebar.getByRole('button', { name: 'Research', exact: true });
  await expect(generalRow.getByText('1', { exact: true })).toBeVisible();
  await expect(researchRow.getByText('1', { exact: true })).toBeVisible();
  const card = page.getByRole('group', { name: secondNote.title, exact: true });
  await expect(card.getByText('Reading paragraph 1.', { exact: true })).toBeVisible();
  const menu = card.getByRole('button', { name: 'More actions' });
  const openPicker = async () => {
    await menu.focus();
    await page.keyboard.press('ArrowDown');
    await expect(
      page.getByRole('menuitem', { name: 'Move to workspace…', exact: true }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
  };
  await openPicker();
  const picker = page.getByRole('dialog', { name: 'Move to workspace' });
  const research = picker.getByRole('button', { name: 'Research', exact: true });
  await expect(research).toBeFocused();
  await expect(picker.getByRole('button', { name: 'General', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await openPicker();
  await expect(research).toBeFocused();
  const pane = page.locator('.workspace-cards:not([inert]) .card-content');
  const sourceScroll = await pane.evaluate((element) => {
    element.scrollTop = 450;
    return element.scrollTop;
  });
  expect(sourceScroll).toBe(450);
  await page.keyboard.press('Enter');
  await expect(page.getByText('Moved to Research', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Workspaces: General' })).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(generalRow.getByText('0', { exact: true })).toBeVisible();
  await expect(researchRow.getByText('2', { exact: true })).toBeVisible();
  await expect(researchRow).toHaveAccessibleDescription('2 open cards');

  await page.reload();
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: 'Research', exact: true }).click();
  await expect(card).toHaveCount(2);
  const moved = card.nth(1);
  await expect(moved.getByText('Reading paragraph 1.', { exact: true })).toBeVisible();
  await expect
    .poll(() => moved.locator('.card-content').evaluate((element) => element.scrollTop))
    .toBe(0);
  await moved.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByRole('group', { name: note.title, exact: true })).toBeVisible();
  await expect(card).toHaveCount(1);
});

test.describe('touch workspace moves', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 750 } });

  test('moving a catalog preserves its query and filters on a phone', async ({ page }) => {
    await page.goto(origin);
    await page.getByRole('button', { name: 'Workspaces: General' }).click();
    await createWorkspace(page, 'Research');
    await page.getByRole('button', { name: 'Browse Arhiv' }).click();
    await page.getByRole('menuitem', { name: 'Open catalog' }).click();
    const catalog = page.getByRole('group', { name: 'Catalog', exact: true });
    const query = catalog.getByRole('searchbox');
    const settings = catalog.getByRole('button', { name: '', exact: true });
    const onlyConflicts = catalog.getByRole('checkbox', { name: 'Only conflicts' });
    await settings.tap();
    await onlyConflicts.check();
    const searched = page.waitForRequest((request) => {
      if (request.url() !== `${origin}/api` || request.method() !== 'POST') {
        return false;
      }
      const rpc = request.postDataJSON() as APIRequest;
      return rpc.typeName === 'ListDocuments' && rpc.query === 'example query';
    });
    await query.fill('example query');
    await searched;
    await catalog.getByRole('button', { name: 'More actions' }).tap();
    await page.getByRole('menuitem', { name: 'Move to workspace…', exact: true }).tap();
    await page
      .getByRole('dialog', { name: 'Move to workspace' })
      .getByRole('button', { name: 'General', exact: true })
      .tap();
    await expect(catalog).toHaveCount(0);
    await page.getByRole('button', { name: 'Workspaces: Research' }).click();
    const general = page
      .getByRole('dialog', { name: 'Workspaces', exact: true })
      .getByRole('button', { name: 'General', exact: true });
    await expect(general.getByText('1', { exact: true })).toBeVisible();
    await general.click();
    await expect(query).toHaveValue('example query');
    await settings.tap();
    await expect(onlyConflicts).toBeChecked();
  });
});

test('switching resumes reading and keeps an existing edit exclusive to its card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  const lockRequests: APIRequest['typeName'][] = [];
  await interceptRPCs(page, {
    LockDocument: (route) => {
      lockRequests.push('LockDocument');
      return route.fallback();
    },
    UnlockDocument: (route) => {
      lockRequests.push('UnlockDocument');
      return route.fallback();
    },
  });
  await page.goto(origin);
  await findNote(page, note.title);
  await findNote(page, secondNote.title);
  const first = page.getByRole('group', { name: note.title, exact: true });
  const firstTitle = first.getByRole('textbox', { name: /^title/ });
  await firstTitle.fill('Unfinished edit');
  const second = page.getByRole('group', { name: secondNote.title, exact: true });
  await page.getByRole('button', { name: 'Open cards' }).click();
  await page
    .getByRole('dialog', { name: 'Open cards' })
    .getByRole('button', { name: secondNote.title })
    .click();
  await expect(second).toBeInViewport({ ratio: 0.9 });
  const readingPane = second.locator('.card-content');
  const readingPosition = 450;
  await readingPane.evaluate((element, top) => {
    element.scrollTop = top;
  }, readingPosition);
  const scrollTop = () => readingPane.evaluate((element) => element.scrollTop);
  await expect.poll(scrollTop).toBe(readingPosition);

  await createWorkspace(page, 'Research');
  await findNote(page, note.title);
  await expect(
    page.getByText('This document has an unfinished edit in another card.'),
  ).toBeVisible();
  await expect(firstTitle).not.toBeEditable();

  await page.getByRole('button', { name: 'General', exact: true }).click();
  await expect(second).toBeInViewport({ ratio: 0.9 });
  await expect.poll(scrollTop).toBe(readingPosition);
  await expect(firstTitle).toHaveValue('Unfinished edit');
  expect(lockRequests).toEqual(['LockDocument']);
  await first.getByRole('button', { name: 'More actions' }).click();
  await expect(
    page.getByRole('menuitem', { name: /Move to workspace.*save or cancel/i }),
  ).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(firstTitle).toHaveValue('Unfinished edit');
  await first.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Research', exact: true }).click();
  await expect(firstTitle).toBeEditable();
  await expect.poll(() => lockRequests).toEqual(['LockDocument', 'UnlockDocument']);
});

test('a second browser tab cannot borrow a document lock', async ({ page, context }) => {
  const secondTab = await context.newPage();
  await mockArhiv(secondTab);
  await interceptRPCs(secondTab, {
    LockDocument: (route) => route.fulfill({ status: 400, body: 'document already locked' }),
  });
  await interceptRPCs(page, {
    SaveDocument: (route) => {
      expect(route.request().postDataJSON()).toMatchObject({
        id: note.id,
        lockKey: 'test-lock',
        data: { title: 'First tab draft' },
      });
      return route.fulfill({ json: { typeName: 'SaveDocument' } });
    },
  });

  await page.goto(origin);
  await findNote(page, note.title);
  await secondTab.goto(origin);
  const lockAcquired = page.waitForResponse(
    (response) =>
      response.url() === `${origin}/api` &&
      (response.request().postDataJSON() as APIRequest).typeName === 'LockDocument',
  );
  await page.getByRole('textbox', { name: /^title/ }).fill('First tab draft');
  expect((await lockAcquired).ok()).toBe(true);

  const secondTitle = secondTab.getByRole('textbox', { name: /^title/ });
  await secondTitle.fill('Second tab draft');
  await expect(secondTab.getByText(/document already locked/)).toBeVisible();
  await expect(secondTitle).toHaveValue(note.title);
  await expect(secondTab.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);

  const save = page.waitForResponse(
    (response) =>
      response.url() === `${origin}/api` &&
      (response.request().postDataJSON() as APIRequest).typeName === 'SaveDocument',
  );
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  expect((await save).ok()).toBe(true);
});

test('a Markdown link picker closes when its card becomes read-only without releasing the draft lock', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 700 });
  const lockRequests: APIRequest['typeName'][] = [];
  await interceptRPCs(page, {
    LockDocument: (route) => {
      lockRequests.push('LockDocument');
      return route.fallback();
    },
    UnlockDocument: (route) => {
      lockRequests.push('UnlockDocument');
      return route.fallback();
    },
    SaveDocument: (route) => {
      lockRequests.push('SaveDocument');
      expect(route.request().postDataJSON()).toMatchObject({
        id: note.id,
        lockKey: 'test-lock',
        data: { title: 'Unfinished edit' },
      });
      if (lockRequests.length === 2) {
        return route.fulfill({
          json: {
            typeName: 'SaveDocument',
            errors: { documentErrors: ['Title needs review'], fieldErrors: {} },
          } satisfies APIResponse,
        });
      }
      return route.fulfill({ json: { typeName: 'SaveDocument' } });
    },
  });

  await page.goto(origin);
  await findNote(page, note.title);
  await createWorkspace(page, 'Research');
  await findNote(page, note.title);
  const copy = page.getByRole('group', { name: note.title, exact: true });
  const insertLink = copy.getByRole('button', { name: 'Insert document link' });
  await insertLink.click();
  const picker = page.getByRole('dialog', { name: 'Pick document' });
  await expect(picker).toBeVisible();

  // Simulate input in the other mounted card while the picker is still open.
  const originalRow = page.locator('.workspace-cards[inert]');
  await originalRow
    .getByRole('textbox', { name: /^title/, includeHidden: true })
    .evaluate((input) => {
      (input as HTMLInputElement).value = 'Unfinished edit';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  await expect(
    page.getByText('This document has an unfinished edit in another card.'),
  ).toBeVisible();
  await expect(picker).toHaveCount(0);
  await expect(insertLink).toBeDisabled();
  await expect(copy.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'General', exact: true }).click();
  const draft = page.getByRole('textbox', { name: /^title/ });
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await expect(draft).toBeEditable();
  await expect.poll(() => lockRequests).toEqual(['LockDocument']);
  await save.click();
  await expect(page.getByText('Title needs review')).toBeVisible();
  await expect(draft).toHaveValue('Unfinished edit');
  await expect(save).toBeVisible();
  expect(lockRequests).toEqual(['LockDocument', 'SaveDocument']);
  await save.click();
  await expect
    .poll(() => lockRequests)
    .toEqual(['LockDocument', 'SaveDocument', 'SaveDocument', 'UnlockDocument']);
  await expect(save).toBeHidden();

  await page.getByRole('button', { name: 'Research', exact: true }).click();
  await expect(insertLink).toBeEnabled();
  await expect(picker).toHaveCount(0);
});

test('browse opens cards in the active workspace without mixing them into the app menu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 720 });
  await interceptRPCs(page, {
    GetStatus: (route) =>
      route.fulfill({ json: { typeName: 'GetStatus', status: 'Fixture status' } }),
  });
  await page.goto(origin);
  await createWorkspace(page, 'Research');

  const menu = page.getByRole('menu');
  const appMenu = page.getByRole('button', { name: 'Arhiv menu' });
  await appMenu.focus();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Keyboard shortcuts' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: /catalog|status/i })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(appMenu).toBeFocused();

  const browse = page.getByRole('button', { name: 'Browse Arhiv' });
  await browse.click();
  await menu.getByRole('menuitem', { name: 'Open catalog' }).click();
  await expect(page.getByRole('group', { name: 'Catalog', exact: true })).toBeVisible();
  await browse.click();
  await menu.getByRole('menuitem', { name: 'Open Arhiv status' }).click();
  await expect(page.getByText('Fixture status', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'General', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Open cards' })).toHaveCount(0);
});

test('opening and closing cards from the header only affects the active workspace', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 720 });
  await page.goto(origin);
  await findNote(page, note.title);
  await createWorkspace(page, 'Research');
  await findNote(page, secondNote.title);

  const header = page.getByRole('navigation');
  const openCards = header.getByRole('button', { name: 'Open cards' });
  const dialog = page.getByRole('dialog', { name: 'Open cards' });
  await openCards.click();
  await expect(dialog.getByRole('button', { name: secondNote.title })).toBeVisible();
  await expect(dialog.getByRole('button', { name: note.title, exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close cards', exact: true }).click();
  await expect(openCards).toHaveCount(0);
  await expect(page.getByRole('group', { name: secondNote.title, exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'General', exact: true }).click();
  await expect(page.getByRole('group', { name: note.title, exact: true })).toBeVisible();
  await openCards.click();
  await expect(dialog.getByRole('button', { name: note.title, exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: secondNote.title })).toHaveCount(0);
});

test('an upload opens its result in the workspace where it started', async ({ page }) => {
  let finishUpload!: () => void;
  const uploadGate = new Promise<void>((resolve) => {
    finishUpload = resolve;
  });
  await page.route(`${origin}/assets`, async (route) => {
    await uploadGate;
    await route.fulfill({ json: { ids: [asset.id] } });
  });

  await page.setViewportSize({ width: 1200, height: 720 });
  await page.goto(origin);
  await createWorkspace(page, 'Research');
  await page.keyboard.press('Control+n');
  await page.getByRole('button', { name: 'Upload files' }).click();
  const dialog = page.getByRole('dialog', { name: 'Upload files' });
  const general = page
    .getByLabel('Workspaces', { exact: true })
    .getByTitle('General', { exact: true });
  try {
    await dialog.locator('input[type=file]').setInputFiles({
      name: asset.title,
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(assetFile),
    });
    const request = page.waitForRequest(`${origin}/assets`);
    await dialog.getByRole('button', { name: 'Create assets' }).click();
    expect((await request).method()).toBe('POST');

    // Exercise a workspace change without dismissing the modal upload.
    await general.evaluate((button: HTMLButtonElement) => {
      button.click();
    });
    await expect(general).toHaveAttribute('aria-current', 'true');
  } finally {
    finishUpload();
  }

  await expect(dialog).toBeHidden();
  const result = page.getByRole('group', { name: asset.title, exact: true });
  await expect(result).toHaveCount(0);
  await page.getByRole('button', { name: 'Research', exact: true }).click();
  await expect(result).toBeVisible();
});

test('removing a workspace releases the document lock if acquisition finishes afterward', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 720 });
  const returnedKey = 'delayed-edit-key' as DocumentLockKey;
  let lockStarted = false;
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });
  const unlocks: APIRequest[] = [];
  await interceptRPCs(page, {
    LockDocument: async (route) => {
      lockStarted = true;
      await responseGate;
      await route.fulfill({
        json: { typeName: 'LockDocument', lockKey: returnedKey } satisfies APIResponse,
      });
    },
    UnlockDocument: (route) => {
      unlocks.push(route.request().postDataJSON() as APIRequest);
      return route.fallback();
    },
  });

  try {
    await page.goto(origin);
    await createWorkspace(page, 'Research');
    await findNote(page, note.title);
    const card = page.getByRole('group', { name: note.title, exact: true });
    await card.getByRole('textbox', { name: /^title/ }).fill('Discarded edit');
    await expect.poll(() => lockStarted).toBe(true);

    await page.getByRole('button', { name: 'Manage Research' }).click();
    await page.getByRole('menuitem', { name: 'Remove' }).click();
    const confirmation = page.getByRole('dialog', { name: 'Remove workspace' });
    await expect(confirmation.getByText('Unfinished edits', { exact: false })).toBeVisible();
    await confirmation.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Workspaces: General' })).toBeVisible();
    await expect(card).toHaveCount(0);
    expect(unlocks).toHaveLength(0);
  } finally {
    releaseResponse();
  }

  await expect
    .poll(() => unlocks)
    .toEqual([{ typeName: 'UnlockDocument', id: note.id, lockKey: returnedKey }]);
});

test('the narrow drawer honors Back, and removing a workspace warns about new drafts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 750 });
  await page.goto(origin);
  const drawer = page.getByRole('dialog', { name: 'Workspaces', exact: true });
  const general = page.getByRole('button', { name: 'Workspaces: General' });
  await general.click();
  await expect(drawer.getByRole('button', { name: 'General', exact: true })).toBeFocused();
  await page.goBack();
  await expect(drawer).toBeHidden();
  await expect(general).toBeFocused();

  await general.click();
  await createWorkspace(page, 'Ideas');
  await expect(drawer).toBeHidden();
  await page.keyboard.press('Control+n');
  await page
    .getByRole('dialog', { name: 'Create', exact: true })
    .getByText('note', { exact: true })
    .click();
  const draft = page.getByRole('textbox', { name: /^title/ });
  await draft.fill('Half-written note');
  const ideas = page.getByRole('button', { name: 'Workspaces: Ideas' });
  await ideas.click();
  await drawer.getByRole('button', { name: 'General', exact: true }).click();
  await expect(drawer).toBeHidden();
  await expect(draft).toHaveCount(0);

  await general.click();
  // The menu is in the drawer, including on touch-width layouts.
  await drawer.getByRole('button', { name: 'Manage Ideas' }).click();
  await page.getByRole('menuitem', { name: 'Remove' }).click();
  const confirm = page.getByRole('dialog', { name: 'Remove workspace' });
  await expect(confirm.getByText('Unfinished edits', { exact: false })).toBeVisible();
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await drawer.getByRole('button', { name: 'Ideas', exact: true }).click();
  await expect(drawer).toBeHidden();
  await expect(draft).toHaveValue('Half-written note');
  await page
    .getByRole('group', { name: 'New note' })
    .getByRole('button', { name: 'More actions' })
    .click();
  await expect(
    page.getByRole('menuitem', { name: /Move to workspace.*save or cancel/i }),
  ).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(draft).toHaveValue('Half-written note');

  await ideas.click();
  await drawer.getByRole('button', { name: 'Manage Ideas' }).click();
  await page.getByRole('menuitem', { name: 'Remove' }).click();
  await confirm.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(drawer.getByRole('button', { name: 'Ideas', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(general).toBeFocused();
  await expect(draft).toHaveCount(0);
});

test('renaming, collapsing, and resizing keep the active layout', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 720 });
  await page.goto(origin);
  const sidebar = page.getByRole('complementary', { name: 'Workspaces' });
  const header = page.getByRole('navigation');
  const appMenu = header.getByRole('button', { name: 'Arhiv menu' });
  await expect(appMenu).toBeVisible();
  await expect(sidebar.getByRole('button', { name: 'Arhiv menu' })).toHaveCount(0);
  await createWorkspace(page, 'Ideas');
  await findNote(page, note.title);

  await sidebar.getByRole('button', { name: 'Manage Ideas' }).click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  const rename = page.getByRole('dialog', { name: 'Rename workspace' });
  await rename.getByRole('textbox', { name: 'Workspace name' }).fill('Research');
  await rename.getByRole('button', { name: 'Rename', exact: true }).click();
  const trigger = page.getByRole('button', { name: 'Workspaces: Research' });
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(appMenu).toBeVisible();
  await expect(trigger).toBeFocused();
  await page.reload();
  await expect(sidebar).toBeHidden();
  await trigger.click();
  await expect(sidebar).toBeVisible();

  await page.setViewportSize({ width: 350, height: 700 });
  await expect(sidebar).toBeHidden();
  await expect(appMenu).toBeInViewport();
  await expect(trigger).toHaveText('Research');
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: 'Workspaces' });
  await expect(drawer.getByRole('button', { name: 'Research', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  );
  await page.setViewportSize({ width: 1200, height: 720 });
  await expect(drawer).toBeHidden();
  await expect(sidebar).toBeVisible();
  await expect(page.getByRole('group', { name: note.title })).toBeVisible();
});
