import { useEffect, useState } from 'react';
import { cx } from '../utils/index';
import { useDebouncedCallback } from '../utils/hooks';
import { Icon } from './Icon';

type SearchInputProps = {
  autofocus?: boolean | 'dialog';
  initialValue: string;
  onSearch: (query: string) => void;
  busy?: boolean;
  placeholder?: string;
  debounceMs?: number;
  className?: string;
};

export function SearchInput({
  className,
  autofocus,
  initialValue,
  onSearch,
  busy,
  placeholder = 'Type something',
  debounceMs = 0,
}: SearchInputProps) {
  const [inputEl, setInputEl] = useState<HTMLInputElement | null>(null);

  useEffect(() => {
    if (inputEl && autofocus === true) {
      inputEl.focus();
    }
  }, [inputEl, autofocus]);

  const onSearchDebounced = useDebouncedCallback(onSearch, debounceMs);

  return (
    <form
      className={cx('relative pt-1', className)}
      onSubmit={(e) => {
        e.preventDefault();
      }}
    >
      <Icon
        variant={busy ? 'spinner' : 'search'}
        className="absolute top-4 left-3 pointer-events-none"
      />

      <input
        type="search"
        name="pattern"
        className="w-full pl-10"
        autoFocus={autofocus === true}
        data-dialog-autofocus={autofocus === 'dialog' ? '' : undefined}
        defaultValue={initialValue}
        onChange={(e) => {
          onSearchDebounced(e.currentTarget.value);
        }}
        placeholder={placeholder}
        autoComplete="off"
        ref={setInputEl}
      />
    </form>
  );
}
