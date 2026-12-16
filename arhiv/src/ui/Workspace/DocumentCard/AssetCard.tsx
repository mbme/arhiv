import { AssetPreview, getPreviewType } from '../../components/AssetPreview';
import { CopyImageButton } from '../../components/CopyImageButton';
import { DownloadLink } from '../../components/Link';
import { getAssetUrl } from '../../utils/network';
import { EditableCard, type EditableCardProps } from './EditableCard';

/** Add the preview and file actions to the editable attachment card. */
export function AssetCard({ document, ...props }: EditableCardProps) {
  const previewType = getPreviewType(document.documentType, document.data);
  const assetUrl = getAssetUrl(document.id);

  return (
    <EditableCard {...props} document={document}>
      {previewType && (
        <div className="mb-8 empty:hidden">
          <AssetPreview assetId={document.id} data={document.data} />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
        {previewType === 'image' && <CopyImageButton key={assetUrl} assetUrl={assetUrl} />}
        <DownloadLink
          url={assetUrl}
          fileName={document.data['filename'] as string}
          title="Download file"
        />
      </div>
    </EditableCard>
  );
}
