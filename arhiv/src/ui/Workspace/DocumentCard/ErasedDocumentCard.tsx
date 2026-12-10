import { DocumentDTO } from '../../dto';
import { CardContainer } from '../CardContainer';
import { ProgressLocker } from '../../components/ProgressLocker';
import { DocumentViewerHead } from './DocumentViewerHead';
import { CONFLICT_INDICATOR, STAGED_INDICATOR } from './Indicators';

type Props = {
  document: DocumentDTO;
  isUpdating: boolean;
  readError: Error | null;
};

export function ErasedDocumentCard({ document, isUpdating, readError }: Props) {
  return (
    <CardContainer
      leftToolbar={
        <>
          {document.isStaged && STAGED_INDICATOR}
          {document.hasConflict && CONFLICT_INDICATOR}
        </>
      }
      title="ERASED DOCUMENT"
      documentType={document.documentType}
      readError={readError}
    >
      {isUpdating && <ProgressLocker />}

      <DocumentViewerHead
        id={document.id}
        documentType={document.documentType}
        updatedAt={document.updatedAt}
        backrefs={document.backrefs}
        snapshotsCount={document.snapshotsCount}
      />

      <img
        src={`${window.CONFIG.basePath}/nothing-to-see-here.jpg`}
        alt="funny picture for the erased document"
        className="my-16 mx-auto"
      />
    </CardContainer>
  );
}
