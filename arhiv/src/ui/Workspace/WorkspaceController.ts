import { batch, computed, effect, signal } from '@preact/signals-core';
import { DocumentId } from '../dto';
import { newId, type NominalType } from '../utils/index';
import { storage } from '../utils/storage';
import { type Card, type CardId, CardsController } from './CardsController';

export const NAMED_WORKSPACES_STORAGE_KEY = 'named-workspaces';

/** Identifies a named workspace across reloads and renames. */
export type WorkspaceId = NominalType<string, 'WorkspaceId'>;
export const GENERAL_WORKSPACE_ID = 'general' as WorkspaceId;

type StoredWorkspace = { id: WorkspaceId; name: string; cards: Card[] };
/** Saved workspace layouts and the workspace to reopen on startup. */
export type StoredWorkspaceState = { activeId: WorkspaceId; workspaces: StoredWorkspace[] };

/** Each workspace saves its row scroll position under its stable ID. */
export function workspaceScrollKey(id: WorkspaceId) {
  return `workspace-${id}-scroll`;
}

export type NamedWorkspace = {
  id: WorkspaceId;
  name: string;
  visited: boolean;
  controller: CardsController;
};

function restoreCard(card: Card): Card {
  return {
    ...card,
    restored: true,
    locked: false,
    previousCard: card.previousCard && restoreCard(card.previousCard),
  };
}

/** Keeps workspace layout in UI storage. Drafts stay in their mounted editors. */
export class WorkspaceController {
  readonly $state;
  readonly $active = computed(() => {
    const { activeId, workspaces } = this.$state.value;
    return workspaces.find(({ id }) => id === activeId)!;
  });

  constructor() {
    const saved = storage.getValue<StoredWorkspaceState | null>(
      NAMED_WORKSPACES_STORAGE_KEY,
      null,
    ) ?? {
      activeId: GENERAL_WORKSPACE_ID,
      workspaces: [{ id: GENERAL_WORKSPACE_ID, name: 'General', cards: [] }],
    };
    this.$state = signal({
      activeId: saved.activeId,
      workspaces: saved.workspaces.map(({ id, name, cards }): NamedWorkspace => ({
        id,
        name,
        visited: id === saved.activeId,
        controller: new CardsController(cards.map(restoreCard)),
      })),
    });

    effect(() => {
      const { activeId, workspaces } = this.$state.value;
      storage.setValue(NAMED_WORKSPACES_STORAGE_KEY, {
        activeId,
        workspaces: workspaces.map(({ id, name, controller }) => ({
          id,
          name,
          cards: controller.$cards.value,
        })),
      });
    });
  }

  /** Append a blank workspace and select it. */
  create(name: string) {
    const { workspaces } = this.$state.value;
    const id = newId() as WorkspaceId;
    this.$state.value = {
      activeId: id,
      workspaces: [...workspaces, { id, name, visited: true, controller: new CardsController() }],
    };
  }

  /** Activate a workspace without closing its previous card row. */
  select(id: WorkspaceId) {
    const { activeId, workspaces } = this.$state.value;
    if (id !== activeId) {
      this.$state.value = {
        activeId: id,
        workspaces: workspaces.map((item) =>
          item.id === id && !item.visited ? { ...item, visited: true } : item,
        ),
      };
    }
  }

  /** Renaming preserves the workspace's cards and chronological order in the list. */
  rename(id: WorkspaceId, name: string) {
    const state = this.$state.value;
    this.$state.value = {
      ...state,
      workspaces: state.workspaces.map((item) => (item.id === id ? { ...item, name } : item)),
    };
  }

  /** Remove a card row after the caller confirms any draft loss; leave documents untouched. */
  remove(id: WorkspaceId) {
    const { activeId, workspaces } = this.$state.value;
    if (workspaces.length === 1) {
      return;
    }
    const remaining = workspaces.filter((item) => item.id !== id);
    this.$state.value = {
      activeId: activeId === id ? remaining[0]!.id : activeId,
      workspaces: remaining.map((item) =>
        activeId === id && item === remaining[0] ? { ...item, visited: true } : item,
      ),
    };
  }

  /** Transfer an unlocked card and its stack without selecting the destination. */
  moveCard(cardId: CardId, source: CardsController, destinationId: WorkspaceId) {
    const { workspaces } = this.$state.value;
    const destination = workspaces.find(({ id }) => id === destinationId)?.controller;
    const sourceCards = source.$cards.value;
    const card = sourceCards.find(({ id }) => id === cardId);
    if (
      !destination ||
      destination === source ||
      !workspaces.some(({ controller }) => controller === source) ||
      !card ||
      card.locked
    ) {
      return false;
    }

    batch(() => {
      source.$cards.value = sourceCards.filter(({ id }) => id !== cardId);
      // Mount in place without scrolling the destination row to the moved card.
      destination.$cards.value = [...destination.$cards.value, { ...card, restored: true }];
    });
    return true;
  }

  /** A second local card may view a document but cannot edit over its live draft. */
  hasOtherDraft(id: DocumentId, cardId: CardId) {
    return this.$state.value.workspaces.some(({ controller }) =>
      controller.$cards.value.some(
        (card) =>
          card.id !== cardId &&
          card.variant === 'document' &&
          card.documentId === id &&
          card.locked,
      ),
    );
  }
}
