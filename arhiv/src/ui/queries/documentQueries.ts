import {
  keepPreviousData,
  queryOptions,
  type QueryClient,
  type QueryFilters,
} from '@tanstack/react-query';
import type { APIRequest, DocumentDTO, DocumentId, ReviewKind } from '../dto';
import { rpc } from '../utils/network';

const documentListsKey = ['documents', 'list'] as const;
const conflictCountKey = ['documents', 'conflictCount'] as const;
const documentDetailsKey = ['documents', 'detail'] as const;
const documentBatchKey = ['documents', 'batch'] as const;

type CatalogRequest = Extract<APIRequest, { typeName: 'ListDocuments' }>;

/** Uses the same search, filters, and page for the cache key and the RPC. */
export function catalogQuery(params: Omit<CatalogRequest, 'typeName'>) {
  return queryOptions({
    queryKey: [...documentListsKey, params],
    queryFn: ({ signal }) => rpc({ typeName: 'ListDocuments', ...params }, signal),
    placeholderData: keepPreviousData,
    refetchOnReconnect: true,
  });
}

/** Loads a page of an archive-wide review queue under the document-list cache. */
export function reviewListQuery(queue: ReviewKind, page = 0) {
  return queryOptions({
    queryKey: [...documentListsKey, 'review', queue, page],
    queryFn: ({ signal }) => rpc({ typeName: 'ListReviewDocuments', queue, page }, signal),
    placeholderData: keepPreviousData,
    refetchOnReconnect: true,
  });
}

/** Loads the total number of conflicts across the archive. */
export function conflictCountQuery() {
  return queryOptions({
    queryKey: conflictCountKey,
    queryFn: ({ signal }) => rpc({ typeName: 'CountConflicts' }, signal),
  });
}

/** Shares the fetched document payload without sharing any editor state. */
export function documentQuery(id: DocumentId) {
  return queryOptions({
    queryKey: [...documentDetailsKey, id],
    queryFn: ({ signal }) => rpc({ typeName: 'GetDocument', id }, signal),
  });
}

/** Loads a batch in request order, preserving the server's error for missing IDs. */
export function documentBatchQuery(ids: DocumentId[]) {
  return queryOptions({
    queryKey: [...documentBatchKey, ids] as const,
    queryFn: ({ signal }) => rpc({ typeName: 'GetDocuments', ids }, signal),
  });
}

function documentDependencyIds(document: DocumentDTO): DocumentId[] {
  return [
    document.id,
    ...document.refs,
    ...document.backrefs.map(({ id }) => id),
    ...document.collections.map(({ id }) => id),
  ];
}

/** Refreshes archive-wide reads and the affected detail and batch queries. */
export async function refreshDocumentQueries(
  client: QueryClient,
  changedIds: ReadonlySet<DocumentId>,
) {
  const directlyChanged: ReadonlySet<unknown> = changedIds;
  const groups: QueryFilters[] = [
    { queryKey: documentListsKey },
    { queryKey: conflictCountKey, exact: true },
    {
      queryKey: documentBatchKey,
      predicate: ({ queryKey: [, , ids] }) =>
        Array.isArray(ids) && ids.some((id: unknown) => directlyChanged.has(id)),
    },
    {
      queryKey: documentDetailsKey,
      predicate: ({ queryKey }) => {
        if (directlyChanged.has(queryKey[2])) {
          return true;
        }
        const document = client.getQueryData<DocumentDTO>(queryKey);
        return Boolean(
          document && documentDependencyIds(document).some((id) => changedIds.has(id)),
        );
      },
    },
  ];
  await Promise.all(
    groups.map(async (filters) => {
      // Even a first load started before the change must be replaced with a fresh request.
      await client.cancelQueries(filters);
      await client.invalidateQueries(filters);
    }),
  );
}
