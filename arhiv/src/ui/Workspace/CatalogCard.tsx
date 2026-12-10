import { NOTE_DOCUMENT_TYPE } from '../dto';
import { Catalog, useCatalogResults } from '../components/Catalog/Catalog';
import { Card, useCardContext } from './CardsController';
import { CardContainer } from './CardContainer';

type CatalogCard = Extract<Card, { variant: 'catalog' }>;

export function CatalogCard() {
  const { card, controller } = useCardContext<CatalogCard>();
  const query = card.query ?? '';
  const page = card.page ?? 0;
  const filter = {
    documentTypes: card.documentTypes ?? [],
    onlyConflicts: card.onlyConflicts,
  };
  const results = useCatalogResults(query, page, filter);

  return (
    <CardContainer className="pb-0" title="Catalog" pending={!results.data && !results.error}>
      <Catalog
        results={results}
        autofocus={!card.restored}
        query={query}
        onQueryChange={(query) => {
          controller.update(card.id, { query });
        }}
        page={page}
        onPageChange={(page) => {
          controller.update(card.id, { page });
        }}
        filter={filter}
        onFilterChange={(filter) => {
          controller.update(card.id, {
            documentTypes: filter.documentTypes,
            onlyConflicts: filter.onlyConflicts,
          });
        }}
        onDocumentSelected={(info) => {
          controller.pushDocument(card.id, info.id);
        }}
        onCreateNote={(title) => {
          controller.newDocument(NOTE_DOCUMENT_TYPE, { title });
        }}
      />
    </CardContainer>
  );
}
