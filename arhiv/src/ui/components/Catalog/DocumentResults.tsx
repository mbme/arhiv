import { useState } from 'react';
import type { DocumentData, DocumentId, DocumentListPage, DocumentType } from '../../dto';
import { cx } from '../../utils/index';
import type { JSXChildren } from '../../utils/jsx';
import { getScaledImageUrl } from '../../utils/network';
import { formatDocumentType } from '../../utils/schema';
import { useSelectionManager } from '../../utils/selection-manager';
import { DateTime } from '../DateTime';
import { DocumentIcon } from '../DocumentIcon';
import { QueryError } from '../QueryError';
import { CatalogItemBadges } from './CatalogItemBadges';
import { Pagination } from './Pagination';

/** Selected document fields used by pickers and views. */
export type DocumentInfo = {
  id: DocumentId;
  documentType: DocumentType;
  data: DocumentData;
};

function CatalogCover({ cover, documentType }: { cover?: DocumentId; documentType: DocumentType }) {
  const [failed, setFailed] = useState(false);

  return cover && !failed ? (
    <img
      src={getScaledImageUrl(cover, 64, 80)}
      alt="cover"
      className="pl-2"
      onError={() => {
        setFailed(true);
      }}
    />
  ) : (
    <DocumentIcon documentType={documentType} className="w-auto h-auto text-zinc-500" />
  );
}

type DocumentResultsProps = {
  className?: string;
  children?: JSXChildren;
  results: { data: DocumentListPage | undefined; error: Error | null };
  emptyMessage: string;
  page: number;
  onPageChange: (page: number) => void;
  onDocumentSelected: (info: DocumentInfo) => void;
};

/** Renders a selectable page; optional controls share its keyboard selection scope. */
export function DocumentResults({
  className,
  children,
  results: { data, error },
  emptyMessage,
  page,
  onPageChange,
  onDocumentSelected,
}: DocumentResultsProps) {
  const { setRootEl } = useSelectionManager([data]);

  return (
    <div ref={setRootEl} className={className}>
      {children}
      {error && <QueryError error={error} />}
      {data && (
        <>
          <div className="section-heading ml-8 mb-4">{data.total} documents</div>
          <div className="divide-y border-gray-200">
            {data.documents.map((item) => (
              <div
                key={item.id}
                className={cx(
                  'cursor-pointer pr-2 py-2 sm-selectable hover:var-item-active-bg-color',
                  {
                    'bg-red-700/20': item.hasConflict,
                  },
                )}
                onClick={() => {
                  onDocumentSelected({
                    id: item.id,
                    documentType: item.documentType,
                    data: item.data,
                  });
                }}
              >
                <div className="flex gap-3">
                  <div className="shrink-0 w-[64px] h-[80px]">
                    <CatalogCover
                      key={item.cover}
                      cover={item.cover}
                      documentType={item.documentType}
                    />
                  </div>
                  <div className="grow">
                    <div className="flex justify-between">
                      <div className="section-heading">{formatDocumentType(item.documentType)}</div>
                      <DateTime
                        className="font-mono text-sm shrink-0 text-gray-400"
                        datetime={item.updatedAt}
                        relative
                      />
                    </div>
                    <div className="font-bold text-lg break-anywhere">{item.title}</div>
                    <div className="empty:hidden mt-1 flex gap-2">
                      <CatalogItemBadges documentType={item.documentType} data={item.data} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {data.documents.length === 0 && <div className="text-center mb-4">{emptyMessage}</div>}
          </div>
          <Pagination page={page} hasMore={data.hasMore} onClick={onPageChange} />
        </>
      )}
    </div>
  );
}
