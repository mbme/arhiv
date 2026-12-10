import {
  type ComponentPropsWithRef,
  type ComponentPropsWithoutRef,
  forwardRef,
  useMemo,
  useRef,
} from 'react';
import { cx, px } from '../utils/index';
import { mergeRefs } from '../utils/jsx';
import { Icon, IconVariant } from './Icon';

export type ButtonVariant = 'simple' | 'primary' | 'text' | 'quiet';

type ButtonProps = ComponentPropsWithRef<'button'> & {
  variant: ButtonVariant;
  onHover?: (el: HTMLButtonElement) => void;
  busy?: boolean;
  /** Replace the leading icon with the spinner while keeping the action label visible. */
  keepLabelWhileBusy?: boolean;
  alarming?: boolean;
  leadingIcon?: IconVariant;
  trailingIcon?: IconVariant;
  size?: 'sm' | 'md' | 'compact';
};

/** Render a native action button that can also serve as a composite control's trigger. */
export function Button({
  ref: outerRef,
  variant,
  className,
  onMouseOver,
  onHover,
  disabled,
  children,
  busy,
  keepLabelWhileBusy,
  alarming,
  leadingIcon,
  trailingIcon,
  type = 'button',
  size = 'md',
  ...props
}: ButtonProps) {
  const innerRef = useRef<HTMLButtonElement>(null);
  const ref = useMemo(() => mergeRefs(innerRef, outerRef), [outerRef]);

  const el = innerRef.current;
  if (el) {
    if (busy && !keepLabelWhileBusy && el.style.width.length === 0) {
      el.style.width = px(el.offsetWidth);
    }

    if (!busy && el.style.width.length !== 0) {
      el.style.width = '';
    }
  }

  return (
    <button
      {...props}
      ref={ref}
      type={type}
      className={cx(className, getButtonVariantClasses(variant), {
        'btn-alarming': alarming,
        'is-busy': busy,
        'is-sm': size === 'sm',
        'btn-compact': size === 'compact',
      })}
      onMouseOver={(e) => {
        onMouseOver?.(e);
        onHover?.(e.currentTarget);
      }}
      disabled={disabled || busy}
      aria-busy={busy || props['aria-busy']}
    >
      {busy && !keepLabelWhileBusy ? (
        <Icon variant="spinner" />
      ) : (
        <>
          {busy ? <Icon variant="spinner" /> : leadingIcon && <Icon variant={leadingIcon} />}

          {children}

          {trailingIcon && <Icon variant={trailingIcon} />}
        </>
      )}
    </button>
  );
}

type IconButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'children'> & {
  icon: IconVariant;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'compact';
};
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { className, icon, size = 'md', type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(className, size === 'compact' ? 'btn-compact btn-quiet' : 'icon-btn', {
        'p-1': size === 'sm',
        'p-3': size === 'md',
        'p-2': size === 'lg',
        'p-4': size === 'xl',
      })}
      {...props}
    >
      <Icon
        variant={icon}
        className={cx({
          'h-4 w-4': size === 'sm',
          'h-6 w-6': size === 'lg',
          'h-7 w-7': size === 'xl',
        })}
      />
    </button>
  );
});

export function getButtonVariantClasses(variant: ButtonVariant): string {
  return cx({
    'btn btn-simple': variant === 'simple',
    'btn btn-primary': variant === 'primary',
    'btn btn-text': variant === 'text',
    'btn btn-quiet': variant === 'quiet',
  });
}
