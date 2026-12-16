import { DropdownMenu } from '../../components/DropdownMenu';
import { Button } from '../../components/Button';
import { useAppController } from '../../controller';
import { rpc } from '../../utils/network';

/** Open app-wide utilities from the workspace toolbar. */
export function ArhivMenu({
  onShowShortcuts,
  onExportKey,
}: {
  onShowShortcuts: () => void;
  onExportKey: () => void;
}) {
  const app = useAppController();

  return (
    <DropdownMenu
      label="Arhiv menu"
      trigger={<Button variant="simple" size="compact" leadingIcon="more" title="Arhiv menu" />}
      align="bottom-right"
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
