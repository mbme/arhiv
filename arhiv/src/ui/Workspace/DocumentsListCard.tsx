import { useQuery } from '@tanstack/react-query';
import { copyTextToClipbard } from '../utils/index';
import { documentBatchQuery } from '../queries/documentQueries';
import { createLink, createRefUrl } from '../utils/markup';
import { Ref } from '../components/Ref';
import { showToast } from '../components/Toaster';
import { Button } from '../components/Button';
import { CardContainer } from './CardContainer';
import { Card, useCardContext } from './CardsController';

type DocumentsListCard = Extract<Card, { variant: 'documents-list' }>;

export function DocumentsListCard() {
  const { card } = useCardContext<DocumentsListCard>();

  const { data, error } = useQuery(documentBatchQuery(card.documentIds));
  if (!data) {
    return <CardContainer title={card.title} readError={error} pending={!error} />;
  }
  const { documents } = data;

  return (
    <CardContainer title={`${card.title}: ${documents.length} documents`} readError={error}>
      <ol className="pl-4 pt-2 list-decimal">
        {documents.map((document) => (
          <li key={document.id} className="my-4">
            <Button
              className="inline-block mr-6"
              variant="text"
              leadingIcon="clipboard"
              onClick={() => {
                void copyTextToClipbard(createLink(createRefUrl(document.id), '')).then(() => {
                  showToast({
                    level: 'info',
                    message: 'Copied document ref to clipboard!',
                  });
                });
              }}
            >
              {document.id}
            </Button>

            <Ref
              documentId={document.id}
              documentType={document.documentType}
              documentTitle={document.title}
            />
          </li>
        ))}
      </ol>

      <Button
        variant="primary"
        onClick={() => {
          const refList = documents
            .map((document) => '* ' + createLink(createRefUrl(document.id), ''))
            .join('\n');

          void copyTextToClipbard(refList).then(() => {
            showToast({
              level: 'info',
              message: 'Copied list of refs to clipboard!',
            });
          });
        }}
      >
        Copy ref list
      </Button>
    </CardContainer>
  );
}
