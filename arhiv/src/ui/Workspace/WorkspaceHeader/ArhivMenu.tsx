import { DropdownMenu } from '../../components/DropdownMenu';
import { Button, IconButton } from '../../components/Button';
import { useAppController } from '../../controller';
import { rpc } from '../../utils/network';

/** App-wide utilities live in the sidebar when docked and in the toolbar otherwise. */
export function ArhivMenu({
  docked,
  onShowShortcuts,
  onExportKey,
}: {
  docked: boolean;
  onShowShortcuts: () => void;
  onExportKey: () => void;
}) {
  const app = useAppController();

  return (
    <DropdownMenu
      label="Arhiv menu"
      trigger={
        docked ? (
          <Button
            variant="quiet"
            size="compact"
            leadingIcon="settings-2"
            className="w-full justify-start"
            title="Arhiv menu"
          >
            Arhiv menu
          </Button>
        ) : (
          <IconButton size="compact" icon="ellipsis" title="Arhiv menu" />
        )
      }
      align={docked ? 'bottom-left' : 'bottom-right'}
      options={[
        {
          text: 'Toggle light/dark theme',
          icon: 'circle-half',
          onClick: () => {
            app.toggleTheme();
          },
        },
        {
          text: 'Keyboard shortcuts',
          onClick: onShowShortcuts,
        },
        {
          text: 'Reload',
          icon: 'refresh',
          onClick: () => {
            window.location.reload();
          },
        },
        process.env.NODE_ENV === 'development' && {
          text: 'Components Demo',
          onClick: () => {
            window.location.search = 'DEMO';
          },
        },
        {
          text: 'Export key',
          icon: 'key',
          onClick: onExportKey,
        },
        {
          text: 'Lock Arhiv',
          icon: 'lock',
          onClick: () => {
            rpc({ typeName: 'LockArhiv' }).then(
              () => {
                location.reload();
              },
              (err: unknown) => {
                console.error('Failed to lock Arhiv:', err);
              },
            );
          },
        },
      ]}
    />
  );
}
