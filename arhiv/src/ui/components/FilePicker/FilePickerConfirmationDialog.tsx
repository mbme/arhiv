import { useState } from 'react';
import { DocumentId } from '../../dto';
import { dispatchDocumentChangeEvent } from '../../documentChanges';
import { Callback, formatBytes } from '../../utils/index';
import { useAsyncAction } from '../../utils/hooks';
import { rpc } from '../../utils/network';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { QueryError } from '../QueryError';

type Props = {
  filePath: string;
  size: number;
  onAssetCreated: (id: DocumentId) => void;
  onCancel: Callback;
};
export function FilePickerConfirmationDialog({ filePath, size, onAssetCreated, onCancel }: Props) {
  const [removeFile, setRemoveFile] = useState(false);

  const { error, inProgress, run } = useAsyncAction(async (abortSignal) => {
    const { id } = await rpc({ typeName: 'CreateAsset', filePath, removeFile }, abortSignal);
    dispatchDocumentChangeEvent([id]);
    onAssetCreated(id);
  });

  const onHide = () => {
    if (!inProgress) {
      onCancel();
    }
  };

  const buttons = (
    <>
      <Button variant="simple" onClick={onCancel} disabled={inProgress}>
        Cancel
      </Button>

      <Button variant="primary" busy={inProgress} onClick={run}>
        Create asset
      </Button>
    </>
  );

  return (
    <Dialog onHide={onHide} title="Create asset" buttons={buttons}>
      <div className="mb-6">
        Do you really want to create asset from the file <code>{filePath}</code> of size{' '}
        <b>{formatBytes(size)}</b>?
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
        }}
      >
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            name="remove_file"
            type="checkbox"
            checked={removeFile}
            onChange={() => {
              setRemoveFile(!removeFile);
            }}
          />
          Remove original file
        </label>
      </form>

      {error && <QueryError error={error} />}
    </Dialog>
  );
}
