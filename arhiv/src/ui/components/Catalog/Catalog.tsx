import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DocumentType } from '../../dto';
import { catalogQuery } from '../../queries/documentQueries';
import { SearchInput } from '../SearchInput';
import { IconButton } from '../Button';
import { CatalogFilter, type Filter } from './CatalogFilter';
import { DocumentResults, type DocumentInfo } from './DocumentResults';

export type { Filter };
export type { DocumentInfo } from './DocumentResults';

export type CatalogInfo = {
  query: string;
  page: number;
  documentTypes: DocumentType[];
};

/** Load catalog results for either a workspace card or a document picker. */
export function useCatalogResults(query: string, page: number, filter: Filter) {
  return useQuery(
    catalogQuery({
      query,
      page,
      documentTypes: filter.documentTypes,
      onlyConflicts: filter.onlyConflicts ?? false,
    }),
  );
}

type CatalogProps = {
  autofocus?: boolean | 'dialog';
  className?: string;
  filter: Filter;
  query: string;
  page: number;
  results: ReturnType<typeof useCatalogResults>;
  onQueryChange: (query: string) => void;
  onPageChange: (page: number) => void;
  onFilterChange: (filter: Filter) => void;
  onDocumentSelected: (info: DocumentInfo) => void;
  onCreateNote?: (title: string) => void;
  onConvertToCard?: (info: CatalogInfo) => void;
};

export function Catalog({
  autofocus = false,
  className,
  filter,
  query,
  page,
  results,
  onQueryChange,
  onPageChange,
  onFilterChange,
  onDocumentSelected,
  onCreateNote,
  onConvertToCard,
}: CatalogProps) {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <DocumentResults
      className={className}
      results={results}
      page={page}
      onPageChange={onPageChange}
      onDocumentSelected={onDocumentSelected}
      emptyMessage="No results 😿"
    >
      <div className="flex gap-4 items-center mb-4">
        <SearchInput
          className="flex-auto"
          initialValue={query}
          onSearch={(newQuery) => {
            onQueryChange(newQuery);
            onPageChange(0);
          }}
          busy={results.isFetching}
          autofocus={autofocus}
          debounceMs={700}
        />

        <IconButton
          icon="cog"
          size="sm"
          onClick={() => {
            setShowSettings(!showSettings);
          }}
        />

        {onCreateNote && (
          <IconButton
            icon="add-document"
            size="sm"
            title="Create note"
            disabled={query.trim().length === 0}
            onClick={() => {
              onCreateNote(query.trim());
            }}
          />
        )}

        {onConvertToCard && (
          <IconButton
            icon="link-arrow"
            size="sm"
            title="Convert to card"
            disabled={query.trim().length === 0}
            onClick={() => {
              onConvertToCard({
                query,
                page,
                documentTypes: filter.documentTypes,
              });
            }}
          />
        )}
      </div>
      {showSettings && (
        <CatalogFilter
          className="mb-4 px-2 py-2 var-bg-tertiary-color"
          filter={filter}
          onChange={(newFilter) => {
            onFilterChange(newFilter);
            onPageChange(0);
          }}
        />
      )}
    </DocumentResults>
  );
}
