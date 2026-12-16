import { createContext, useCallback, useContext, useState } from 'react';
import { DocumentId } from '../dto';
import { Callback, formatBytes } from '../utils/index';
import { useAsyncAction } from '../utils/hooks';
import { uploadAssets } from '../utils/network';
import { Dialog } from './Dialog';
import { Button } from './Button';
import { QueryError } from './QueryError';
import { ImageFilePreview } from './ImageFilePreview';

type ImageUploadRequest = {
  file: File;
  actionLabel: string;
  confirmDismissDuringUpload?: boolean;
  onUploaded: (id: DocumentId) => void;
};

/** Request a shared upload dialog and handle the asset ID at the paste destination. */
export type RequestImageUpload = (request: ImageUploadRequest) => void;

const ImageUploadContext = createContext<RequestImageUpload | null>(null);

/** Host one image upload dialog for the paste targets in this workspace. */
export function ImageUploadProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<ImageUploadRequest | null>(null);
  const requestUpload = useCallback<RequestImageUpload>((request) => {
    setPending((current) => current ?? request);
  }, []);

  return (
    <ImageUploadContext.Provider value={requestUpload}>
      {children}
      {pending && (
        <ImageUploadDialog
          {...pending}
          onUploaded={(id) => {
            setPending((current) => (current === pending ? null : current));
            pending.onUploaded(id);
          }}
          onCancel={() => {
            setPending(null);
          }}
        />
      )}
    </ImageUploadContext.Provider>
  );
}

/** Return the workspace upload capability when the caller is hosted in a workspace. */
export function useRequestImageUpload() {
  return useContext(ImageUploadContext);
}

function ImageUploadDialog({
  file,
  actionLabel,
  confirmDismissDuringUpload,
  onUploaded,
  onCancel,
}: ImageUploadRequest & { onCancel: Callback }) {
  const { error, inProgress, run } = useAsyncAction(
    async (abortSignal) => {
      const result = await uploadAssets([file], abortSignal);
      if (result.error) {
        throw new Error(result.error);
      }

      return result.ids[0]!;
    },
    { onSuccess: onUploaded },
  );

  const onHide = () => {
    if (
      !inProgress ||
      (confirmDismissDuringUpload && window.confirm('Image upload is in progress. Are you sure?'))
    ) {
      onCancel();
    }
  };

  const buttons = (
    <Button type="button" variant="primary" busy={inProgress} onClick={run}>
      {actionLabel}
    </Button>
  );

  return (
    <Dialog onHide={onHide} title="Upload an image" buttons={buttons}>
      <div className="flex justify-between mb-2">
        <div className="font-mono">
          {file.name} [{file.type}] <span className="text-gray-500">{formatBytes(file.size)}</span>
        </div>
      </div>

      <ImageFilePreview file={file} />

      {error && <QueryError error={error} />}
    </Dialog>
  );
}
