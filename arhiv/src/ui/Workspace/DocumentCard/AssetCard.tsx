import { AssetPreview, canPreview } from '../../components/AssetPreview';
import { DownloadLink } from '../../components/Link';
import { getAssetUrl } from '../../utils/network';
import { EditableCard, type EditableCardProps } from './EditableCard';

/** Add the asset preview and original file download to the editable viewer. */
export function AssetCard({ document, ...props }: EditableCardProps) {
  return (
    <EditableCard {...props} document={document}>
      {canPreview(document.documentType, document.data) && (
        <div className="mb-8 empty:hidden">
          <AssetPreview assetId={document.id} data={document.data} />
        </div>
      )}
      <DownloadLink
        url={getAssetUrl(document.id)}
        fileName={document.data['filename'] as string}
        title="Download file"
        className="justify-self-end"
      />
    </EditableCard>
  );
}
