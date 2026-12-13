import { useEffect, useState } from 'react';

import { measureCell } from './measureCell';

const cursorCell = (editor) => {
  const { node } = editor.view.domAtPos(editor.state.selection.from);
  const cell = (node instanceof Element ? node : node.parentElement)?.closest('td, th');
  // The editor itself may sit in a table on the host page
  return cell && editor.view.dom.contains(cell) ? cell : null;
};

/**
 * The measured cell the table controls belong to: the one under the mouse, or else the cursor's (as on touch screens).
 * It stays put while a grip's menu is open.
 */
export const useActiveCell = (editor, rootRef, overlayRef) => {
  const [active, setActive] = useState(null);

  useEffect(() => {
    // Under Suspense, React reruns this effect before useEditor replaces the editor that Tiptap destroyed meanwhile.
    // It runs again with the new one.
    if (editor.isDestroyed) return undefined;
    const root = rootRef.current;
    const { dom } = editor.view;
    let hovered = null;
    let frame = 0;

    const update = () => {
      if (hovered && !hovered.isConnected) hovered = null;
      const focused = editor.isFocused || overlayRef.current?.contains(document.activeElement);
      const cell = hovered ?? (focused ? cursorCell(editor) : null);
      setActive(cell ? measureCell(cell, root) : null);
    };
    // A frame later, the layout is final and focus has reached the element it moved to
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const menuOpen = () => Boolean(overlayRef.current?.querySelector('[aria-expanded="true"]'));
    const hover = (cell) => {
      if (cell === hovered) return;
      hovered = cell;
      schedule();
    };
    const onPointerMove = (event) => {
      if (event.pointerType === 'touch' || menuOpen() || !dom.contains(event.target)) return;
      const cell = event.target.closest('td, th');
      if (cell && dom.contains(cell)) hover(cell);
      // The space around a table keeps the hover, so the pointer can cross it to reach a + bar
      else if (event.target !== dom && !event.target.closest('table')) hover(null);
    };
    const onPointerLeave = () => {
      if (!menuOpen()) hover(null);
    };

    const events = ['transaction', 'focus', 'blur'];
    events.forEach((name) => editor.on(name, schedule));
    root.addEventListener('pointermove', onPointerMove);
    root.addEventListener('pointerleave', onPointerLeave);
    root.addEventListener('scroll', schedule, true);
    const resize = new ResizeObserver(schedule);
    resize.observe(dom);
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((name) => editor.off(name, schedule));
      root.removeEventListener('pointermove', onPointerMove);
      root.removeEventListener('pointerleave', onPointerLeave);
      root.removeEventListener('scroll', schedule, true);
      resize.disconnect();
    };
  }, [editor, rootRef, overlayRef]);

  return active;
};
