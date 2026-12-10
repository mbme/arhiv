import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ensure } from '../utils/index';
import { DocumentId, DocumentType } from '../dto';
import { documentBatchQuery } from '../queries/documentQueries';
import { DocumentPicker } from './DocumentPicker';
import { Button, IconButton } from './Button';
import { Ref } from './Ref';
import { QueryError } from './QueryError';

type Props = {
  ids: DocumentId[];
  onChange: (newIds: DocumentId[]) => void;
  collectionTypes: DocumentType[];
  readonly?: boolean;
};
export function CollectionPicker({ collectionTypes, ids, onChange, readonly }: Props) {
  ensure(collectionTypes.length > 0, 'collectionTypes must not be empty');

  const [showPicker, setShowPicker] = useState(false);

  const { data, error, isFetching } = useQuery(documentBatchQuery(ids));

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

      {error && <QueryError error={error} />}
      {data?.documents.map((item) => (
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
          busy={isFetching}
        >
          Pick {collectionTypes.join(', ')}...
        </Button>
      )}
    </>
  );
}
