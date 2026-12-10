import { useEffect, useLayoutEffect, useState } from 'react';
import { DocumentId } from '../dto';
import { getQueryParam } from '../utils/index';
import { useScrollRestoration, useSignal } from '../utils/hooks';
import { useAppController } from '../controller';
import { SuspenseCacheProvider } from '../components/SuspenseCacheProvider';
import { RefClickHandlerContext } from '../components/Ref';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { QueryError } from '../components/QueryError';
import { Card, CardContextProvider, throwBadCardVariant } from './CardsController';
import { RegisterCardTarget, useOpenCards } from './cardTargets';
import { CatalogCard } from './CatalogCard';
import { NewDocumentCard } from './NewDocumentCard';
import { DocumentCardContainer } from './DocumentCard';
import { StatusCard } from './StatusCard';
import { WorkspaceHeader } from './WorkspaceHeader/WorkspaceHeader';
import { ArhivMenu } from './WorkspaceHeader/ArhivMenu';
import { ExportKeyDialog } from './WorkspaceHeader/ExportKeyDialog';
import { WorkspaceShortcutsHelp } from './WorkspaceNavigation';
import { ImagePasteHandler } from './ImagePasteHandler';
import { CardContainer } from './CardContainer';
import { useScrapedDataPasteHandler } from './useScrapedDataPasteHandler';
import { DocumentsListCard } from './DocumentsListCard';
import { workspaceScrollKey, type NamedWorkspace, type WorkspaceId } from './WorkspaceController';
import {
  WorkspaceSwitcher,
  WorkspaceSwitcherButton,
  useWorkspaceSidebar,
} from './WorkspaceSwitcher';

type ActiveRow = { workspaceId: WorkspaceId; element: HTMLDivElement };

export function Workspace() {
  const app = useAppController();
  const { workspaces } = useSignal(app.workspace.$state);
  const active = useSignal(app.workspace.$active);
  const [activeRow, setActiveRow] = useState<ActiveRow | null>(null);
  const { openCards, register } = useOpenCards(useSignal(active.controller.$cards));
  const sidebar = useWorkspaceSidebar();
  // Keep app dialogs open even if resizing moves their menu into or out of the sidebar.
  const [appDialog, setAppDialog] = useState<'shortcuts' | 'key' | null>(null);
  function closeAppDialog() {
    setAppDialog(null);
  }

  useScrapedDataPasteHandler((items) => {
    const { controller } = app.workspace.$active.value;
    for (const item of items) {
      controller.newDocument(item.documentType, item.data);
    }
  });

  useEffect(() => {
    const documentId = getQueryParam('id');

    if (documentId) {
      app.workspace.$active.value.controller.openDocument(documentId as DocumentId, true);
    }
  }, [app]);

  const appMenu = (
    <ArhivMenu
      docked={sidebar.docked}
      onShowShortcuts={() => {
        setAppDialog('shortcuts');
      }}
      onExportKey={() => {
        setAppDialog('key');
      }}
    />
  );

  return (
    <div className="workspace-shell">
      <WorkspaceHeader
        workspace={activeRow?.workspaceId === active.id ? activeRow.element : null}
        openCards={openCards}
        active={active}
        workspaceButton={<WorkspaceSwitcherButton name={active.name} sidebar={sidebar} />}
        appMenu={!sidebar.docked && appMenu}
      />
      <div className="workspace-body">
        <WorkspaceSwitcher
          sidebar={sidebar}
          active={active}
          workspaces={workspaces}
          footer={sidebar.docked && appMenu}
        />
        <div className="workspace-rows">
          <RegisterCardTarget.Provider value={register}>
            {/* Keep visited rows mounted so switching preserves live editors and scroll. */}
            {workspaces
              .filter(({ visited }) => visited)
              .map((item) => (
                <WorkspaceRow
                  key={item.id}
                  workspace={item}
                  active={item.id === active.id}
                  setActiveRow={setActiveRow}
                />
              ))}
          </RegisterCardTarget.Provider>
        </div>
      </div>
      <ImagePasteHandler />
      {appDialog === 'key' && <ExportKeyDialog onCancel={closeAppDialog} />}
      {appDialog === 'shortcuts' && <WorkspaceShortcutsHelp onHide={closeAppDialog} />}
    </div>
  );
}

function WorkspaceRow({
  workspace: { id, controller },
  active,
  setActiveRow,
}: {
  workspace: NamedWorkspace;
  active: boolean;
  setActiveRow: React.Dispatch<React.SetStateAction<ActiveRow | null>>;
}) {
  const cards = useSignal(controller.$cards);
  const [row, setRow] = useState<HTMLDivElement | null>(null);
  useScrollRestoration(row, workspaceScrollKey(id));

  useLayoutEffect(() => {
    if (!active || !row) {
      return;
    }

    // Make shortcuts available before the newly active row can receive input.
    const registration = { workspaceId: id, element: row };
    setActiveRow(registration);
    return () => {
      setActiveRow((current) => (current === registration ? null : current));
    };
  }, [active, id, row, setActiveRow]);

  return (
    <RefClickHandlerContext.Provider value={controller.openDocument}>
      <div className="workspace-cards" ref={setRow} inert={!active} aria-hidden={!active}>
        {cards.length === 0 && (
          <div className="var-placeholder-color p-4">
            Search or create a document to get started.
          </div>
        )}
        {cards.map((card) => (
          <CardContextProvider key={card.id} card={card} controller={controller}>
            <SuspenseCacheProvider cacheId={card.id}>
              <ErrorBoundary renderError={renderError}>{renderCard(card)}</ErrorBoundary>
            </SuspenseCacheProvider>
          </CardContextProvider>
        ))}
      </div>
    </RefClickHandlerContext.Provider>
  );
}

function renderCard(card: Card) {
  switch (card.variant) {
    case 'catalog':
      return <CatalogCard />;

    case 'new-document':
      return <NewDocumentCard />;

    case 'document':
      return <DocumentCardContainer />;

    case 'status':
      return <StatusCard />;

    case 'documents-list':
      return <DocumentsListCard />;
  }

  throwBadCardVariant(card);
}

const renderError = (error: unknown) => (
  <CardContainer>
    <QueryError error={error} />
  </CardContainer>
);
