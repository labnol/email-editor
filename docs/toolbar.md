# Toolbar

The toolbar runs **Undo Redo** | **Bold Italic Underline Color Clear formatting** | **Alignment** and the lists | **Link Image** | **Font Text size More**, with **Fields ▾** at the far end. **More** holds blocks, **Button** first, then **Table**, **Divider**, **Quote** and **Code block**; after a thin line, formatting within a line: **Strikethrough** and **Line break**. **Text size**, an icon with a ▾ as in Gmail, ticks the size at the cursor in its menu. **Font**, an icon with a ▾, sets one font for the whole email, with each name shown in its font, written as a `<div>` around the email (see [The HTML it writes](html.md)). The toolbar fits on one row in an editor 640 pixels wide. When it is too narrow for one row, as in a sidebar, it wraps and the group dividers go.

## Tooltips

Every toolbar button has a tooltip with its name. Tooltips appear after a short pause, move straight to the next button, show on keyboard focus too, and close on click or Escape. Greyed-out buttons, such as **Undo** with nothing to undo, show their tooltip too. The usual keyboard shortcuts work (⌘B, ⌘I, ⌘U, ⌘Z and Tiptap's others) and buttons carry `aria-keyshortcuts` for screen readers, but the tooltips do not list them.

**Clear formatting** is a toolbar button after **Color**. It removes bold, italic, colours, sizes and links from the selected text, and turns lists, quotes and code blocks back into plain paragraphs with the default alignment and direction.
