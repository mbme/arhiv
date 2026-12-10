import { useQuery } from '@tanstack/react-query';
import { rpc } from '../utils/network';
import { Icon } from '../components/Icon';
import { CardContainer } from './CardContainer';

export function StatusCard() {
  const { data, error, isFetching } = useQuery({
    queryKey: ['archiveStatus'],
    queryFn: ({ signal }) => rpc({ typeName: 'GetStatus' }, signal),
  });

  return (
    <CardContainer title="ARHIV STATUS" readError={error}>
      {isFetching && <Icon variant="spinner" className="mb-8" />}

      {data && (
        <pre className="text-sm">
          <code>{data.status}</code>
        </pre>
      )}
    </CardContainer>
  );
}
