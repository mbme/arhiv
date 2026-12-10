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
      variant="primary"
      size="compact"
      className="font-medium"
      leadingIcon={error ? 'error-triangle' : 'git-commit-horizontal'}
      aria-label="Commit all staged changes"
      busy={inProgress}
      keepLabelWhileBusy
      disabled={disabled}
      onClick={run}
      title={error ? 'Commit failed' : 'Commit all staged changes'}
    >
      <span className="text-left leading-tight">
        Commit
        <span className="block text-xs font-normal">
          All staged<span className="hidden sm:inline"> changes</span>
        </span>
      </span>
    </Button>
  );
}
