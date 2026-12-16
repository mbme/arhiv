import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button, IconButton } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { DropdownMenu } from '../components/DropdownMenu';
import { useAppController } from '../controller';
import { useSessionState, useSignal } from '../utils/hooks';
import { cx } from '../utils/index';
import { NamedWorkspace } from './WorkspaceController';

// Leave space for the 39rem card, the sidebar, and the card-row gutters.
const wideLayout = window.matchMedia('(min-width: 64rem)');
const subscribeToWidth = (onChange: () => void) => {
  wideLayout.addEventListener('change', onChange);
  return () => {
    wideLayout.removeEventListener('change', onChange);
  };
};
const isWide = () => wideLayout.matches;
const isDrawerEntry = () =>
  (window.history.state as { workspaceDrawer?: true } | null)?.workspaceDrawer === true;

/** On phones the drawer gets a same-page history entry so system Back can dismiss it. */
export function useWorkspaceSidebar() {
  const wide = useSyncExternalStore(subscribeToWidth, isWide);
  const [collapsed, setCollapsed] = useSessionState<boolean>('workspace-sidebar-collapsed', false);
  const [drawer, setDrawer] = useState(isDrawerEntry);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function closeDrawer() {
    if (isDrawerEntry()) {
      window.history.back();
    }
  }

  useEffect(() => {
    const onPop = () => {
      setDrawer(isDrawerEntry());
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  useEffect(() => {
    if (wide && drawer) {
      closeDrawer();
    }
  }, [wide, drawer]);

  function toggle() {
    if (wide) {
      setCollapsed(!collapsed);
    } else if (!isDrawerEntry()) {
      window.history.pushState({ workspaceDrawer: true }, '');
      setDrawer(true);
    }
  }

  return {
    wide,
    docked: wide && !collapsed,
    drawer: !wide && drawer,
    triggerRef,
    toggle,
    closeDrawer,
  };
}

type WorkspaceSidebar = ReturnType<typeof useWorkspaceSidebar>;

/** Keep the active workspace name visible even when the switcher is closed. */
export function WorkspaceSwitcherButton({
  name,
  sidebar: { triggerRef, toggle, wide, docked, drawer },
}: {
  name: string;
  sidebar: WorkspaceSidebar;
}) {
  if (wide) {
    return (
      <div className="flex min-w-0 max-w-48 items-center gap-3">
        <IconButton
          size="compact"
          icon="panel-left"
          className={cx('w-10', docked && 'var-item-active-bg-color')}
          aria-label={`Workspaces: ${name}`}
          aria-expanded={docked}
          title={docked ? 'Hide workspaces' : 'Show workspaces'}
          onClick={toggle}
        />
        <span className="truncate text-lg font-semibold" title={name}>
          {name}
        </span>
      </div>
    );
  }

  return (
    <Button
      ref={triggerRef}
      variant="quiet"
      size="compact"
      trailingIcon="chevron-up"
      className="min-w-0 max-w-48 shrink justify-start font-semibold [&_.icon]:rotate-180"
      title={name}
      aria-label={`Workspaces: ${name}`}
      aria-expanded={drawer}
      aria-haspopup="dialog"
      onClick={toggle}
    >
      <span className="truncate text-base">{name}</span>
    </Button>
  );
}

type ListProps = {
  active: NamedWorkspace;
  workspaces: NamedWorkspace[];
};

/** The same list is docked on wide screens and presented modally on narrow screens. */
export function WorkspaceSwitcher({ sidebar, ...list }: ListProps & { sidebar: WorkspaceSidebar }) {
  if (sidebar.docked) {
    return (
      <aside
        className="var-bg-secondary-color var-form-border-color flex w-48 shrink-0 flex-col border-r xl:w-52"
        aria-label="Workspaces"
      >
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
          <WorkspaceList {...list} />
        </div>
      </aside>
    );
  }
  if (sidebar.drawer) {
    return (
      <Dialog title="Workspaces" className="workspace-drawer" onHide={sidebar.closeDrawer}>
        <WorkspaceList {...list} onSelect={sidebar.closeDrawer} />
      </Dialog>
    );
  }
  return null;
}

type WorkspaceDialog = { type: 'create' } | { type: 'rename' | 'remove'; item: NamedWorkspace };

function WorkspaceCardCount({ item, id }: { item: NamedWorkspace; id: string }) {
  const { length: count } = useSignal(item.controller.$cards);
  return (
    <>
      <span
        className="shrink-0 text-xs font-normal tabular-nums text-slate-600 dark:text-slate-300"
        aria-hidden="true"
      >
        {count}
      </span>
      <span id={id} hidden>
        {count} open {count === 1 ? 'card' : 'cards'}
      </span>
    </>
  );
}

function WorkspaceList({ active, workspaces, onSelect }: ListProps & { onSelect?: () => void }) {
  const { workspace } = useAppController();
  const [dialog, setDialog] = useState<WorkspaceDialog | null>(null);
  const hide = () => {
    setDialog(null);
  };

  return (
    <>
      <div className="mb-1 flex items-center justify-between pl-2">
        {!onSelect && (
          <h2 className="text-xs font-semibold tracking-wide uppercase text-slate-600 dark:text-slate-300">
            Workspaces
          </h2>
        )}
        <Button
          variant="quiet"
          size="compact"
          leadingIcon="plus"
          aria-label="New workspace"
          title="New workspace"
          onClick={() => {
            setDialog({ type: 'create' });
          }}
        >
          {onSelect && 'New workspace'}
        </Button>
      </div>
      <ul className="flex flex-col gap-1">
        {workspaces.map((item) => {
          const current = item.id === active.id;
          const countId = `workspace-card-count-${item.id}`;
          return (
            <li
              key={item.id}
              className={cx(
                'workspace-list-row flex items-center rounded-md pr-1',
                current
                  ? 'var-item-active-bg-color'
                  : 'hover:bg-black/5 focus-within:bg-black/5 dark:hover:bg-white/10 dark:focus-within:bg-white/10',
              )}
            >
              <button
                type="button"
                title={item.name}
                aria-current={current ? 'true' : undefined}
                aria-describedby={countId}
                data-dialog-autofocus={current ? '' : undefined}
                className={cx(
                  'flex min-h-10 min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-md px-2 text-left text-sm focus-visible:custom-focus',
                  current && 'font-semibold',
                )}
                onClick={() => {
                  workspace.select(item.id);
                  onSelect?.();
                }}
              >
                <span className="truncate">{item.name}</span>
                <WorkspaceCardCount item={item} id={countId} />
              </button>
              <DropdownMenu
                label={`Manage ${item.name}`}
                compact
                trigger={
                  <IconButton
                    size="compact"
                    icon="ellipsis"
                    className={!current && !onSelect ? 'workspace-row-overflow' : undefined}
                    title={`Manage ${item.name}`}
                  />
                }
                align="bottom-right"
                options={[
                  {
                    text: 'Rename',
                    icon: 'pencil',
                    onClick: () => {
                      setDialog({ type: 'rename', item });
                    },
                  },
                  {
                    text: 'Remove',
                    icon: 'trash',
                    alarming: true,
                    disabled: workspaces.length === 1,
                    onClick: () => {
                      setDialog({ type: 'remove', item });
                    },
                  },
                ]}
              />
            </li>
          );
        })}
      </ul>

      {dialog?.type === 'remove' && (
        <Dialog
          title="Remove workspace"
          alarming
          onHide={hide}
          buttons={
            <>
              <Button variant="simple" onClick={hide}>
                Cancel
              </Button>
              <Button
                variant="primary"
                alarming
                onClick={() => {
                  workspace.remove(dialog.item.id);
                  hide();
                }}
              >
                Remove
              </Button>
            </>
          }
        >
          <p>
            Remove <b>{dialog.item.name}</b> and close its cards? Documents and staged changes will
            stay in Arhiv.
          </p>
          {dialog.item.controller.$cards.value.some(({ locked }) => locked) && (
            <p className="mt-3 font-medium">
              Unfinished edits in this workspace will be discarded.
            </p>
          )}
        </Dialog>
      )}
      {(dialog?.type === 'create' || dialog?.type === 'rename') && (
        <WorkspaceNameDialog
          initialName={dialog.type === 'rename' ? dialog.item.name : ''}
          title={dialog.type === 'rename' ? 'Rename workspace' : 'New workspace'}
          onCancel={hide}
          onConfirm={(name) => {
            if (dialog.type === 'rename') {
              workspace.rename(dialog.item.id, name);
            } else {
              workspace.create(name);
              onSelect?.();
            }
            hide();
          }}
        />
      )}
    </>
  );
}

function WorkspaceNameDialog({
  initialName,
  title,
  onCancel,
  onConfirm,
}: {
  initialName: string;
  title: string;
  onCancel: () => void;
  onConfirm: (name: string) => void;
}) {
  const [name, setName] = useState(initialName);
  return (
    <Dialog title={title} onHide={onCancel}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) {
            onConfirm(name.trim());
          }
        }}
      >
        <label className="flex flex-col gap-2">
          Workspace name
          <input
            data-dialog-autofocus
            className="rounded-sm border var-form-border-color px-3 py-2 focus-visible:custom-focus"
            value={name}
            onChange={(event) => {
              setName(event.currentTarget.value);
            }}
            required
          />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="simple" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={!name.trim()}>
            {initialName ? 'Rename' : 'Create'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
