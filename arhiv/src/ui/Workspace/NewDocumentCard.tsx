import { useState } from 'react';
import { EMPTY_DATA } from '../dto';
import { dispatchDocumentChangeEvent } from '../documentChanges';
import { rpc } from '../utils/network';
import { Button } from '../components/Button';
import { useIsFormDirty } from '../components/Form/Form';
import { useUnsavedChangesWarning } from '../utils/hooks';
import { Card, useCardContext, useCardLock } from './CardsController';
import { CardContainer } from './CardContainer';
import { DocumentEditor } from './DocumentEditor/DocumentEditor';

type NewDocumentCard = Extract<Card, { variant: 'new-document' }>;

export function NewDocumentCard() {
  const { card, controller } = useCardContext<NewDocumentCard>();

  const documentType = card.documentType;

  const [form, setForm] = useState<HTMLFormElement | null>(null);
  const isDirty = useIsFormDirty(form);
  useCardLock(isDirty);
  useUnsavedChangesWarning(isDirty);

  const onCancel = () => {
    controller.close(card.id);
  };

  return (
    <CardContainer
      title={`New ${documentType || 'document'}`}
      documentType={documentType}
      rightToolbar={
        <>
          <Button variant="simple" onClick={onCancel}>
            Cancel
          </Button>

          <Button
            variant="primary"
            disabled={!documentType}
            onClick={() => {
              form?.requestSubmit();
            }}
          >
            Create
          </Button>
        </>
      }
      skipClose
    >
      <DocumentEditor
        key={documentType}
        autofocus
        formRef={setForm}
        readonlyOverride={false}
        documentType={documentType}
        data={card.data ?? EMPTY_DATA}
        collections={card.collections ?? []}
        onSubmit={async (data, collections) => {
          const submitResult = await rpc({
            typeName: 'CreateDocument',
            documentType,
            data,
            collections,
          });

          if (submitResult.errors) {
            return submitResult.errors;
          }

          const id = submitResult.id!;
          controller.unlockCard(card.id);
          controller.replace(card.id, {
            variant: 'document',
            documentId: id,
          });
          dispatchDocumentChangeEvent([id, ...collections]);
        }}
      />
    </CardContainer>
  );
}
