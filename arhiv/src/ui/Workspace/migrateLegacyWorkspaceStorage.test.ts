/* oxlint-disable typescript/no-floating-promises */

import '../utils/test-env-setup';

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { migrateLegacyWorkspaceStorage } from './migrateLegacyWorkspaceStorage';

afterEach(() => {
  sessionStorage.clear();
});

it('moves the legacy card stack and scroll position into General', () => {
  const cards = [
    {
      id: 'front',
      variant: 'document',
      documentId: 'second-note',
      openTime: 2,
      previousCard: { id: 'back', variant: 'document', documentId: 'first-note', openTime: 1 },
    },
  ];
  sessionStorage.setItem('workspace-state', JSON.stringify(cards));
  sessionStorage.setItem('workspace-scroll', '[0,240]');

  migrateLegacyWorkspaceStorage();

  assert.deepEqual(JSON.parse(sessionStorage.getItem('named-workspaces')!), {
    activeId: 'general',
    workspaces: [{ id: 'general', name: 'General', cards }],
  });
  assert.equal(sessionStorage.getItem('workspace-general-scroll'), '[0,240]');
  assert.equal(sessionStorage.getItem('workspace-state'), null);
  assert.equal(sessionStorage.getItem('workspace-scroll'), null);
});

it('keeps existing named workspaces and General scroll position when legacy data remains', () => {
  const saved = JSON.stringify({
    activeId: 'research',
    workspaces: [
      { id: 'general', name: 'General', cards: [] },
      { id: 'research', name: 'Research', cards: [] },
    ],
  });
  sessionStorage.setItem('named-workspaces', saved);
  sessionStorage.setItem('workspace-general-scroll', '[0,80]');
  sessionStorage.setItem('workspace-state', '[]');
  sessionStorage.setItem('workspace-scroll', '[0,240]');

  migrateLegacyWorkspaceStorage();

  assert.equal(sessionStorage.getItem('named-workspaces'), saved);
  assert.equal(sessionStorage.getItem('workspace-general-scroll'), '[0,80]');
  assert.equal(sessionStorage.getItem('workspace-state'), null);
  assert.equal(sessionStorage.getItem('workspace-scroll'), null);
});
