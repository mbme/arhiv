import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { useMemo, useRef } from 'react';
import { Callback, cx } from '../utils/index';
import { JSXChildren, JSXRef, mergeRefs } from '../utils/jsx';
import { IconButton } from './Button';

type DialogProps = {
  innerRef?: JSXRef<HTMLDivElement>;
  className?: string;
  contentClassName?: string;
  onHide: Callback;
  alarming?: boolean;
  title: JSXChildren;
  children: JSXChildren;
  buttons?: JSXChildren;
};

/** Mount while open. Mark the initial focus target with `data-dialog-autofocus`. */
export function Dialog({
  innerRef,
  className,
  contentClassName,
  onHide,
  alarming,
  title,
  children,
  buttons,
}: DialogProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const ref = useMemo(() => mergeRefs(popupRef, innerRef), [innerRef]);

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) {
          onHide();
        }
      }}
    >
      <DialogPrimitive.Portal className="modal-container">
        <DialogPrimitive.Backdrop className="modal-overlay" forceRender />
        <DialogPrimitive.Viewport className="modal-dialog-container">
          <DialogPrimitive.Popup
            ref={ref}
            className={cx('modal-dialog', className)}
            // Let Base UI record the opener before moving focus into the dialog.
            initialFocus={() =>
              popupRef.current?.querySelector<HTMLElement>('[data-dialog-autofocus]') ?? true
            }
          >
            <div className={cx('modal-title', { 'is-alarming': alarming })}>
              <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
              <DialogPrimitive.Close
                render={<IconButton icon="x" size="sm" aria-label="Close dialog" />}
              />
            </div>

            <div className={cx('modal-content', contentClassName)}>{children}</div>

            {buttons && <div className="modal-buttons">{buttons}</div>}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
