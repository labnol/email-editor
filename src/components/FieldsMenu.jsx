import { useEffect, useMemo, useRef, useState } from 'react';

import { ChevronIcon, FieldIcon, SearchIcon } from './icons';
import { Popover } from './Popover';

// Show a search box once the list is longer than this
const SEARCH_THRESHOLD = 6;

/**
 * @param {string | { label: string, value?: string }} field
 * @returns {{ label: string, value: string }}
 */
const toField = (field) =>
  typeof field === 'string'
    ? { label: field, value: field }
    : { label: field.label, value: field.value ?? field.label };

// Bold the part of a name that matches the search
const Highlight = ({ text, term }) => {
  const at = term ? text.toLowerCase().indexOf(term) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className='lee-match'>{text.slice(at, at + term.length)}</mark>
      {text.slice(at + term.length)}
    </>
  );
};

const FieldList = ({ fields, onPick }) => {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const showSearch = fields.length > SEARCH_THRESHOLD;
  const term = query.trim().toLowerCase();

  const matches = useMemo(
    () => (term ? fields.filter(({ label }) => label.toLowerCase().includes(term)) : fields),
    [fields, term]
  );

  // Keep the highlighted field in view while moving with the arrow keys
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, matches.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && matches[active]) {
      event.preventDefault();
      onPick(matches[active].value);
    }
  };

  return (
    <div className='lee-fields' onKeyDown={onKeyDown}>
      {showSearch && (
        <label className='lee-fields-searchbar'>
          <SearchIcon />
          <input
            autoFocus
            type='text'
            className='lee-fields-search'
            placeholder='Search fields'
            aria-label='Search fields'
            autoComplete='off'
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
          />
        </label>
      )}
      <div className='lee-fields-list' role='listbox' aria-label='Fields' ref={listRef}>
        {matches.map(({ label, value }, index) => (
          <button
            // eslint-disable-next-line react/no-array-index-key
            key={`${value}-${index}`}
            title={label}
            type='button'
            role='option'
            aria-selected={index === active}
            className='lee-menu-item lee-field'
            data-active={index === active || undefined}
            onMouseEnter={() => setActive(index)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(value)}
          >
            <span className='lee-field-name'>
              <Highlight text={label} term={term} />
            </span>
            {value !== label && <code className='lee-field-code'>{`{{${value}}}`}</code>}
          </button>
        ))}
      </div>
      {!matches.length && <p className='lee-empty'>No fields match “{query.trim()}”</p>}
    </div>
  );
};

/**
 * The built-in merge-field picker: one toolbar button, however many fields there are.
 */
export const FieldsMenu = ({ fields, onInsert, disabled, label = 'Insert field', shortLabel = 'Fields' }) => {
  const list = useMemo(() => fields.map(toField).filter(({ label: name }) => name), [fields]);
  if (!list.length) return null;
  return (
    <Popover
      label={label}
      align='end'
      panelClassName='lee-panel-flush'
      disabled={disabled}
      buttonClassName='lee-button lee-button-text'
      buttonContent={
        <>
          <FieldIcon />
          <span className='lee-button-label lee-field-label'>{shortLabel}</span>
          <ChevronIcon />
        </>
      }
    >
      {({ close }) => (
        <FieldList
          fields={list}
          onPick={(value) => {
            onInsert(value);
            close();
          }}
        />
      )}
    </Popover>
  );
};
