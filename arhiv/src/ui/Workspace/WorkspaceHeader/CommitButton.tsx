import { useAsyncAction } from '../../utils/hooks';
import { rpc } from '../../utils/network';
import { Button, IconButton } from '../../components/Button';
import { DropdownMenu } from '../../components/DropdownMenu';
import { showToast } from '../../components/Toaster';
import { dispatchDocumentChangeEvent } from '../../documentChanges';

interface CommitButtonProps {
  disabled?: boolean;
  onShowStagedChanges: () => void;
}

/** Keeps the archive-wide commit command separate from optional inspection. */
export function CommitButton({ disabled, onShowStagedChanges }: CommitButtonProps) {
  const { error, inProgress, run } = useAsyncAction(
    (abortSignal) => rpc({ typeName: 'Commit' }, abortSignal),
    {
      onSuccess({ committedIds }) {
        dispatchDocumentChangeEvent(committedIds);

        showToast({
          level: 'info',
          message: `Committed ${committedIds.length} documents`,
        });
      },
      onError(error) {
        showToast({
          level: 'warn',
          message: `Failed to commit: ${String(error)}`,
        });
      },
    },
  );

  return (
    <div className="flex items-stretch">
      <Button
        variant="simple"
        size="compact"
        className="rounded-r-none font-medium"
        leadingIcon={error ? 'error-triangle' : 'save-all'}
        aria-label="Commit all staged changes"
        busy={inProgress}
        keepLabelWhileBusy
        disabled={disabled}
        onClick={run}
        title={error ? 'Commit failed' : 'Commit all staged changes'}
      >
        Commit
      </Button>
      <DropdownMenu
        label="Commit options"
        align="bottom-right"
        trigger={
          <IconButton
            size="compact"
            icon="chevron-up"
            title="Commit options"
            className="var-form-border-color rounded-l-none border-l px-1 sm:px-2 [&_.icon]:rotate-180"
          />
        }
        options={[
          {
            text: 'Show staged changes',
            icon: 'task-list',
            onClick: onShowStagedChanges,
          },
        ]}
      />
    </div>
  );
}
