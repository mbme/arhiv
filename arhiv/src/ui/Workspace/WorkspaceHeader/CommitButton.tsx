import { useQuery } from '../../utils/hooks';
import { RPC } from '../../utils/network';
import { Button } from '../../components/Button';
import { showToast } from '../../components/Toaster';
import { dispatchDocumentChangeEvent } from '../documentChangeUtils';

interface CommitButtonProps {
  disabled?: boolean;
}
export function CommitButton({ disabled }: CommitButtonProps) {
  const { error, inProgress, triggerRefresh } = useQuery(
    (abortSignal) => RPC.Commit({}, abortSignal),
    {
      refreshOnMount: false,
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
      onClick={triggerRefresh}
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
