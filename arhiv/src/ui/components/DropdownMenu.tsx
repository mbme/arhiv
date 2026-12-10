import { Menu } from '@base-ui/react/menu';
import type { ReactElement } from 'react';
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
  /** Custom button when the trigger needs more than the default icon. */
  trigger?: ReactElement;
  compact?: boolean;
  label?: string;
  options: DropdownOptions;
  align: 'bottom-left' | 'bottom-right';
  onOpenChangeComplete?: Menu.Root.Props['onOpenChangeComplete'];
};

export function DropdownMenu({
  icon = 'more',
  trigger,
  compact = false,
  label = 'More actions',
  align,
  options,
  onOpenChangeComplete,
}: DropdownMenuProps) {
  return (
    <Menu.Root onOpenChangeComplete={onOpenChangeComplete}>
      <Menu.Trigger
        render={trigger ?? <IconButton icon={icon} size="lg" />}
        aria-label={label}
        className="data-popup-open:var-item-active-bg-color"
      />
      <Menu.Portal>
        <Menu.Positioner
          className="z-30"
          align={align === 'bottom-left' ? 'start' : 'end'}
          sideOffset={compact ? 4 : 8}
        >
          <Menu.Popup
            className={cx(
              'var-bg-color flex w-max max-w-(--available-width) max-h-(--available-height) flex-col overflow-auto shadow-lg ring-1 ring-black/5 outline-hidden origin-(--transform-origin) motion-safe:transition-[opacity,scale] motion-safe:duration-100 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0',
              compact ? 'min-w-32 rounded-md p-1' : 'gap-2 rounded-sm py-2',
            )}
          >
            {options.map(
              (option, index) =>
                option && (
                  <Menu.Item
                    key={option.key ?? index}
                    render={<button type="button" />}
                    nativeButton
                    disabled={option.disabled}
                    className={cx(
                      'flex items-center cursor-pointer text-left',
                      compact
                        ? 'min-h-9 gap-2 rounded px-2 text-sm [&_.icon]:size-4 [&_.icon]:-translate-y-px'
                        : 'gap-5 px-4 py-2',
                      {
                        'cursor-default opacity-50': option.disabled,
                        'var-active-color data-highlighted:var-item-active-bg-color':
                          !compact && !option.alarming,
                        'text-red-700 data-highlighted:bg-red-300': !compact && option.alarming,
                        'var-text-heading-color data-highlighted:var-item-active-bg-color':
                          compact && (!option.alarming || option.disabled),
                        'text-red-700 dark:text-red-300 data-highlighted:bg-red-100 dark:data-highlighted:bg-red-950':
                          compact && option.alarming && !option.disabled,
                      },
                    )}
                    onClick={option.onClick}
                  >
                    {option.icon ? (
                      <Icon variant={option.icon} />
                    ) : (
                      <div className={compact ? 'w-4' : 'w-5'} />
                    )}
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
