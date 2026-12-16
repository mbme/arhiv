import { useState } from 'react';
import { useClipboardPasteHandler } from '../utils/hooks';
import { ImageUploadDialog } from '../components/ImageUploadDialog';
import { useAppController } from '../controller';
import { CardsController } from './CardsController';

const MAX_PASTED_IMAGE_BYTES = 20 * 1024 * 1024;

function imageFileFromDataUrl(text: string): File | undefined {
  const match = /^data:image\/([a-z0-9][a-z0-9!#$&^_.+-]*)(;base64)?,/i.exec(text);
  if (!match) {
    return;
  }

  const format = match[1]!.toLowerCase();
  const base64 = Boolean(match[2]);
  const payload = text.slice(match[0].length);
  const maxEncodedLength = base64
    ? 4 * Math.ceil(MAX_PASTED_IMAGE_BYTES / 3)
    : 3 * MAX_PASTED_IMAGE_BYTES;
  if (!payload || payload.length > maxEncodedLength) {
    return;
  }

  let binary: string;
  try {
    if (base64) {
      const encoded = decodeURIComponent(payload);
      if (/\s/.test(encoded)) {
        return;
      }
      binary = atob(encoded);
    } else {
      if (/(?:%(?![\da-f]{2})|[^\x21-\x7e]|#)/i.test(payload)) {
        return;
      }
      // Percent escapes represent bytes, not necessarily UTF-8 text.
      binary = payload.replace(/%([\da-f]{2})/gi, (_, hex: string) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
      );
    }
  } catch {
    return;
  }

  if (!binary.length || binary.length > MAX_PASTED_IMAGE_BYTES) {
    return;
  }

  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  const extension = format === 'jpeg' ? 'jpg' : format === 'svg+xml' ? 'svg' : format;
  return new File([bytes], `pasted-image.${extension}`, {
    type: `image/${format}`,
  });
}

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

    const file = imageFileFromDataUrl(data.getData('text/plain').trim());
    if (file) {
      setUpload({ file, target: workspace.$active.value.controller });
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
