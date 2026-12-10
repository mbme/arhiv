import { storage } from '../utils/storage';
import type { Card } from './CardsController';
import {
  GENERAL_WORKSPACE_ID,
  NAMED_WORKSPACES_STORAGE_KEY,
  workspaceScrollKey,
  type StoredWorkspaceState,
} from './WorkspaceController';

/** Temporary startup bridge from the single-workspace UI to named workspaces. */
export function migrateLegacyWorkspaceStorage() {
  const legacyCards = storage.getValue<Card[] | null>('workspace-state', null);
  if (legacyCards !== null) {
    if (
      storage.getValue<StoredWorkspaceState | null>(NAMED_WORKSPACES_STORAGE_KEY, null) === null
    ) {
      storage.setValue(NAMED_WORKSPACES_STORAGE_KEY, {
        activeId: GENERAL_WORKSPACE_ID,
        workspaces: [{ id: GENERAL_WORKSPACE_ID, name: 'General', cards: legacyCards }],
      } satisfies StoredWorkspaceState);
    }
    storage.removeValue('workspace-state');
  }

  const legacyScroll = storage.getValue<[number, number] | null>('workspace-scroll', null);
  if (legacyScroll !== null) {
    const scrollKey = workspaceScrollKey(GENERAL_WORKSPACE_ID);
    if (storage.getValue<[number, number] | null>(scrollKey, null) === null) {
      storage.setValue(scrollKey, legacyScroll);
    }
    storage.removeValue('workspace-scroll');
  }
}
