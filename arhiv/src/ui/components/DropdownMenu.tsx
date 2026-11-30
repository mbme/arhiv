import { Menu } from '@base-ui/react/menu';
import { Callback, cx } from '../utils/index';
import { Icon, IconVariant } from './Icon';
import { IconButton } from './Button';

type MenuItem = {
  key?: string;
  text: string;
  icon?: IconVariant;
  alarming?: boolean;
  disabled?: boolean;
  onClick: Callback;
};

export type DropdownOptions = ReadonlyArray<MenuItem | false>;

type DropdownMenuProps = {
  icon?: IconVariant;
  label?: string;
  options: DropdownOptions;
  align: 'bottom-left' | 'bottom-right';
  onOpenChangeComplete?: Menu.Root.Props['onOpenChangeComplete'];
};

export function DropdownMenu({
  icon = 'more',
  label = 'More actions',
  align,
  options,
  onOpenChangeComplete,
}: DropdownMenuProps) {
  return (
    <Menu.Root onOpenChangeComplete={onOpenChangeComplete}>
      <Menu.Trigger
        render={<IconButton icon={icon} size="lg" />}
        aria-label={label}
        className="data-popup-open:var-item-active-bg-color"
      />
      <Menu.Portal>
        <Menu.Positioner
          className="z-30"
          align={align === 'bottom-left' ? 'start' : 'end'}
          sideOffset={8}
        >
          <Menu.Popup className="var-bg-color flex w-max max-w-(--available-width) max-h-(--available-height) flex-col gap-2 overflow-auto rounded-sm py-2 shadow-lg ring-1 ring-black/5 outline-hidden origin-(--transform-origin) motion-safe:transition-[opacity,scale] motion-safe:duration-100 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0">
            {options.map(
              (option, index) =>
                option && (
                  <Menu.Item
                    key={option.key ?? index}
                    render={<button type="button" />}
                    nativeButton
                    disabled={option.disabled}
                    className={cx('flex items-center gap-5 cursor-pointer px-4 py-2 text-left', {
                      'cursor-default opacity-50': option.disabled,
                      'var-active-color data-highlighted:var-item-active-bg-color':
                        !option.alarming,
                      'text-red-700 data-highlighted:bg-red-300': option.alarming,
                    })}
                    onClick={option.onClick}
                  >
                    {option.icon ? <Icon variant={option.icon} /> : <div className="w-5" />}
                    {option.text}
                  </Menu.Item>
                ),
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
