import { useAsyncAction } from '../../utils/hooks';
import { rpc } from '../../utils/network';
import { Button } from '../../components/Button';
import { showToast } from '../../components/Toaster';
import { dispatchDocumentChangeEvent } from '../../documentChanges';

interface CommitButtonProps {
  disabled?: boolean;
}
export function CommitButton({ disabled }: CommitButtonProps) {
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
    <Button
      variant="simple"
      size="compact"
      className="font-medium"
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
  );
}
