'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { knownCountryCode, listCountries, searchCountries } from '@/lib/auth/country-codes';

/**
 * The one country picker the product asks with. The list itself is country-codes.ts.
 *
 * It lives here rather than in the signup form because signup is not the only place that
 * asks. **Google signup cannot ask**: the callback is a redirect with no form, and Google's
 * profile carries no country, so the account lands with `country: null` and onboarding has to
 * collect it instead.
 *
 * Two copies of this list would be two different sets of selectable countries for the same
 * account field, and the field is set-once on the server: whichever screen happened to ask is
 * what the customer is billed in.
 */

/** Only codes the picker can actually show: anything else must fall back to blank. */
export function isKnownCountryCode(code: string | null | undefined): boolean {
  return knownCountryCode(code) !== null;
}

export function CountryFlagImg({ code }: { code: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w20/${code.toLowerCase()}.png`}
      width={20}
      height={15}
      alt=""
      loading="lazy"
      className="rounded-[2px] object-cover"
    />
  );
}

const DEFAULT_INPUT =
  'w-full rounded-xl border border-input bg-background py-2.5 pr-9 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60';

/**
 * Type to search by name or code. An ARIA combobox: the input keeps the focus, the arrow keys
 * move through the listbox, Enter picks, Escape closes and puts the picked country back.
 */
export function CountrySelect({
  value,
  onChange,
  disabled,
  first,
  id = 'country',
  label = 'Country',
  invalid,
  describedBy,
  onFocus,
  inputClassName = DEFAULT_INPUT,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  /** The visitor's own country, listed first. */
  first?: string | null;
  id?: string;
  /** Names the list for a screen reader. The input is named by the page's own <label htmlFor={id}>. */
  label?: string;
  invalid?: boolean;
  describedBy?: string;
  onFocus?: () => void;
  inputClassName?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const countries = useMemo(() => listCountries(first), [first]);
  const matches = useMemo(() => searchCountries(countries, typed ?? ''), [countries, typed]);
  const selected = countries.find((c) => c.code === value);
  const activeOption = open ? matches[active] : undefined;

  useEffect(() => {
    if (!open) return;
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active, matches]);

  function show() {
    if (open || disabled) return;
    setTyped(null);
    setActive(Math.max(0, countries.findIndex((c) => c.code === value)));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setTyped(null);
  }

  function pick(code: string) {
    close();
    if (code !== value) onChange(code);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return show();
      if (matches.length === 0) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((a) => (a + step + matches.length) % matches.length);
    } else if (e.key === 'Enter' && open) {
      // Picks a country; never sends the form from inside the open list.
      e.preventDefault();
      if (activeOption) pick(activeOption.code);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }

  return (
    <div className="relative">
      {selected && typed === null ? (
        <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2">
          <CountryFlagImg code={selected.code} />
        </span>
      ) : null}
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeOption ? `${listId}-${activeOption.code}` : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        placeholder="Select your country"
        value={typed ?? selected?.name ?? ''}
        className={inputClassName}
        style={{ paddingLeft: selected && typed === null ? 42 : 14 }}
        // The browser and the server can spell a name differently ("Türkiye", "Turkey").
        suppressHydrationWarning
        onFocus={(e) => {
          e.target.select();
          onFocus?.();
        }}
        onClick={show}
        onChange={(e) => {
          setTyped(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
      />
      <svg
        className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden
      >
        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
      </svg>
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!open || matches.length === 0}
        className="absolute left-0 right-0 z-50 mt-1 max-h-48 overflow-y-auto rounded-xl border border-input bg-background py-1 text-left shadow-lg sm:max-h-60"
      >
        {open
          ? matches.map((c, i) => (
              <li
                key={c.code}
                id={`${listId}-${c.code}`}
                role="option"
                aria-selected={c.code === value}
                // Keeps the focus in the input, so its blur doesn't close the list before the click lands.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(c.code)}
                className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm ${i === active ? 'bg-primary/10' : 'hover:bg-primary/5'} ${c.code === value ? 'font-medium text-primary' : 'text-foreground'}`}
              >
                <CountryFlagImg code={c.code} />
                <span className="min-w-0">{c.name}</span>
              </li>
            ))
          : null}
      </ul>
      {open && matches.length === 0 ? (
        <p className="absolute left-0 right-0 z-50 mt-1 rounded-xl border border-input bg-background px-3 py-2.5 text-left text-sm text-muted-foreground shadow-lg">
          No country found. Check the spelling.
        </p>
      ) : null}
      <span role="status" className="sr-only">
        {open && typed ? (matches.length === 0 ? 'No country found' : `${matches.length} ${matches.length === 1 ? 'country' : 'countries'}`) : ''}
      </span>
    </div>
  );
}
