import type { DocumentId } from './dto';

const DOCUMENT_CHANGE_EVENT = 'documentChangeEvent';

/** Notify read caches after the server has accepted changes to these documents. */
export function dispatchDocumentChangeEvent(ids: readonly DocumentId[]) {
  if (ids.length > 0) {
    document.dispatchEvent(
      new CustomEvent<ReadonlySet<DocumentId>>(DOCUMENT_CHANGE_EVENT, { detail: new Set(ids) }),
    );
  }
}

/** Subscribe a read cache to successful writes; returns the unsubscribe function. */
export function subscribeToDocumentChanges(handler: (ids: ReadonlySet<DocumentId>) => void) {
  const onDocumentChange = (e: Event) => {
    handler((e as CustomEvent<ReadonlySet<DocumentId>>).detail);
  };
  document.addEventListener(DOCUMENT_CHANGE_EVENT, onDocumentChange);
  return () => {
    document.removeEventListener(DOCUMENT_CHANGE_EVENT, onDocumentChange);
  };
}
