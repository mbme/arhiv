import {
  EffectCallback,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { ReadonlySignal } from '@preact/signals-core';
import { shallowEqual } from 'shallow-equal';
import { Callback, debounce, JSONValue, throttle } from './index';
import { storage } from './storage';

export type Inputs = ReadonlyArray<unknown>;

export function useShallowMemo<T>(value: T): T {
  const valueRef = useRef(value);

  if (value === valueRef.current) {
    return value;
  }

  if (
    value instanceof Object &&
    valueRef.current instanceof Object &&
    shallowEqual(value, valueRef.current)
  ) {
    return valueRef.current;
  }

  valueRef.current = value;

  return valueRef.current;
}

type AsyncActionOptions<TResult> = {
  runOnMount?: boolean;
  onSuccess?: (result: TResult) => void;
  onError?: (error: unknown) => void;
};

type AsyncActionResult<TResult> = {
  result?: TResult;
  inProgress: boolean;
  error?: Error | string;
  run: Callback;
};

/** Runs an uncached action on demand unless `runOnMount` is enabled. */
export function useAsyncAction<TResult>(
  cb: (signal: AbortSignal) => Promise<TResult>,
  options: AsyncActionOptions<TResult> = {},
): AsyncActionResult<TResult> {
  const cbRef = useLatestRef(cb);
  const optionsRef = useLatestRef(options);

  const [inProgress, setInProgress] = useState(false);
  const [result, setResult] = useState<TResult>();
  const [error, setError] = useState<Error | string>();

  const [counter, setCounter] = useState(0);

  useEffect(() => {
    if (counter === 0 && !optionsRef.current.runOnMount) {
      return;
    }

    const controller = new AbortController();
    setInProgress(true);

    cbRef.current(controller.signal).then(
      (result) => {
        setResult(result);
        setError(undefined);
        setInProgress(false);
        optionsRef.current.onSuccess?.(result);
      },
      (error: unknown) => {
        setResult(undefined);
        setError(error as Error | string);
        setInProgress(false);
        optionsRef.current.onError?.(error);
      },
    );

    return () => {
      controller.abort();
      setInProgress(false);
    };
  }, [counter, cbRef, optionsRef]);

  const run = useCallback(() => {
    setCounter((counter) => counter + 1);
  }, []);

  return {
    result,
    error,
    inProgress,
    run,
  };
}

export function useLatestRef<T>(value: T): { current: T } {
  const valueRef = useRef(value);
  valueRef.current = value;

  return valueRef;
}

export function useUpdateEffect(effect: EffectCallback, deps: Inputs) {
  const isFirstRef = useRef(true);
  useEffect(() => {
    if (isFirstRef.current) {
      isFirstRef.current = false;
      return;
    }

    return effect();
  }, deps); // oxlint-disable-line react/exhaustive-deps
}

export function useTimeout(cb: Callback, timeoutMs: number, enabled: boolean): void {
  const cbRef = useRef(cb);
  cbRef.current = cb;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const timeoutId = setTimeout(() => {
      cbRef.current();
    }, timeoutMs);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [timeoutMs, enabled]);
}

// TODO get rid of any
// oxlint-disable-next-line typescript/no-explicit-any
export function useDebouncedCallback<Args extends any[]>(
  callback: (...args: Args) => void,
  waitFor: number,
) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  const debouncedCallback = useMemo(() => {
    if (waitFor < 1) {
      return (...args: Args) => {
        callbackRef.current(...args);
      };
    }

    return debounce<Args, (...args: Args) => void>((...args) => {
      callbackRef.current(...args);
    }, waitFor);
  }, [waitFor]);

  return debouncedCallback;
}

export function useSessionState<T extends JSONValue>(
  key: string,
  initialValue: T,
): [T, (newValue: T) => void] {
  const initialKeyRef = useRef(key);
  if (initialKeyRef.current !== key) {
    throw new Error(`key changed from "${initialKeyRef.current}" to "${key}"`);
  }

  const [value, setValue] = useState<T>(() => storage.getValue(key, initialValue));

  const updateValue = useCallback(
    (newValue: T) => {
      if (newValue === null) {
        storage.removeValue(key);
      } else {
        storage.setValue(key, newValue);
      }
      setValue(newValue);
    },
    [key],
  );

  return [value, updateValue];
}

export function useToggle(initialValue: boolean): [boolean, Callback] {
  const [value, setValue] = useState(initialValue);

  const toggleValue = useCallback(() => {
    setValue((currentValue) => !currentValue);
  }, []);

  return [value, toggleValue];
}

export function useUnsavedChangesWarning(warn: boolean) {
  useEffect(() => {
    if (!warn) {
      return;
    }

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();

      // oxlint-disable-next-line typescript/no-deprecated
      return (event.returnValue = 'Page has unsaved changes. Are you sure you want to exit?');
    };

    window.addEventListener('beforeunload', onBeforeUnload, { capture: true });

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload, {
        capture: true,
      });
    };
  }, [warn]);
}

export function useScrollRestoration(el: HTMLElement | null, key: string) {
  useEffect(() => {
    if (!el) {
      return;
    }

    const [scrollTop, scrollLeft] = storage.getValue(key, [0, 0]);

    const originalScrollBehavior = el.style.scrollBehavior;

    el.style.scrollBehavior = 'auto';
    el.scrollTo({
      top: scrollTop,
      left: scrollLeft,
    });

    el.style.scrollBehavior = originalScrollBehavior;

    const onScroll = throttle(() => {
      storage.setValue(key, [el.scrollTop, el.scrollLeft]);
    }, 350);

    // TODO also listen for resize?

    el.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      el.removeEventListener('scroll', onScroll);
      storage.removeValue(key);
    };
  }, [el, key]);
}

export function useScrollHandler(el: HTMLElement | null, handler: (x: number, y: number) => void) {
  const handlerRef = useLatestRef(handler);

  useEffect(() => {
    if (!el) {
      return;
    }

    const onScroll = () => {
      handlerRef.current(el.scrollLeft, el.scrollTop);
    };

    onScroll();

    el.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      el.removeEventListener('scroll', onScroll);
    };
  }, [el, handlerRef]);
}

export function useIsPageVisible(): boolean {
  const [isPageVisible, setIsPageVisible] = useState(() => document.visibilityState === 'visible');

  useEffect(() => {
    const visibilityChangeHandler = () => {
      setIsPageVisible(document.visibilityState === 'visible');
    };

    document.addEventListener('visibilitychange', visibilityChangeHandler);

    return () => {
      document.removeEventListener('visibilitychange', visibilityChangeHandler);
    };
  }, []);

  return isPageVisible;
}

export function usePageVisibilityTracker(onPageVisibilityChange: (visible: boolean) => void) {
  const onPageVisibilityChangeRef = useLatestRef(onPageVisibilityChange);

  useEffect(() => {
    const visibilityChangeHandler = () => {
      onPageVisibilityChangeRef.current(document.visibilityState === 'visible');
    };

    document.addEventListener('visibilitychange', visibilityChangeHandler);

    return () => {
      document.removeEventListener('visibilitychange', visibilityChangeHandler);
    };
  }, [onPageVisibilityChangeRef]);
}

export function useKeydown(
  el: HTMLElement | undefined | null,
  onKeyDown: (e: KeyboardEvent) => void,
) {
  const onKeyDownRef = useLatestRef(onKeyDown);

  useEffect(() => {
    if (!el) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      onKeyDownRef.current(e);
    };

    el.addEventListener('keydown', onKeyDown);

    return () => {
      el.removeEventListener('keydown', onKeyDown);
    };
  }, [el, onKeyDownRef]);
}

export function useSignal<T>(signal: ReadonlySignal<T>): T {
  return useSyncExternalStore(
    (onStoreChange) =>
      signal.subscribe(() => {
        onStoreChange();
      }),
    () => signal.value,
    () => signal.peek(),
  );
}

/** Listen for workspace-level paste, with access to the event for routing. */
export function useClipboardPasteHandler(
  handler: (data: DataTransfer, event: ClipboardEvent) => Promise<void> | void,
) {
  const handlerRef = useLatestRef(handler);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (event.clipboardData?.items) {
        void handlerRef.current(event.clipboardData, event);
      }
    };

    document.addEventListener('paste', onPaste);

    return () => {
      document.removeEventListener('paste', onPaste);
    };
  }, [handlerRef]);
}

export function useBlobUrl(text: string, mimeType: string): string | undefined {
  const [blobUrl, setBlobUrl] = useState<string>();

  useEffect(() => {
    const blob = new Blob([text], { type: mimeType });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [text, mimeType]);

  return blobUrl;
}
