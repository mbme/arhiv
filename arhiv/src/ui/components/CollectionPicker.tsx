import { useState } from 'react';
import { ensure } from '../utils/index';
import { DocumentId, DocumentType } from '../dto';
import { useSuspenseQuery } from '../utils/suspense';
import { DocumentPicker } from './DocumentPicker';
import { Button, IconButton } from './Button';
import { Ref } from './Ref';

type Props = {
  ids: DocumentId[];
  onChange: (newIds: DocumentId[]) => void;
  collectionTypes: DocumentType[];
  readonly?: boolean;
};
export function CollectionPicker({ collectionTypes, ids, onChange, readonly }: Props) {
  ensure(collectionTypes.length > 0, 'collectionTypes must not be empty');

  const [showPicker, setShowPicker] = useState(false);

  const { value, isUpdating } = useSuspenseQuery({
    typeName: 'GetDocuments',
    ids,
  });

  return (
    <>
      {showPicker && !readonly && (
        <DocumentPicker
          documentTypes={collectionTypes}
          onSelected={({ id }) => {
            if (!ids.includes(id)) {
              onChange([...ids, id]);
            }
            setShowPicker(false);
          }}
          onCancel={() => {
            setShowPicker(false);
          }}
        />
      )}

      {value.documents.map((item) => (
        <div key={item.id} className="flex items-center gap-4">
          <Ref documentId={item.id} documentType={item.documentType} documentTitle={item.title} />

          {!readonly && (
            <IconButton
              icon="x"
              size="sm"
              onClick={() => {
                onChange(ids.filter((id) => id !== item.id));
              }}
            />
          )}
        </div>
      ))}

      {!readonly && (
        <Button
          variant="text"
          onClick={() => {
            setShowPicker(true);
          }}
          busy={isUpdating}
        >
          Pick {collectionTypes.join(', ')}...
        </Button>
      )}
    </>
  );
}
