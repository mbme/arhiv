import { useState } from 'react';
import { useClipboardPasteHandler } from '../utils/hooks';
import { ImageUploadDialog } from '../components/ImageUploadDialog';
import { useAppController } from '../controller';
import { CardsController } from './CardsController';

export function ImagePasteHandler() {
  const { workspace } = useAppController();
  const [upload, setUpload] = useState<{ file: File; target: CardsController } | null>(null);

  // TODO: handle drop events https://www.smashingmagazine.com/2018/01/drag-drop-file-uploader-vanilla-js/
  // TODO: upload multiple files
  useClipboardPasteHandler((data) => {
    for (const item of data.items) {
      const file = item.type.includes('image/') && item.getAsFile();
      if (file) {
        setUpload({ file, target: workspace.$active.value.controller });
        return;
      }
    }
  });

  if (!upload) {
    return null;
  }

  return (
    <ImageUploadDialog
      file={upload.file}
      onSuccess={(documentId) => {
        setUpload(null);
        upload.target.openDocument(documentId);
      }}
      onCancel={() => {
        setUpload(null);
      }}
    />
  );
}
