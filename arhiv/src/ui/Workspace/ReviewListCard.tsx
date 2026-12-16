import { useQuery } from '@tanstack/react-query';
import { DocumentResults } from '../components/Catalog/DocumentResults';
import { reviewListQuery } from '../queries/documentQueries';
import { CardContainer } from './CardContainer';
import { type Card, useCardContext } from './CardsController';

type ReviewList = Extract<Card, { variant: 'review-list' }>;

/** Shows archive-wide changes while keeping document navigation in the owning workspace. */
export function ReviewListCard() {
  const { card, controller } = useCardContext<ReviewList>();
  const { queue, page = 0 } = card;
  const results = useQuery(reviewListQuery(queue, page));
  const title = queue === 'conflicts' ? 'Merge conflicts' : 'Staged changes';
  const emptyMessage = results.data?.total
    ? 'No documents on this page'
    : queue === 'conflicts'
      ? 'No merge conflicts'
      : 'No staged changes';

  return (
    <CardContainer title={title} pending={results.isPending}>
      <DocumentResults
        results={results}
        page={page}
        onPageChange={(page) => {
          controller.update(card.id, { page });
        }}
        onDocumentSelected={({ id }) => {
          controller.openDocument(id, true);
        }}
        emptyMessage={emptyMessage}
      />
    </CardContainer>
  );
}
