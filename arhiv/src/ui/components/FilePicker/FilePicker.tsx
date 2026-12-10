import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FileEntry } from '../../dto';
import { rpc } from '../../utils/network';
import { Icon } from '../Icon';
import { QueryError } from '../QueryError';
import { FilePickerEntry } from './FilePickerEntry';
import { FilePickerHead } from './FilePickerHead';

type Props = {
  onFileSelected: (file: FileEntry) => void;
};
export function FilePicker({ onFileSelected }: Props) {
  const [showHidden, setShowHidden] = useState(false);
  const [dir, setDir] = useState<string>();

  const {
    data: listing,
    error,
    isFetching,
  } = useQuery({
    queryKey: ['localDirectory', { dir, showHidden }],
    queryFn: ({ signal }) => rpc({ typeName: 'ListDir', dir, showHidden }, signal),
    placeholderData: keepPreviousData,
  });
  const data = error ? undefined : listing;

  return (
    <div>
      <div className="flex justify-between mb-6 mx-4">
        <FilePickerHead dir={data?.dir ?? dir} entries={data?.entries} />

        <form
          onSubmit={(e) => {
            e.preventDefault();
          }}
        >
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              name="show_hidden"
              type="checkbox"
              checked={showHidden}
              onChange={() => {
                setShowHidden(!showHidden);
              }}
            />
            Show hidden
          </label>
        </form>
      </div>

      {error && <QueryError error={error} />}

      {isFetching && <Icon variant="spinner" className="mb-8" />}

      {data?.entries.map((entry) => (
        <FilePickerEntry
          key={entry.name}
          entry={entry}
          onClick={() => {
            if (entry.typeName === 'Dir') {
              setDir(entry.path);
            }

            if (entry.typeName === 'File') {
              onFileSelected(entry);
            }
          }}
        />
      ))}
    </div>
  );
}
