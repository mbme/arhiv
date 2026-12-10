import { startTransition, useState, type ReactNode } from 'react';
import { ASSET_DOCUMENT_TYPE, ERASED_DOCUMENT_TYPE, NOTE_DOCUMENT_TYPE } from '../../dto';
import { ALL_DOCUMENT_TYPES } from '../../utils/schema';
import { withoutItems } from '../../utils/index';
import { SuspenseCacheProvider } from '../../components/SuspenseCacheProvider';
import { Button, IconButton } from '../../components/Button';
import { DocumentPicker } from '../../components/DocumentPicker';
import { DropdownMenu } from '../../components/DropdownMenu';
import type { CardsController } from '../CardsController';
import { OpenCard } from '../cardTargets';
import { NamedWorkspace } from '../WorkspaceController';
import { OpenCardsDialog, useWorkspaceShortcuts } from '../WorkspaceNavigation';
import { NewDocumentDialog } from './NewDocumentDialog';
import { CommitButton } from './CommitButton';
import { ConflictsButton } from './ConflictsButton';
import { OutdatedChecker } from './OutdatedChecker';

const SEARCH_DOCUMENT_TYPES = withoutItems(
  ALL_DOCUMENT_TYPES,
  ERASED_DOCUMENT_TYPE,
  ASSET_DOCUMENT_TYPE,
);

export function WorkspaceHeader({
  workspace,
  openCards,
  active,
  workspaceButton,
  appMenu,
}: {
  workspace: HTMLElement | null;
  openCards: OpenCard[];
  active: NamedWorkspace;
  workspaceButton: ReactNode;
  appMenu: ReactNode;
}) {
  // Results belong to the workspace that opened the dialog, even after a switch.
  const [searchTarget, setSearchTarget] = useState<CardsController | null>(null);
  const [newDocumentTarget, setNewDocumentTarget] = useState<CardsController | null>(null);
  const [showOpenCards, setShowOpenCards] = useState(false);

  function openSearch() {
    startTransition(() => {
      setSearchTarget(active.controller);
    });
  }

  function openNewDocument() {
    setNewDocumentTarget(active.controller);
  }

  useWorkspaceShortcuts(workspace, openCards, {
    search: () => {
      if (!searchTarget) {
        openSearch();
      }
    },
    newDocument: () => {
      if (!newDocumentTarget) {
        openNewDocument();
      }
    },
    openCards: () => {
      setShowOpenCards(true);
    },
  });

  return (
    <SuspenseCacheProvider cacheId="workspace-header">
      <nav className="z-20 var-bg-secondary-color var-form-border-color flex min-w-0 shrink-0 items-center gap-0.5 border-b px-1 py-1 sm:gap-2 sm:px-3">
        <div className="mr-auto flex min-w-0 items-center gap-0.5 sm:gap-2 lg:gap-3">
          {workspaceButton}
          {openCards.length > 0 && (
            <Button
              variant="quiet"
              size="compact"
              leadingIcon="panels-top-left"
              title={`Open cards (${openCards.length}) · Ctrl+O`}
              aria-label="Open cards"
              aria-haspopup="dialog"
              aria-keyshortcuts="Control+O"
              onClick={() => {
                setShowOpenCards(true);
              }}
            >
              <span className="text-xs tabular-nums" aria-hidden="true">
                {openCards.length}
              </span>
            </Button>
          )}
        </div>

        <div className="flex min-w-0 items-center gap-0.5 sm:mx-auto sm:w-full sm:max-w-md sm:gap-2">
          <div className="workspace-search flex min-w-0 items-stretch rounded-md sm:flex-1">
            <Button
              variant="quiet"
              size="compact"
              leadingIcon="search-outline"
              className="rounded-r-none sm:min-w-0 sm:flex-1 sm:justify-start"
              aria-label="Search all Arhiv"
              title="Search all Arhiv (Ctrl+K)"
              onClick={openSearch}
            >
              <span className="hidden min-w-0 truncate font-normal sm:inline">Search Arhiv</span>
              <kbd
                aria-hidden="true"
                className="var-form-border-color ml-auto hidden shrink-0 rounded border px-1.5 py-0.5 text-xs md:inline"
              >
                Ctrl K
              </kbd>
            </Button>
            <DropdownMenu
              label="Browse Arhiv"
              align="bottom-right"
              trigger={
                <IconButton
                  size="compact"
                  icon="chevron-up"
                  title="Browse Arhiv"
                  className="var-form-border-color rounded-l-none border-l px-1 sm:px-2 [&_.icon]:rotate-180"
                />
              }
              options={[
                {
                  text: 'Open catalog',
                  icon: 'search-catalog',
                  onClick: () => {
                    active.controller.open({ variant: 'catalog' });
                  },
                },
                {
                  text: 'Open Arhiv status',
                  icon: 'info',
                  onClick: () => {
                    active.controller.open({ variant: 'status' });
                  },
                },
              ]}
            />
          </div>
          <Button
            variant="quiet"
            size="compact"
            leadingIcon="plus"
            title="New document (Ctrl+N)"
            aria-label="New document"
            aria-keyshortcuts="Control+N"
            onClick={openNewDocument}
          >
            <span className="hidden sm:inline">New</span>
          </Button>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
          <OutdatedChecker />
          <ConflictsButton
            onClick={() => {
              active.controller.open({ variant: 'catalog', onlyConflicts: true });
            }}
          />
          <CommitButton />
          {appMenu}
        </div>

        {showOpenCards && (
          <OpenCardsDialog
            cards={openCards}
            onHide={() => {
              setShowOpenCards(false);
            }}
            onCloseCards={() => {
              setShowOpenCards(false);
              active.controller.closeAll();
            }}
          />
        )}

        {newDocumentTarget && (
          <NewDocumentDialog
            onNewDocument={(documentType) => {
              setNewDocumentTarget(null);
              newDocumentTarget.newDocument(documentType);
            }}
            onAssetCreated={(assets) => {
              setNewDocumentTarget(null);

              if (assets.length === 1) {
                newDocumentTarget.openDocument(assets[0]!);
              } else {
                newDocumentTarget.openDocumentsList('File upload results', assets);
              }
            }}
            onCancel={() => {
              setNewDocumentTarget(null);
            }}
          />
        )}

        {searchTarget && (
          <DocumentPicker
            title="Search all Arhiv"
            documentTypes={SEARCH_DOCUMENT_TYPES}
            onSelected={(info) => {
              setSearchTarget(null);
              searchTarget.openDocument(info.id, true);
            }}
            onCancel={() => {
              setSearchTarget(null);
            }}
            onCreateNote={(title) => {
              setSearchTarget(null);
              searchTarget.newDocument(NOTE_DOCUMENT_TYPE, { title });
            }}
            onConvertToCard={({ query, page, documentTypes }) => {
              setSearchTarget(null);
              searchTarget.open({
                variant: 'catalog',
                query,
                page,
                documentTypes,
              });
            }}
          />
        )}
      </nav>
    </SuspenseCacheProvider>
  );
}
