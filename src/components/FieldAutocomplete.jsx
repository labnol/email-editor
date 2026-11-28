import { useEditorState } from '@tiptap/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { filterFields, findFieldQuery, toField } from '../helpers/fields';
import { markerText } from '../helpers/html';
import { FieldOptionList } from './FieldsMenu';

const OBJECT = '\uFFFC';

const readTrigger = ({ editor }) => {
  if (!editor.isEditable) return null;
  const { selection } = editor.state;
  if (!selection.empty) return null;
  const { $from } = selection;
  const { parent } = $from;
  if (!parent.isTextblock) return null;

  let before = '';
  let after = '';
  let offset = 0;
  parent.forEach((child) => {
    const text = child.isText ? child.text : OBJECT;
    const end = offset + child.nodeSize;
    if (end <= $from.parentOffset) {
      before += text;
    } else if (offset >= $from.parentOffset) {
      after += text;
    } else {
      const split = $from.parentOffset - offset;
      before += text.slice(0, split);
      after += text.slice(split);
    }
    offset = end;
  });

  const match = findFieldQuery(before, after);
  if (!match) return null;
  return {
    from: $from.pos - match.matchLength,
    to: $from.pos,
    query: match.query,
  };
};

/**
 * Inline `{{` merge-field autocomplete anchored to the caret.
 */
export const FieldAutocomplete = ({ editor, fields, rootRef, dir, keyHandlerRef }) => {
  const normalized = useMemo(() => (fields ?? []).map(toField).filter(({ label }) => label), [fields]);
  const trigger = useEditorState({ editor, selector: readTrigger });
  const [focused, setFocused] = useState(() => editor.isFocused);
  const [dismissedFrom, setDismissedFrom] = useState(null);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState(null);
  const panelRef = useRef(null);

  // A new `{{` forgets an Escape on the last one, and new text highlights the top match again
  const [shown, setShown] = useState({ from: trigger?.from, query: trigger?.query });
  if (shown.from !== trigger?.from || shown.query !== trigger?.query) {
    setShown({ from: trigger?.from, query: trigger?.query });
    setActive(0);
    if (shown.from !== trigger?.from) setDismissedFrom(null);
  }

  useEffect(() => {
    const onFocus = () => setFocused(true);
    const onBlur = ({ event }) => {
      if (event?.relatedTarget && panelRef.current?.contains(event.relatedTarget)) return;
      setFocused(false);
    };
    editor.on('focus', onFocus);
    editor.on('blur', onBlur);
    return () => {
      editor.off('focus', onFocus);
      editor.off('blur', onBlur);
    };
  }, [editor]);

  const open = Boolean(normalized.length && focused && trigger && trigger.from !== dismissedFrom);
  const query = trigger?.query ?? '';
  const matches = useMemo(() => (open ? filterFields(normalized, query) : []), [open, normalized, query]);

  const pick = useCallback(
    (value) => {
      if (!trigger) return;
      const marker = markerText(value);
      if (!marker) return;
      const { doc } = editor.state;
      const after = trigger.to < doc.content.size ? doc.textBetween(trigger.to, trigger.to + 1, '\n', '\n') : '';
      const trail = !after || !/[\s.,;:!?)]/.test(after) ? ' ' : '';
      editor
        .chain()
        .focus()
        .command(({ tr }) => {
          tr.insertText(`${marker}${trail}`, trigger.from, trigger.to);
          return true;
        })
        .run();
      editor.view.focus();
    },
    [editor, trigger]
  );

  // Wire ProseMirror keydown handling while the popup is open
  useEffect(() => {
    if (!keyHandlerRef) return undefined;
    keyHandlerRef.current = (event) => {
      if (!open) return false;
      if (event.key === 'ArrowDown') {
        if (!matches.length) return false;
        event.preventDefault();
        setActive((index) => Math.min(index + 1, matches.length - 1));
        return true;
      }
      if (event.key === 'ArrowUp') {
        if (!matches.length) return false;
        event.preventDefault();
        setActive((index) => Math.max(index - 1, 0));
        return true;
      }
      if ((event.key === 'Enter' || event.key === 'Tab') && matches[active]) {
        event.preventDefault();
        pick(matches[active].value);
        return true;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setDismissedFrom(trigger.from);
        return true;
      }
      return false;
    };
    return () => {
      keyHandlerRef.current = null;
    };
  }, [keyHandlerRef, open, matches, active, pick, trigger?.from]);

  // Dismiss on outside pointerdown
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (panelRef.current?.contains(event.target)) return;
      if (editor.view.dom.contains(event.target)) return;
      setDismissedFrom(trigger.from);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, editor, trigger?.from]);

  // Position near the `{{` start caret inside the editor root, flipping above if needed
  useLayoutEffect(() => {
    const root = rootRef.current;
    const panel = panelRef.current;
    if (!open || !trigger || !root || !panel) {
      setPosition(null);
      return undefined;
    }

    const update = () => {
      try {
        const coords = editor.view.coordsAtPos(trigger.from);
        const bounds = root.getBoundingClientRect();
        const width = panel.offsetWidth;
        const height = panel.offsetHeight;
        const edge = 8;

        const rawLeft = dir === 'rtl' ? coords.right - bounds.left - width : coords.left - bounds.left;
        const left = Math.max(edge, Math.min(rawLeft, Math.max(edge, bounds.width - width - edge)));

        const belowTop = coords.bottom - bounds.top + 4;
        const aboveTop = coords.top - bounds.top - height - 4;
        const fitsBelow = bounds.top + belowTop + height <= window.innerHeight - edge;
        const top = !fitsBelow && aboveTop >= 0 ? aboveTop : belowTop;
        setPosition({ left, top });
      } catch {
        setPosition(null);
      }
    };

    update();
    const scrollEl = editor.view.dom.closest('.lee-scroll');
    scrollEl?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      scrollEl?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [open, trigger, matches.length, rootRef, editor, dir]);

  if (!open) return null;

  const term = trigger.query.trim().toLowerCase();

  return (
    <div
      ref={panelRef}
      className='lee-panel lee-panel-flush lee-autocomplete'
      role='dialog'
      aria-label='Insert merge field'
      style={position ?? { visibility: 'hidden', left: 0, top: 0 }}
    >
      <div className='lee-fields'>
        <FieldOptionList
          matches={matches}
          term={term}
          active={active}
          onHover={setActive}
          onPick={pick}
          emptyQuery={trigger.query.trim()}
        />
      </div>
    </div>
  );
};
