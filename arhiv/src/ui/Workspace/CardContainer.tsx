import { Suspense, useEffect, useRef, useState } from 'react';
import type { DocumentType } from '../dto';
import { cx } from '../utils/index';
import { JSXChildren } from '../utils/jsx';
import { useScrollHandler, useScrollRestoration } from '../utils/hooks';
import { IconButton } from '../components/Button';
import { Icon } from '../components/Icon';
import type { DropdownOptions } from '../components/DropdownMenu';
import { QueryError } from '../components/QueryError';
import { FORM_VIEWPORT_CLASSNAME } from '../components/Form/Form';
import { CardActions } from './CardActions';
import { useCardContext } from './CardsController';
import { useCardTarget } from './cardTargets';

type CardContainerProps = {
  children?: JSXChildren;
  menuOptions?: DropdownOptions;
  leftToolbar?: JSXChildren;
  rightToolbar?: JSXChildren;
  title?: string;
  documentType?: DocumentType;
  /** Custom toolbar rendering for a nonempty title; navigation still uses the text. */
  toolbarTitle?: JSXChildren;
  showTitleOnScroll?: boolean;
  /** Show the loading body before there is content to restore scroll against. */
  pending?: boolean;
  /** Report a failed read without replacing any card content already loaded. */
  readError?: Error | null;
  skipBack?: boolean;
  skipClose?: boolean;
  className?: string;
};
export function CardContainer({
  children,
  menuOptions,
  leftToolbar,
  rightToolbar,
  title,
  documentType,
  toolbarTitle,
  showTitleOnScroll = false,
  pending = false,
  readError,
  skipBack,
  skipClose,
  className,
}: CardContainerProps) {
  const { card, controller } = useCardContext();
  const label = title || 'Untitled card';
  const cardRef = useCardTarget(card.id, label, documentType);

  const restored = card.restored;
  const openTime = card.openTime;
  const hasStackedCards = Boolean(card.previousCard);

  const [el, setEl] = useState<HTMLElement | null>(null);

  useScrollRestoration(el, `workspace-card-${card.id}-scroll`);

  const isFirstRef = useRef(true);
  useEffect(() => {
    if (!el) {
      return;
    }

    const isFirstUpdate = isFirstRef.current;
    isFirstRef.current = false;

    if (isFirstUpdate && restored) {
      return;
    }

    el.scrollIntoView({ inline: 'center' });
  }, [el, restored, openTime]);

  const [showTitle, setShowTitle] = useState(showTitleOnScroll ? false : true);
  useScrollHandler(el, (_scrollX, scrollY) => {
    setShowTitle(showTitleOnScroll ? scrollY > 50 : true);
  });

  const fallback = (
    <div role="status" className="card-content flex items-center justify-center grow">
      <Icon variant="spinner" className="h-10 w-10 opacity-50" />
      <span className="sr-only">Loading…</span>
    </div>
  );

  return (
    <div
      className="card-container flex flex-col"
      ref={cardRef}
      role="group"
      aria-label={label}
      tabIndex={-1}
    >
      <div className="card-toolbar">
        <div className="card-toolbar-left">
          <CardActions menuOptions={menuOptions} />
          {leftToolbar}
        </div>
        <div className="card-toolbar-title">{showTitle && title && (toolbarTitle ?? title)}</div>
        <div className="card-toolbar-right">
          {hasStackedCards && !skipBack && (
            <IconButton
              icon="arrow-left"
              size="lg"
              title="Go back"
              onClick={() => {
                controller.popStack(card.id);
              }}
              className="relative right-2"
            />
          )}

          {rightToolbar}

          {!skipClose && (
            <IconButton
              icon="x"
              size="lg"
              title="Close"
              onClick={() => {
                controller.close(card.id);
              }}
              className="relative left-1"
            />
          )}
        </div>
      </div>

      {pending ? (
        fallback
      ) : (
        <Suspense fallback={fallback}>
          <div className={cx('card-content', FORM_VIEWPORT_CLASSNAME, className)} ref={setEl}>
            {readError && <QueryError error={readError} />}
            {children}
          </div>
        </Suspense>
      )}
    </div>
  );
}
