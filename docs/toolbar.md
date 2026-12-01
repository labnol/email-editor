# Toolbar

The toolbar measures itself as the editor resizes, so it stays on one row as long as it can: **Link**, **Image** and **Table** are icons only, and when space runs short **Fields** drops its label too. When the toolbar has to wrap anyway, as in a narrow sidebar, the label comes back and the group dividers go.

## Tooltips

Every toolbar button has a tooltip with its name. Tooltips appear after a short pause, move straight to the next button, show on keyboard focus too, and close on click or Escape. The usual keyboard shortcuts work (⌘B, ⌘I, ⌘U, ⌘Z and Tiptap's others) and buttons carry `aria-keyshortcuts` for screen readers, but the tooltips do not list them.
