import { useRef, useState } from 'react';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { DropdownMenu, type DropdownOptions } from '../components/DropdownMenu';
import { showToast } from '../components/Toaster';
import { useAppController } from '../controller';
import { useSignal } from '../utils/hooks';
import { useCardContext } from './CardsController';
import type { NamedWorkspace } from './WorkspaceController';

/** Combines the shared workspace move with any actions specific to the card. */
export function CardActions({ menuOptions = [] }: { menuOptions?: DropdownOptions }) {
  const { card, controller } = useCardContext();
  const { workspace } = useAppController();
  const destinations = useSignal(workspace.$state).workspaces.filter(
    (item) => item.controller !== controller,
  );
  const showMoveAction = card.variant !== 'review-list' && destinations.length > 0;
  const moveRequested = useRef(false);
  const [showMovePicker, setShowMovePicker] = useState(false);
  const options: DropdownOptions = [
    showMoveAction && {
      key: 'move-to-workspace',
      text: card.locked ? 'Move to workspace… (save or cancel edits first)' : 'Move to workspace…',
      icon: 'arrow-right',
      disabled: card.locked,
      onClick: () => {
        moveRequested.current = true;
      },
    },
    ...menuOptions,
  ];

  function moveTo(destination: NamedWorkspace) {
    if (!workspace.moveCard(card.id, controller, destination.id)) {
      showToast({ level: 'warn', message: 'This card could not be moved.' });
      return;
    }
    showToast({ level: 'info', message: `Moved to ${destination.name}` });
  }

  return (
    <>
      {options.some(Boolean) && (
        <DropdownMenu
          icon="dots-horizontal"
          align="bottom-left"
          options={options}
          onOpenChangeComplete={(open) => {
            if (!open && moveRequested.current) {
              // Let the menu restore focus before the picker records its opener.
              moveRequested.current = false;
              setShowMovePicker(true);
            }
          }}
        />
      )}
      {showMovePicker && (
        <Dialog
          title="Move to workspace"
          onHide={() => {
            setShowMovePicker(false);
          }}
        >
          {card.locked && <p className="mb-2">To move this card, save or cancel edits first.</p>}
          <div className="flex flex-col gap-2">
            {destinations.map((destination, index) => (
              <Button
                key={destination.id}
                variant="simple"
                className="justify-start break-anywhere text-left"
                data-dialog-autofocus={index === 0 ? '' : undefined}
                disabled={card.locked}
                onClick={() => {
                  moveTo(destination);
                }}
              >
                {destination.name}
              </Button>
            ))}
          </div>
        </Dialog>
      )}
    </>
  );
}
