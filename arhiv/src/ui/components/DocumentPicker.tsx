import { useState } from 'react';
import { DocumentType } from '../dto';
import { Dialog } from './Dialog';
import { Catalog, CatalogInfo, DocumentInfo, Filter } from './Catalog/Catalog';

export { DocumentInfo };

type Props = {
  documentTypes?: DocumentType[];
  onSelected: (info: DocumentInfo) => void;
  onCancel: () => void;
  title?: string;
  onCreateNote?: (title: string) => void;
  onConvertToCard?: (info: CatalogInfo) => void;
  initialQuery?: string;
};

export function DocumentPicker({
  documentTypes: initialDocumentTypes = [],
  onSelected,
  onCancel,
  title,
  onCreateNote,
  onConvertToCard,
  initialQuery = '',
}: Props) {
  const [filter, setFilter] = useState<Filter>({
    documentTypes: initialDocumentTypes,
  });
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState(initialQuery);

  return (
    <Dialog
      title={title || `Pick ${filter.documentTypes.join(', ') || 'document'}`}
      onHide={onCancel}
      contentClassName="px-3 pb-0"
    >
      <Catalog
        autofocus="dialog"
        filter={filter}
        query={query}
        page={page}
        onQueryChange={setQuery}
        onPageChange={setPage}
        onFilterChange={(filter) => {
          setFilter(filter);
        }}
        onDocumentSelected={onSelected}
        onCreateNote={onCreateNote}
        onConvertToCard={onConvertToCard}
      />
    </Dialog>
  );
}
