import { Callback } from '../../utils/index';
import { useQuery } from '../../utils/hooks';
import { RPC } from '../../utils/network';
import { Button } from '../../components/Button';
import { useDocumentChangeHandler } from '../documentChangeUtils';

type Props = {
  onClick: Callback;
};
export function ConflictsButton({ onClick }: Props) {
  const { result, error, inProgress, triggerRefresh } = useQuery((abortSignal) =>
    RPC.CountConflicts({}, abortSignal),
  );

  useDocumentChangeHandler(() => {
    triggerRefresh();
  });

  if (!error && !result?.conflictsCount) {
    return null;
  }

  const label = error ? 'Failed to fetch conflicts' : `Conflicts: ${result?.conflictsCount}`;
  return (
    <Button
      variant="quiet"
      size="compact"
      leadingIcon="error-triangle"
      className="text-amber-800 dark:text-amber-300"
      disabled={inProgress}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {result?.conflictsCount ? (
        <span className="text-xs tabular-nums" aria-hidden="true">
          {result.conflictsCount}
        </span>
      ) : null}
    </Button>
  );
}
