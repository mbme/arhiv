import { useMemo, useState } from 'react';
import { computed } from '@preact/signals-core';
import { useQuery } from '@tanstack/react-query';
import { documentQuery } from '../../queries/documentQueries';
import { isAsset, isErasedDocument, isProject } from '../../utils/schema';
import { copyTextToClipbard } from '../../utils/index';
import { TASK_DOCUMENT_TYPE } from '../../dto';
import { Card, useCardContext } from '../CardsController';
import { CardContainer } from '../CardContainer';
import { useAppController } from '../../controller';
import { useSignal } from '../../utils/hooks';
import { DropdownOptions } from '../../components/DropdownMenu';
import { Button } from '../../components/Button';
import { showToast } from '../../components/Toaster';
import { DocumentCard } from './DocumentCard';
import { ErasedDocumentCard } from './ErasedDocumentCard';
import { AssetCard } from './AssetCard';
import { ProjectCard } from './ProjectCard';

type DocumentCard = Extract<Card, { variant: 'document' }>;

export function DocumentCardContainer() {
  const { card, controller } = useCardContext<DocumentCard>();
  const { workspace } = useAppController();
  const otherDraft = useSignal(
    useMemo(
      () => computed(() => workspace.hasOtherDraft(card.documentId, card.id)),
      [workspace, card.documentId, card.id],
    ),
  );

  const {
    data: document,
    isFetching,
    isFetchedAfterMount,
    isSuccess,
    error,
    refetch,
  } = useQuery(documentQuery(card.documentId));
  const [hasLoaded, setHasLoaded] = useState(false);
  // A fresh read can start an editor; later failures must leave its draft mounted.
  if (!hasLoaded && isFetchedAfterMount && isSuccess) {
    setHasLoaded(true);
  }

  if (!hasLoaded || !document) {
    if (isFetching || !error) {
      return <CardContainer title="Document" pending />;
    }

    return (
      <CardContainer title="Document" readError={error}>
        <Button
          variant="simple"
          onClick={() => {
            void refetch();
          }}
        >
          Retry
        </Button>
      </CardContainer>
    );
  }

  const readState = { isUpdating: isFetching, readError: error };
  const documentActions: DropdownOptions = [
    {
      text: `ID ${document.id}`,
      icon: 'clipboard',
      onClick: () => {
        void copyTextToClipbard(document.id).then(() => {
          showToast({
            level: 'info',
            message: 'Copied document id to clipboard!',
          });
        });
      },
    },
  ];

  if (card.forceEditor) {
    return (
      <DocumentCard
        document={document}
        {...readState}
        options={documentActions}
        otherDraft={otherDraft}
      />
    );
  }

  if (isErasedDocument(document.documentType)) {
    return <ErasedDocumentCard document={document} {...readState} />;
  }

  if (isAsset(document.documentType)) {
    return (
      <AssetCard
        document={document}
        {...readState}
        options={documentActions}
        otherDraft={otherDraft}
      />
    );
  }

  if (isProject(document.documentType)) {
    return (
      <ProjectCard
        document={document}
        {...readState}
        onForceEditor={() => {
          controller.pushStack(card.id, {
            variant: 'document',
            documentId: card.documentId,
            forceEditor: true,
          });
        }}
        onAddTask={() => {
          controller.newDocument(TASK_DOCUMENT_TYPE, undefined, [card.documentId]);
        }}
        options={documentActions}
      />
    );
  }

  return (
    <DocumentCard
      document={document}
      {...readState}
      options={documentActions}
      otherDraft={otherDraft}
    />
  );
}
