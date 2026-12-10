import { useRef } from 'react';
import { useFormatForDisplay, useHotkeys } from '@tanstack/react-hotkeys';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { DropdownMenu } from '../components/DropdownMenu';
import { OpenCard } from './cardTargets';
import { CardId } from './CardsController';

const shortcuts = {
  search: { hotkey: 'Control+K', label: 'Search' },
  newDocument: { hotkey: 'Control+N', label: 'New document' },
  previous: { hotkey: 'H', label: 'Previous open card' },
  next: { hotkey: 'L', label: 'Next open card' },
} as const;

function jumpToCard(card: HTMLElement) {
  card.focus({ preventScroll: true });
  card.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/** Jump to an open card or close the cards in the active workspace. */
export function OpenCardsMenu({
  cards,
  onCloseCards,
}: {
  cards: OpenCard[];
  onCloseCards: () => void;
}) {
  const selected = useRef<CardId | null>(null);

  return (
    <DropdownMenu
      trigger={
        <Button
          variant="quiet"
          size="compact"
          leadingIcon="panels-top-left"
          title={`Open cards (${cards.length})`}
        >
          <span className="text-xs tabular-nums" aria-hidden="true">
            {cards.length}
          </span>
        </Button>
      }
      label="Open cards"
      align="bottom-left"
      options={[
        ...cards.map(({ id, target }) => ({
          key: id,
          text: target?.title ?? 'Loading card…',
          disabled: !target,
          onClick: () => {
            selected.current = id;
          },
        })),
        { key: 'close-cards', text: 'Close cards', icon: 'x', onClick: onCloseCards },
      ]}
      onOpenChangeComplete={(open) => {
        if (!open && selected.current) {
          const card = cards.find(({ id }) => id === selected.current)?.target?.element;
          selected.current = null;
          // Focus the card after Base UI has restored focus to the menu trigger.
          requestAnimationFrame(() => {
            if (card?.isConnected) {
              jumpToCard(card);
            }
          });
        }
      }}
    />
  );
}

/** Keep workspace shortcuts separate from the keys owned by focused controls and overlays. */
export function useWorkspaceShortcuts(
  workspace: HTMLElement | null,
  openCards: OpenCard[],
  actions: { search: () => void; newDocument: () => void },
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
