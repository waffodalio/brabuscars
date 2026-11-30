"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import Form from "react-bootstrap/Form";
import { useLanguage } from "@/context/LanguageContext";
import { INTL_LOCALES } from "@/i18n/locales";
import { MILEAGE_OPTIONS, PRICE_OPTIONS, withCurrentValue, yearOptions } from "@/utils/filterOptions";

/**
 * A year, price or mileage bound of the search filters: a field showing its name until
 * something is chosen, with a drop-down of market brackets
 * (`utils/filterOptions`). An exact figure can also be typed (digits only);
 * typing narrows the list to the brackets that start with it. The cross
 * empties the field (no bound).
 */
export function RangeOptionSelect({
  kind,
  value,
  onChange,
  placeholder,
  id,
}: {
  kind: "year" | "price" | "mileage";
  value: string;
  onChange: (value: string) => void;
  /** The field's name, shown while it is empty. */
  placeholder: string;
  id?: string;
}) {
  const { t, locale } = useLanguage();
  const listId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);

  const brackets = kind === "year" ? yearOptions() : kind === "price" ? PRICE_OPTIONS : MILEAGE_OPTIONS;
  const typed = value.trim();
  // While typing, the brackets starting with the digits (« 25 » → 2 500, 25 000…);
  // otherwise all of them, with a value from a link / an alert kept in its place.
  const matching = typed === "" ? [] : brackets.filter((option) => String(option).startsWith(typed));
  const options = matching.length > 0 ? matching : withCurrentValue(brackets, value);

  const format = (number: number) =>
    kind === "year"
      ? String(number)
      : kind === "price"
        ? new Intl.NumberFormat(INTL_LOCALES[locale], {
            style: "currency",
            currency: "EUR",
            maximumFractionDigits: 0,
          }).format(number)
        : `${new Intl.NumberFormat(INTL_LOCALES[locale]).format(number)} km`;

  // Shown formatted (« 29 900 € », « 100 000 km ») except while typing.
  const shown = focused || typed === "" || !Number.isFinite(Number(typed)) ? value : format(Number(typed));

  // Opening: start on the chosen value, and keep the highlighted line in view.
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function show() {
    setOpen(true);
    setActive(options.findIndex((option) => String(option) === typed));
  }

  function choose(option: number) {
    onChange(String(option));
    setOpen(false);
    setFocused(false); // show it formatted (« 25 000 € »)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => Math.min(options.length - 1, Math.max(0, current + step)));
    } else if (event.key === "Enter" && open && active >= 0) {
      event.preventDefault(); // choose, don't submit the filters yet
      choose(options[active]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div
      ref={wrapperRef}
      className="chc-range-combo position-relative"
      onBlur={(event) => {
        if (!wrapperRef.current?.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
          setFocused(false);
        }
      }}
    >
      <Form.Control
        // Looks like the other drop-downs of the filters (arrow on the right).
        bsPrefix="form-select"
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        placeholder={placeholder}
        value={shown}
        onFocus={() => {
          setFocused(true);
          show();
        }}
        onClick={() => !open && show()}
        onChange={(event) => {
          setFocused(true);
          onChange(event.target.value.replace(/\D/g, "").slice(0, kind === "year" ? 4 : 7));
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
      />
      {value !== "" && (
        <button
          type="button"
          className="chc-range-combo-clear"
          aria-label={t.listings.clear}
          title={t.listings.clear}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            onChange("");
            setOpen(false);
          }}
        >
          ×
        </button>
      )}
      {open && (
        <ul ref={listRef} id={listId} role="listbox" className="dropdown-menu show chc-range-combo-menu">
          {options.map((option, index) => (
            <li
              key={option}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={String(option) === typed}
              className={`dropdown-item${index === active ? " active" : ""}${String(option) === typed ? " fw-semibold" : ""}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(option)}
            >
              {format(option)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
