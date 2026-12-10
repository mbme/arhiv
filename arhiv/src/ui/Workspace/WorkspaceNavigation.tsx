import { useState } from 'react';
import { useFormatForDisplay, useHotkeys } from '@tanstack/react-hotkeys';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { getDocumentIconVariant } from '../components/DocumentIcon';
import { SearchInput } from '../components/SearchInput';
import { fuzzySearch } from '../utils/index';
import { useSelectionManager } from '../utils/selection-manager';
import { OpenCard } from './cardTargets';

const shortcuts = {
  search: { hotkey: 'Control+K', label: 'Search' },
  newDocument: { hotkey: 'Control+N', label: 'New document' },
  openCards: { hotkey: 'Control+O', label: 'Open cards' },
  previous: { hotkey: 'H', label: 'Previous open card' },
  next: { hotkey: 'L', label: 'Next open card' },
} as const;

function jumpToCard(card: HTMLElement) {
  card.focus({ preventScroll: true });
  card.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/** Filter and jump to cards in the active workspace without replacing them. */
export function OpenCardsDialog({
  cards,
  onHide,
  onCloseCards,
}: {
  cards: OpenCard[];
  onHide: () => void;
  onCloseCards: () => void;
}) {
  const [filter, setFilter] = useState('');
  const query = filter.trim();
  const results = query
    ? cards.filter(({ target }) => target && fuzzySearch(query, target.title))
    : cards;
  const selectableCount = results.filter(({ target }) => target).length;
  const { selectionManager, setRootEl } = useSelectionManager([filter, selectableCount]);

  return (
    <Dialog
      title="Open cards"
      onHide={onHide}
      buttons={
        cards.length > 0 && (
          <Button variant="simple" leadingIcon="x" onClick={onCloseCards}>
            Close cards
          </Button>
        )
      }
    >
      <div ref={setRootEl}>
        <SearchInput
          autofocus="dialog"
          initialValue=""
          placeholder="Filter open cards"
          onSearch={setFilter}
        />
        <div className="mt-4 flex max-h-[45vh] flex-col gap-1 overflow-y-auto">
          {results.length === 0 && (
            <p className="px-3 py-2">
              {cards.length ? 'No matching cards' : 'No open cards in this workspace'}
            </p>
          )}
          {results.map(({ id, target }) => (
            <Button
              key={id}
              variant="simple"
              leadingIcon={
                target?.documentType
                  ? getDocumentIconVariant(target.documentType)
                  : 'panels-top-left'
              }
              className={
                target ? 'justify-start text-left sm-selectable' : 'justify-start text-left'
              }
              disabled={!target}
              onFocus={(event) => {
                selectionManager.activateElement(event.currentTarget);
              }}
              onClick={() => {
                if (!target) {
                  return;
                }
                onHide();
                // Focus after the dialog has restored focus to its opener.
                requestAnimationFrame(() => {
                  if (target.element.isConnected) {
                    jumpToCard(target.element);
                  }
                });
              }}
            >
              {target?.title ?? 'Loading card…'}
            </Button>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

/** Keep workspace shortcuts separate from the keys owned by focused controls and overlays. */
export function useWorkspaceShortcuts(
  workspace: HTMLElement | null,
  openCards: OpenCard[],
  actions: { search: () => void; newDocument: () => void; openCards: () => void },
) {
  const openDialog = (open: () => void) => (event: KeyboardEvent) => {
    event.preventDefault();
    open();
  };

  const moveCard = (direction: -1 | 1) => (event: KeyboardEvent) => {
    const activeElement = document.activeElement;
    // After restoring the workspace, focus can still be on the page body.
    if (!workspace || (activeElement !== document.body && !workspace.contains(activeElement))) {
      return;
    }

    const cards = openCards.flatMap(({ target }) => (target ? [target.element] : []));
    const focused = cards.findIndex((card) => card.contains(activeElement));
    // With no focused card, enter at the end from which we're moving.
    const from = focused === -1 && direction === -1 ? cards.length : focused;
    const card = cards[from + direction];
    if (card) {
      event.preventDefault();
      jumpToCard(card);
    }
  };

  const bindings = [
    { hotkey: shortcuts.search.hotkey, callback: openDialog(actions.search) },
    { hotkey: shortcuts.newDocument.hotkey, callback: openDialog(actions.newDocument) },
    { hotkey: shortcuts.openCards.hotkey, callback: openDialog(actions.openCards) },
    {
      hotkey: shortcuts.previous.hotkey,
      callback: moveCard(-1),
      options: { ignoreInputs: true },
    },
    {
      hotkey: shortcuts.next.hotkey,
      callback: moveCard(1),
      options: { ignoreInputs: true },
    },
  ] as const;

  useHotkeys(
    bindings.map(({ callback, ...binding }) => ({
      ...binding,
      callback: (event: KeyboardEvent) => {
        // Base UI portals can be open even when focus hasn't left the workspace yet.
        if (!document.querySelector('[data-open]:is([role="menu"], [role="dialog"])')) {
          callback(event);
        }
      },
    })),
    {
      ignoreDefaultPrevented: true,
      ignoreInputs: false,
      preventDefault: false,
      stopPropagation: false,
    },
  );
}

/** Shows the bindings from the same list used to register them. */
export function WorkspaceShortcutsHelp({ onHide }: { onHide: () => void }) {
  const format = useFormatForDisplay();
  return (
    <Dialog title="Keyboard shortcuts" onHide={onHide}>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-3 py-2">
        {Object.values(shortcuts).map(({ hotkey, label }) => (
          <div key={hotkey} className="contents">
            <dt>{label}</dt>
            <dd>
              <kbd>{format(hotkey)}</kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
