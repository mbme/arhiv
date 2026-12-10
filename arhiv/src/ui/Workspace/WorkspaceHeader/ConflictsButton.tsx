import { useQuery } from '@tanstack/react-query';
import { conflictCountQuery } from '../../queries/documentQueries';
import { Callback } from '../../utils/index';
import { Button } from '../../components/Button';

type Props = {
  onClick: Callback;
};
export function ConflictsButton({ onClick }: Props) {
  const { data, error, isFetching } = useQuery(conflictCountQuery());
  const count = error ? undefined : data?.conflictsCount;

  if (!error && !count) {
    return null;
  }

  const label = error ? 'Failed to fetch conflicts' : `Conflicts: ${count}`;
  return (
    <Button
      variant="quiet"
      size="compact"
      leadingIcon="error-triangle"
      className="text-amber-800 dark:text-amber-300"
      disabled={isFetching}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {count ? (
        <span className="text-xs tabular-nums" aria-hidden="true">
          {count}
        </span>
      ) : null}
    </Button>
  );
}
