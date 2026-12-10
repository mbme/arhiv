import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cx, NominalType } from '../../utils/index';
import { documentBatchQuery } from '../../queries/documentQueries';
import { ASSET_DOCUMENT_TYPE, DocumentId, DocumentType } from '../../dto';
import { Ref as RefComponent } from '../Ref';
import { DocumentPicker } from '../DocumentPicker';
import { Link } from '../Link';
import { Button, IconButton } from '../Button';
import { HTMLVFormFieldElement, FormField } from './FormField';
import { AssetPreviewBlock, canPreview } from '../AssetPreview';
import { AssetUrlDialog } from '../AssetUrlDialog';
import { QueryError } from '../QueryError';

type AssetUrl = NominalType<string, 'AssetUrl'>;

export type Ref = DocumentId | AssetUrl;

const isAssetUrl = (value: Ref): value is AssetUrl =>
  value.startsWith('http://') || value.startsWith('https://');

const isDocumentId = (value: Ref): value is DocumentId => !isAssetUrl(value);

function normalizeRefs(defaultValue: Ref | Ref[] | undefined | null): Array<DocumentId | AssetUrl> {
  if (!defaultValue) {
    return [];
  }

  if (Array.isArray(defaultValue)) {
    return defaultValue;
  }

  return [defaultValue];
}

type Props = {
  id?: string;
  className?: string;
  documentTypes: DocumentType[];
  defaultValue?: Ref | Ref[];
  name: string;
  multiple?: boolean;
  readonly?: boolean;
  required?: boolean;
  disabled?: boolean;
};

export function RefInput({
  id,
  className,
  documentTypes,
  defaultValue: defaultValueRaw,
  name,
  multiple = false,
  readonly = false,
  required = false,
  disabled = false,
}: Props) {
  const fieldRef = useRef<HTMLVFormFieldElement<Ref | Ref[]>>(null);

  const defaultValue = normalizeRefs(defaultValueRaw);

  const [refs, setRefs] = useState(defaultValue);

  const [showDocumentPicker, setShowDocumentPicker] = useState(false);
  const [showUrlPicker, setShowUrlPicker] = useState(false);

  const updateRefs = (newRefs: Ref[], triggerChange: boolean) => {
    if (newRefs.length > 1 && !multiple) {
      return;
    }

    const el = fieldRef.current;
    if (!el) {
      throw new Error('v-form-field element is missing');
    }

    const value = multiple ? newRefs : (newRefs[0] ?? null);
    if (triggerChange) {
      el.inputValue(value);
    } else {
      el.value = value;
    }

    setRefs(newRefs);
  };

  const { data, error, isFetching } = useQuery(documentBatchQuery(refs.filter(isDocumentId)));

  const canAdd = refs.length === 0 || multiple;
  const canAddUrls = documentTypes.includes(ASSET_DOCUMENT_TYPE) && canAdd;

  return (
    <FormField
      innerRef={fieldRef}
      id={id}
      className={cx('inline-block break-all border-none', className, {
        'w-full': multiple,
        'inline-flex justify-around': refs.length === 0,
      })}
      name={name}
      defaultValue={defaultValueRaw}
      disabled={disabled}
      required={required}
      onReset={() => {
        updateRefs(defaultValue, false);
      }}
    >
      {showDocumentPicker && (
        <DocumentPicker
          documentTypes={documentTypes}
          onSelected={({ id }) => {
            if (!refs.includes(id)) {
              updateRefs([...refs, id], true);
            }
            setShowDocumentPicker(false);
          }}
          onCancel={() => {
            setShowDocumentPicker(false);
          }}
        />
      )}

      {error && <QueryError error={error} />}
      {data?.documents.map((item) => (
        <div key={item.id}>
          <div className="flex items-center gap-4">
            <RefComponent
              documentId={item.id}
              documentType={item.documentType}
              documentTitle={item.title}
            />

            {!readonly && !disabled && (
              <IconButton
                icon="x"
                size="sm"
                onClick={() => {
                  updateRefs(
                    refs.filter((ref) => ref !== item.id),
                    true,
                  );
                }}
              />
            )}
          </div>

          {canPreview(item.documentType, item.data) && (
            <AssetPreviewBlock documentId={item.id} data={item.data} />
          )}
        </div>
      ))}

      {canAdd && (
        <Button
          variant="text"
          onClick={() => {
            setShowDocumentPicker(true);
          }}
          disabled={readonly || disabled}
          busy={isFetching}
          leadingIcon="eye"
        >
          Pick {documentTypes.join(', ')}
        </Button>
      )}

      {showUrlPicker && (
        <AssetUrlDialog
          onConfirm={(urlRaw) => {
            const url = urlRaw as AssetUrl;

            if (!refs.includes(url)) {
              updateRefs([...refs, url], true);
            }
            setShowUrlPicker(false);
          }}
          onCancel={() => {
            setShowUrlPicker(false);
          }}
        />
      )}

      {refs.filter(isAssetUrl).map((assetUrl) => (
        <div key={assetUrl}>
          <div className="flex items-center gap-4">
            <Link url={assetUrl}>{assetUrl}</Link>

            {!readonly && !disabled && (
              <IconButton
                icon="x"
                size="sm"
                onClick={() => {
                  updateRefs(
                    refs.filter((item) => item !== assetUrl),
                    true,
                  );
                }}
              />
            )}
          </div>
        </div>
      ))}

      {canAddUrls && (
        <Button
          variant="text"
          onClick={() => {
            setShowUrlPicker(true);
          }}
          disabled={readonly || disabled}
          busy={isFetching}
          leadingIcon="link"
        >
          Add url
        </Button>
      )}
    </FormField>
  );
}
