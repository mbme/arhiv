import { useEffect, useState } from 'react';
import { DocumentId } from '../dto';
import { getQueryParam } from '../utils/index';
import { useScrollRestoration, useSignal } from '../utils/hooks';
import { useAppController } from '../controller';
import { SuspenseCacheProvider } from '../components/SuspenseCacheProvider';
import { RefClickHandlerContext } from '../components/Ref';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { QueryError } from '../components/QueryError';
import { Card, CardContextProvider, throwBadCardVariant } from './controller';
import { RegisterCardTarget, useOpenCards } from './cardTargets';
import { CatalogCard } from './CatalogCard';
import { NewDocumentCard } from './NewDocumentCard';
import { DocumentCardContainer } from './DocumentCard';
import { StatusCard } from './StatusCard';
import { WorkspaceHeader } from './WorkspaceHeader/WorkspaceHeader';
import { ImagePasteHandler } from './ImagePasteHandler';
import { CardContainer } from './CardContainer';
import { useScrapedDataPasteHandler } from './useScrapedDataPasteHandler';
import { DocumentsListCard } from './DocumentsListCard';

export function Workspace() {
  const [wrapperEl, setWrapperEl] = useState<HTMLElement | null>(null);
  useScrollRestoration(wrapperEl, 'workspace-scroll');

  useScrapedDataPasteHandler((items) => {
    for (const item of items) {
      app.workspace.newDocument(item.documentType, item.data);
    }
  });

  const app = useAppController();
  const cards = useSignal(app.workspace.$cards);
  const { openCards, register } = useOpenCards(cards);

  useEffect(() => {
    const documentId = getQueryParam('id');

    if (documentId) {
      app.workspace.openDocument(documentId as DocumentId, true);
    }
  }, [app]);

  return (
    <RefClickHandlerContext.Provider value={app.workspace.openDocument}>
      <RegisterCardTarget.Provider value={register}>
        <div className="workspace-cards" ref={setWrapperEl}>
          <WorkspaceHeader workspace={wrapperEl} openCards={openCards} />

          {cards.map((card) => (
            <CardContextProvider key={card.id} card={card}>
              <SuspenseCacheProvider cacheId={card.id}>
                <ErrorBoundary renderError={renderError}>{renderCard(card)}</ErrorBoundary>
              </SuspenseCacheProvider>
            </CardContextProvider>
          ))}
        </div>
      </RegisterCardTarget.Provider>

      <ImagePasteHandler
        onSuccess={(documentId) => {
          app.workspace.openDocument(documentId);
        }}
      />
    </RefClickHandlerContext.Provider>
  );
}

function renderCard(card: Card) {
  switch (card.variant) {
    case 'catalog':
      return <CatalogCard />;

    case 'new-document':
      return <NewDocumentCard />;

    case 'document':
      return <DocumentCardContainer />;

    case 'status':
      return <StatusCard />;

    case 'documents-list':
      return <DocumentsListCard />;
  }

  throwBadCardVariant(card);
}

const renderError = (error: unknown) => (
  <CardContainer>
    <QueryError error={error} />
  </CardContainer>
);
