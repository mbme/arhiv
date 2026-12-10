import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { subscribeToDocumentChanges } from '../documentChanges';
import { refreshDocumentQueries } from '../queries/documentQueries';

/** Owns the in-memory query cache for one unlocked workspace session. */
export function WorkspaceQueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Browser connectivity does not determine reachability of the local API.
            networkMode: 'always',
            retry: false,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
          },
        },
      }),
  );

  useEffect(() => {
    const unsubscribe = subscribeToDocumentChanges((ids) => {
      void refreshDocumentQueries(client, ids);
    });
    return () => {
      unsubscribe();
      client.clear();
    };
  }, [client]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
