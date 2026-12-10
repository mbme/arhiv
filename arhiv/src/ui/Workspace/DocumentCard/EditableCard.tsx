import { useEffect, useState, type PropsWithChildren } from 'react';
import { DocumentDTO } from '../../dto';
import { dispatchDocumentChangeEvent } from '../../documentChanges';
import { useUnsavedChangesWarning } from '../../utils/hooks';
import { rpc } from '../../utils/network';
import { Button } from '../../components/Button';
import { DropdownMenu, DropdownOptions } from '../../components/DropdownMenu';
import { CardContainer } from '../CardContainer';
import { useIsFormDirty } from '../../components/Form/Form';
import { ProgressLocker } from '../../components/ProgressLocker';
import { useCardLock } from '../CardsController';
import { EraseDocumentConfirmationDialog } from '../DocumentEditor/EraseDocumentConfirmationDialog';
import { DocumentViewerHead } from './DocumentViewerHead';
import { DocumentEditor } from '../DocumentEditor/DocumentEditor';
import { useLockDocument } from './useLockDocument';
import { LockError } from './LockError';
import { DocumentTitle } from './DocumentTitle';
import { CONFLICT_INDICATOR, STAGED_INDICATOR } from './Indicators';

/** Viewer data and actions supplied by each editable card route. */
export type EditableCardProps = {
  document: DocumentDTO;
  isUpdating: boolean;
  readError: Error | null;
  options: DropdownOptions;
  otherDraft: boolean;
};

/** Owns the draft and save lifecycle for a document or asset viewer. */
export function EditableCard({
  document,
  isUpdating,
  readError,
  options,
  otherDraft,
  children,
}: PropsWithChildren<EditableCardProps>) {
  const [showEraseConfirmation, setShowEraseConfirmation] = useState(false);

  const [form, setForm] = useState<HTMLFormElement | null>(null);
  const isDirty = useIsFormDirty(form);

  useUnsavedChangesWarning(isDirty);
  useCardLock(isDirty);

  const { lockKey, lockError, resetLockError } = useLockDocument(
    document.id,
    isDirty && !otherDraft,
  );

  useEffect(() => {
    if (form && lockError) {
      form.reset();
    }
  }, [form, lockError]);

  return (
    <CardContainer
      skipBack={isDirty}
      leftToolbar={
        <>
          <DropdownMenu
            icon="dots-horizontal"
            align="bottom-left"
            options={[
              ...options,
              {
                text: `Erase ${document.documentType}`,
                icon: 'erase-document',
                alarming: true,
                disabled: otherDraft,
                onClick: () => {
                  setShowEraseConfirmation(true);
                },
              },
            ]}
          />

          {document.isStaged && STAGED_INDICATOR}
          {document.hasConflict && CONFLICT_INDICATOR}
        </>
      }
      title={document.title}
      documentType={document.documentType}
      toolbarTitle={<DocumentTitle documentType={document.documentType} title={document.title} />}
      showTitleOnScroll
      readError={readError}
      rightToolbar={
        isDirty && (
          <>
            <Button
              variant="simple"
              onClick={() => {
                form?.reset();
              }}
            >
              Cancel
            </Button>

            <Button
              variant="primary"
              onClick={() => {
                form?.requestSubmit();
              }}
            >
              Save
            </Button>
          </>
        )
      }
      skipClose={isDirty}
    >
      {isUpdating && <ProgressLocker />}

      <DocumentViewerHead
        documentType={document.documentType}
        updatedAt={document.updatedAt}
        backrefs={document.backrefs}
        snapshotsCount={document.snapshotsCount}
      />

      {Boolean(lockError) && (
        <LockError
          error={lockError}
          documentId={document.id}
          documentType={document.documentType}
          onForceUnlock={resetLockError}
        />
      )}

      {children}

      {otherDraft && (
        <p className="mb-4 var-placeholder-color">
          This document has an unfinished edit in another card.
        </p>
      )}
      <DocumentEditor
        key={document.updatedAt} // force form fields to use fresh values from the document after save
        formRef={setForm}
        readonlyOverride={lockError || otherDraft ? true : undefined}
        documentType={document.documentType}
        data={document.data}
        collections={document.collections.map((item) => item.id)}
        onSubmit={async (data, collections) => {
          if (!lockKey) {
            throw new Error('lock key is missing');
          }

          const submitResult = await rpc({
            typeName: 'SaveDocument',
            lockKey,
            id: document.id,
            data,
            collections,
          });

          if (submitResult.errors) {
            return submitResult.errors;
          }

          dispatchDocumentChangeEvent([
            document.id,
            ...document.collections.map(({ id }) => id),
            ...collections,
          ]);
        }}
      />

      {showEraseConfirmation && (
        <EraseDocumentConfirmationDialog
          documentId={document.id}
          documentType={document.documentType}
          title={document.title}
          onCancel={() => {
            setShowEraseConfirmation(false);
          }}
        />
      )}
    </CardContainer>
  );
}
