import { useContext, useState } from 'react';
import { DocumentData, DocumentId, DocumentType } from '../dto';
import { isAsset } from '../utils/schema';
import { isAudio, isImage } from '../utils/index';
import { getAssetUrl, getScaledImageUrl } from '../utils/network';
import { Button } from './Button';
import { AudioPlayer } from './AudioPlayer/AudioPlayer';
import { RefClickHandlerContext } from './Ref';
import { Dialog } from './Dialog';
import { CopyImageButton } from './CopyImageButton';

type AssetPreviewBlockProps = {
  documentId: DocumentId;
  data: DocumentData;
  description?: string;
};
export function AssetPreviewBlock({ documentId, data, description }: AssetPreviewBlockProps) {
  const refClickHandler = useContext(RefClickHandlerContext);

  return (
    <span className="block w-full group">
      <span className="flex space-between items-center">
        <span className="text-blue-900 pointer font-serif pl-1">{description}</span>

        <Button
          variant="text"
          onClick={() => {
            refClickHandler(documentId);
          }}
          className="ml-auto text-sm transition hoverable:invisible hoverable:opacity-0 group-hover:visible group-hover:opacity-100"
          trailingIcon="link-arrow"
          size="sm"
        >
          open
        </Button>
      </span>

      <AssetPreview assetId={documentId} data={data} />
    </span>
  );
}

type AssetPreviewProps = {
  assetId: DocumentId;
  data: DocumentData;
};
/** Preview the asset without blocking access to the file when an image fails to load. */
export function AssetPreview({ assetId, data }: AssetPreviewProps) {
  const mediaType = data['media_type'] as string;
  const assetUrl = getAssetUrl(assetId);

  if (isImage(mediaType)) {
    const previewUrl = getImageUrl(assetId, data['size'] as number);
    return (
      <ImageAssetPreview
        key={previewUrl}
        previewUrl={previewUrl}
        assetUrl={assetUrl}
        filename={data['filename'] as string}
      />
    );
  }

  if (isAudio(mediaType)) {
    return <AudioPlayer url={assetUrl} title="" artist="" />;
  }

  return null;
}

function ImageAssetPreview({
  previewUrl,
  assetUrl,
  filename,
}: {
  previewUrl: string;
  assetUrl: string;
  filename: string;
}) {
  const [src, setSrc] = useState<string | null>(previewUrl);
  const [showImageModal, setShowImageModal] = useState(false);

  if (!src) {
    return (
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
        <span className="var-placeholder-color">Preview unavailable</span>
        <span className="break-anywhere">{filename}</span>
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        className="block mx-auto cursor-pointer"
        aria-label="Open full-size image"
        aria-haspopup="dialog"
        onClick={() => {
          setShowImageModal(true);
        }}
      >
        <img
          key={src}
          src={src}
          alt=""
          decoding="async"
          className="max-h-96"
          onError={() => {
            setSrc(src === assetUrl ? null : assetUrl);
          }}
        />
      </button>
      {showImageModal && (
        <Dialog
          className="w-fit max-w-full"
          title={filename}
          buttons={<CopyImageButton assetUrl={assetUrl} />}
          onHide={() => {
            setShowImageModal(false);
          }}
        >
          <img className="max-w-full mx-auto" src={assetUrl} alt="" />
        </Dialog>
      )}
    </>
  );
}

export function getImageUrl(assetId: DocumentId, size: number): string {
  const assetUrl = getAssetUrl(assetId);
  const compressedImage = getScaledImageUrl(assetId, 600, 500);

  return size < 1_000_000 ? assetUrl : compressedImage;
}

export function getPreviewType(
  documentType: DocumentType,
  data: DocumentData,
): 'image' | 'audio' | null {
  if (!isAsset(documentType)) {
    return null;
  }

  const mediaType = data['media_type'] as string;

  if (isImage(mediaType)) {
    return 'image';
  }

  if (isAudio(mediaType)) {
    return 'audio';
  }

  return null;
}

export function canPreview(documentType: DocumentType, data: DocumentData): boolean {
  return getPreviewType(documentType, data) !== null;
}
