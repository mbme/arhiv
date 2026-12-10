import { expect, test } from '@playwright/test';
import { interceptRPCs, mockArhiv, note, origin, secondNote } from './arhiv-fixture';

test.beforeEach(async ({ page }) => {
  await mockArhiv(page);
});

const archiveSearch = 'Search all Arhiv';

test('keyboard search restores focus on Escape and opens a selected record', async ({ page }) => {
  await page.goto(origin);
  const searchButton = page.getByRole('button', { name: archiveSearch, exact: true });
  const dialog = page.getByRole('dialog', { name: archiveSearch, exact: true });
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

test('an uncached document opens when the browser reports offline', async ({ page }) => {
  await page.goto(origin);
  await page.getByRole('button', { name: archiveSearch, exact: true }).click();
  const result = page.getByRole('dialog', { name: archiveSearch }).getByText(note.title, {
    exact: true,
  });
  await expect(result).toBeVisible();

  // Signal offline without interrupting requests to the local API.
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
  });
  await result.click();
  await expect(page.getByRole('textbox', { name: /^title/ })).toHaveValue(note.title);
});

test('commit keeps its label and is disabled while pending, then reports failure', async ({
  page,
}) => {
  let finishCommit!: () => void;
  const pending = new Promise<void>((resolve) => {
    finishCommit = resolve;
  });
  await interceptRPCs(page, {
    Commit: async (route) => {
      await pending;
      await route.fulfill({ status: 500, body: 'Fixture commit failure' });
    },
  });
  await page.goto(origin);
  const commit = page.getByRole('button', { name: 'Commit all staged changes', exact: true });

  try {
    await commit.click();
    await expect(commit).toBeDisabled();
    await expect(commit).toHaveAttribute('aria-busy', 'true');
    await expect(commit.getByText('All staged', { exact: false })).toBeVisible();
  } finally {
    finishCommit();
  }

  await expect(commit).toBeEnabled();
  await expect(commit).toHaveAttribute('title', 'Commit failed');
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
  await page.getByRole('dialog', { name: archiveSearch }).getByText(secondNote.title).click();
  await expect(second).toBeVisible();

  await page.keyboard.press('Control+o');
  const openCards = page.getByRole('dialog', { name: 'Open cards' });
  const filter = openCards.getByRole('searchbox');
  await expect(filter).toBeFocused();
  await expect(openCards.getByRole('button', { name: secondNote.title })).toBeVisible();
  await filter.press('ArrowDown');
  await filter.press('Enter');
  await expect(second).toBeFocused();

  await page.keyboard.press('Control+o');
  await filter.fill('no matching title');
  await expect(openCards.getByText('No matching cards')).toBeVisible();
  await filter.press('Enter');
  await expect(openCards).toBeVisible();
  await filter.fill(note.title);
  await expect(openCards.getByRole('button', { name: secondNote.title })).toHaveCount(0);
  await filter.press('Enter');
  await expect(openCards).toBeHidden();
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

  const openCardsButton = page.getByRole('button', { name: 'Open cards' });
  await openCardsButton.click();
  await page.keyboard.press('l');
  await expect(filter).toHaveValue('l');
  await page.keyboard.press('Escape');
  await expect(openCards).toBeHidden();
  await expect(openCardsButton).toBeFocused();

  const newButton = page.getByRole('button', { name: 'New document', exact: true });
  await expect(newButton).toHaveAttribute('title', 'New document (Ctrl+N)');
  await newButton.focus();
  await page.keyboard.press('Control+n');
  const newDocument = page.getByRole('dialog', { name: 'Create new document' });
  await expect(newDocument.getByRole('searchbox')).toBeFocused();
  await page.keyboard.press('l');
  await expect(newDocument.getByRole('searchbox')).toBeFocused();
  await expect(newDocument.getByRole('searchbox')).toHaveValue('l');
  await page.keyboard.press('Escape');
  await expect(newDocument).toBeHidden();
  await expect(newButton).toBeFocused();

  await page.getByRole('button', { name: 'Arhiv menu' }).click();
  await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click();
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(help.getByText('Next open card')).toBeVisible();
});

test('card shortcuts work after reload and across workspace switches', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 720 });
  await page.goto(origin);
  const search = page.getByRole('dialog', { name: archiveSearch });
  const first = page.getByRole('group', { name: note.title, exact: true });
  const second = page.getByRole('group', { name: secondNote.title, exact: true });

  async function openNotes() {
    for (const title of [note.title, secondNote.title]) {
      await page.getByRole('button', { name: archiveSearch, exact: true }).click();
      await search.getByText(title, { exact: true }).click();
      await expect(search).toBeHidden();
    }
    await expect(second).toBeVisible();
  }

  await openNotes();
  await page.getByRole('button', { name: 'New workspace', exact: true }).click();
  const create = page.getByRole('dialog', { name: 'New workspace' });
  await create.getByRole('textbox', { name: 'Workspace name' }).fill('Research');
  await create.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Workspaces: Research' })).toBeVisible();
  await openNotes();

  await page.reload();
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect(page.locator('body')).toBeFocused();
  await page.keyboard.press('l');
  await expect(first).toBeFocused();
  await page.keyboard.press('l');
  await expect(second).toBeFocused();
  await page.keyboard.press('h');
  await expect(first).toBeFocused();

  // General mounts for the first time since reload; Research stays mounted.
  for (const name of ['General', 'Research']) {
    const workspace = page.getByRole('button', { name, exact: true });
    await workspace.click();
    await expect(first).toBeVisible();
    await expect(second).toBeVisible();
    await page.keyboard.press('l');
    await expect(workspace).toBeFocused();
    await workspace.blur();
    await expect(page.locator('body')).toBeFocused();
    await page.keyboard.press('l');
    await expect(first).toBeFocused();
    await page.keyboard.press('l');
    await expect(second).toBeFocused();
    await page.keyboard.press('h');
    await expect(first).toBeFocused();
  }
});
