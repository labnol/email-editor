# Changelog

## 7.1.1

- **Fix:** an image wider than the editor, such as one 1200 pixels wide from the upload service, was squeezed sideways on screen: the editor narrowed it to fit but kept its full height. It now keeps its proportions. The saved HTML is unchanged.

## 7.1.0

- **An uploaded image keeps the size the upload service returns.** `{ url, width, height }` is written as the image's `width` and `height` as given, no longer scaled down to 600 pixels wide, so the service decides how wide images are, such as [labnol/image-uploader](https://github.com/labnol/image-uploader)'s `MAX_WIDTH`. **A service that returns an image's original size should cap it now:** Outlook on Windows shows an image at its `width`.
- **The image menu's sizes are named as in Gmail's compose window:** **Small** (300 pixels wide), **Best fit** (600) and **Original size** (no width, as **Auto** was), in place of S (150), M (300), L (600) and Auto. They stay fixed pixel widths, because Outlook on Windows ignores `max-width`.
- **The toolbar fits on one row in an editor 640 pixels wide,** down from about 735, as in a 720-pixel Google Sheets dialog. **Table** moves to the **More** menu, after **Button**. **Text size** is an icon with a ▾, as in Gmail, instead of the name of the size at the cursor; its menu still ticks that size. Buttons, in the toolbar and in the menus, are 1 pixel closer together, with 4 pixels of padding instead of 5.
- The sample upload service (`cloud-run/`) and Apps Script relay (`apps-script/`) moved to their own repo, [labnol/image-uploader](https://github.com/labnol/image-uploader).

## 7.0.0

- **The editor writes in Gmail's compose font and colour,** Arial at 13 px (`font-size: small`) in `#222222`, instead of the system font at 15 px in `#171717`. The colour is the editor's only, as before: the saved HTML sets none.
- **Font**, a new toolbar menu after **Table**, with **Text size** moved beside it and **More** after them, sets one font for the whole email: Sans Serif (Arial, the default), Verdana, Tahoma, Trebuchet, Serif (Georgia) or Fixed width (Courier New). Any but the default is written as a `<div>` around the email, such as `<div style="font-family: Georgia, 'Times New Roman', serif;">…</div>`, and read back from it when the email loads, so the saved HTML is ready to send.
- **Font** has a serif T icon and **Clear formatting** a matching Tx, both from Lucide and as tall as **B**, **I** and **U**.
- **Breaking:** `wrapEmail` and `apps-script/wrap.js` are removed. Send the HTML as `onChange` sends it: the font is in it, and the default Arial is Gmail's own.
- **Small text is 10 px,** written as `font-size: x-small` as in Gmail, since Normal is now 13 px, the old Small. Text already saved as `font-size: small` shows at Normal size.
- `{{Embed …}}` markers, which some add-ons replace with a file or page when sending, are no longer marked **Field not found** or listed by `getUnknownFields()`.
- **Emails from older editors keep their paragraph spacing.** A bare `<p>` was spaced a line from the next, but loaded with no gap; it now gets a blank line after it, saved as `<div><br></div>`. A `<p>` already drawn with no gap, such as `margin: 0` as this editor wrote before 5.0, is left as it is, and so is pasted text.

## 6.0.1

- **Fix:** loading or pasting HTML with many unclosed `<a` tags could freeze the editor for seconds, from the check 6.0.0 added for buttons. Such HTML now loads in milliseconds.

## 6.0.0

- **Clear formatting** is a toolbar button after **Color**, no longer in the **More** menu, so stray colours and pasted styles go in one click.
- The toolbar is regrouped: **Undo Redo** | **Text size** | **Bold Italic Underline Color Clear formatting** | **Alignment** and the lists | **Link Image Table More**. **Quote** moves to the **More** menu, which lists blocks (**Button**, **Divider**, **Quote**, **Code block**), a thin line, then formatting within a line (**Strikethrough**, **Line break**).
- **Table cells have more room:** `padding: 10px 14px`, up from `6px 10px`, so merge fields don't touch the borders. Tables already in an email get it the next time they are edited.
- **Full width** in a table's row or column menu stretches the table across the email, with `width: 100%`. A stored or pasted table that is `width: 100%` keeps it. The editor draws tables without Tiptap's `div.tableWrapper` around them.
- **Button**, in the **More** menu, adds a tappable button for the email's main action, such as **Track your order**, in inline styles every client reads except Outlook for Windows, which shows a plain strip of its colour. Its link can be a merge field. With the cursor in a button, **Color** sets its fill: black or one of six strong tones, each keeping a 4.5:1 contrast with the white text.
- A toolbar menu that would stick out of the editor, such as the link box, lines up with its button's other edge instead.
- Greyed-out buttons such as **Undo** show their tooltip too.
- New icons: **Image** is a picture with a plus, from Lucide, and **Color** is an A over a solid bar, with a ▾.
- **Code blocks keep their look in the email:** the saved `<pre>` carries the editor's grey shading, padding, monospace font and wrapping as inline styles, so long lines wrap on a phone instead of running off the screen.
- The **Color** menu's **Background color** row is now **Highlight**, so it reads as colour behind the selected text, not the email's or a table cell's.
- The merge-field button is plain text, **Fields ▾**, without its icon, and keeps its label at any width.
- **Text size** shows the size at the cursor, such as **Normal ▾**, instead of an icon.
- **The root class is `.lee`, not `.lee-editor`.** Update any CSS of your own that targets `.lee-editor`.
- Polish: a toolbar menu that opens upward rises out of its button; the `{{` list appears without an animation; the editor's border darkens while it has focus; a soft shadow at the bottom edge shows there is more of the email below; colour swatches respond to a press; on touch screens, buttons no longer look hovered after a tap; **Delete image** turns red on hover, as it was meant to.

## 5.0.0

- **The editor draws its own border:** 1px light grey, with 10px corners. Before, it had none and took its corners from the container, which drew the frame. **Remove your container's border**, or you get two. To change it, pass `style`, such as `style={{ borderColor: '#d1d5db', borderRadius: 8 }}`.
- **Field groups:** a field can be `{ label, value, group }`. The **Fields** menu and the `{{` list show each group under a small uppercase heading, with a line between groups, so a long list is easier to scan: such as General for the app's own fields and Questions for a form's.
- The **Fields** list is 56px taller, about two more fields, and shows a soft shadow at its bottom edge while more fields are below.
- Toolbar menus open 4px below the toolbar instead of touching its bottom line.
- An amber chip, a field that is not in `fields`, shows the tooltip **Field not found** when you point at its name, in the toolbar's style and after the same short delay. It was the browser's own **Unknown field** tooltip, which shows only after about a second.

## 4.1.0

- **Fix:** an editor in a page loaded with `React.lazy` crashed with "The editor view is not available" as it mounted. Under Suspense, React runs the editor's effects again after Tiptap has destroyed the first editor, and the table controls read it before the new one was made.
- **TypeScript types** for `EmailEditor`, its props and ref (`EmailEditorHandle`), `FieldsMenu` and the helpers.
- **`@labnol/email-editor/helpers`:** the helpers without React or Tiptap, for a server that prepares or sends the email: `import { wrapEmail } from '@labnol/email-editor/helpers'`. They are still exported from `@labnol/email-editor` too.

## 4.0.0

- New helper `wrapEmail(html)`: wraps an email body in a `<div>` with the editor's font, 15 px size and line height, for sending. The saved HTML sets no font, so Gmail showed it at 13 px, where Small and Normal text look the same, and Outlook in Times New Roman.
- `ref.current.getUnknownFields()` returns the names of the fields in the text that are not in `fields`, each once, so an app can stop a send that would leave `{{Frist Name}}` unfilled. It is empty when no `fields` are passed.
- **Paragraphs are written as `<div>`,** as Gmail writes a line: `<div>How are you?</div>` instead of `<p style="margin: 0;">How are you?</p>`, and `<div><br></div>` for a blank line. A `<div>` has no margin of its own, so it needs no style. Stored `<p>` emails load as before and are saved as `<div>` the next time they are edited. If your own code looks for `<p>` in the saved HTML, such as to make a plain-text copy, it needs to look for `<div>` too.
- A `<div>` line keeps its alignment and direction when it loads or is pasted, so a centred line in a Gmail draft stays centred. Before, the editor made a plain paragraph of it.
- **Headings are gone.** A title is bold text in a larger **Text size**, and the **Text style** menu is gone with them: **Bulleted list**, **Numbered list** and **Quote** are toolbar buttons that turn on and off. A stored or pasted `<h1>` loads as a bold paragraph in Huge, `<h2>` and `<h3>` in Large, and `<h4>` to `<h6>` in bold alone, keeping their alignment and direction, and is saved that way the next time the email is edited. The ⌘⌥1 to ⌘⌥3 shortcuts and typing `#` no longer make a heading. `normalizeInput` does the same conversion.
- **Text size** is a new toolbar button, before **Color**: Small, Normal, Large and Huge, written as `font-size: small`, `large` and `xx-large`, the size keywords Gmail writes.
- Text written in Gmail keeps its colour, size and font. `<font color size face>` tags and `font-size` and `font-family` styles were dropped when the content loaded; they are now kept, and written as a `<span>` with inline styles.
- A saved blank line opens one line tall. An email reopened in the editor showed each blank line twice as tall as it was in the inbox, because the `<br>` that keeps the line open was read as a line break of its own.
- `rgb()` in an email's own text is left alone. Only colours in `style` attributes become hex; before, "Use rgb(255, 0, 0)" was rewritten as "Use #ff0000".

## 3.2.0

### Table grips and + bars

- Point at a table cell, or put the cursor in it, and its row and column each get a grip on the table's edge. The row grip adds a row above or below, turns the header row on or off (first row only), or deletes the row. The column grip adds a column left or right, or deletes the column. Both can delete the table.
- **+** bars under and beside the table add a row or a column at the end.
- These replace the menu that floated above the table.

### Toolbar

- **Table** is a button next to **Link** and **Image**, no longer in the **More** menu. The three sit together after the lists, instead of at the right-hand end.
- The **Text style** menu shows an icon for each style and a check mark on the current one. **Normal** is now called **Text**, and **Heading 4** is gone: it was the size of body text. A stored `<h4>` loads as a paragraph. It also holds **Quote** (moved from **More**), **Bulleted list** and **Numbered list**, whose toolbar buttons are gone; picking any style replaces the list or quote the text is in.
- One **Color** button replaces the text and background colour buttons. Its menu has a row of text colours and a row of background colours, each Default and six colours named in tooltips, instead of the 35-colour grid.
- **Fields** has a variable icon, _(x)_, instead of braces, and **More > Divider** a line with dotted ends, so it no longer looks like a minus.
- Menus work from the keyboard: Enter, Space or ↓ on a toolbar button opens its menu on the current choice, arrows move through it (left and right too, in the colour rows), and Home and End jump to the ends. On touch screens a tapped menu row no longer keeps its hover shade.
- **Link** and **Image** are icons only. **Fields** keeps its label, and drops it when space runs short.
- The icons are [Tabler Icons](https://tabler.io/icons) (MIT License) instead of Material Symbols (Apache License 2.0). `licenses/tabler-icons.txt` replaces `licenses/material-symbols.txt`.
- A button that is on stays darker under the pointer, and on touch screens a tapped button no longer keeps its hover shade.

## 3.1.0

### Spacing that matches the editor

- Paragraphs, headings, lists and quotes are written with the editor's margins inline, such as `<p style="margin: 0;">`, and quotes with its grey left border (right, in right-to-left text). Email clients gave these tags margins of their own, so emails were spaced more loosely than they looked while writing. Stored HTML gets the styles the next time it is edited; `normalizeOutput` adds them too.

### Faster fields, images and links

- Typing `{{` lists the `fields` at the cursor. Keep typing to filter, Enter or Tab inserts the field, Escape closes the list.
- A picked, pasted or dropped image that would sit in a line of text gets a paragraph of its own, so it aligns by itself: before the text, after it, or splitting it. Several at once go in one row, in order. On an empty line or in a table cell, it goes where the cursor is.
- Selecting an image shows a menu above it: sizes (150, 300 or 600 pixels wide, or Auto), alignment, alt text, a link around the image, and delete.
- With the cursor in a link, a menu under it shows the address, opens it, edits it or removes the link.
- The Link panel has a **Link text** box, so the text and the address can be changed together.

### Also

- **More > Divider** inserts a horizontal line, written as a plain grey `<hr>` with inline styles.
- A merge field that is not in `fields` shows as an amber chip with the tooltip **Unknown field**. Case and spaces are ignored, so `{{ first name }}` matches **First Name**. Only the editor shows it.
- `ref.current.isUploading()` is true while an image uploads, so an app can wait before sending.

## 3.0.0

### A fixed look, with height as props

- New props `minHeight` and `maxHeight` (`'14rem'` and `'28rem'` by default): a CSS length, or a number of pixels. They replace the `--lee-min-height` and `--lee-max-height` custom properties.
- Colours and font are fixed. These custom properties are removed: `--lee-focus`, `--lee-toolbar-bg`, `--lee-active-text`, `--lee-on-accent`, `--lee-focus-ring`, `--lee-tooltip-bg`, `--lee-tooltip-text`, `--lee-field-bg`, `--lee-field-border`, `--lee-field-text`, `--lee-field-mark`, `--lee-link`, `--lee-caret`, `--lee-font` and `--lee-font-size`.
- The `--lee-` properties left in the stylesheet are internal and can change in any release.

### Feel

- The Link panel opens under its button instead of running off the right edge.
- Buttons, menu items and colour swatches respond to a press. Menus grow out of their button.
- Once one tooltip is showing, the next appears at once, without a fade.
- An uploaded image fades in from its faded preview. Spinners turn faster.
- The caret fades in and out instead of flashing, and stays solid while you type. This uses `caret-animation`, which only Chrome supports so far; other browsers keep their own caret.
- Merge field chips have a thin edge and darker braces, so they stay visible in a read-only editor. In left-to-right text, the caret after a field is drawn outside the chip.
- With reduced motion turned on, nothing scales and menus only fade.

### Other

- Tiptap 3.35.1 or later.
- The sample Cloud Run service moved from `upload-server/` to `cloud-run/`. Uploads are stored as `uploads/<id>.<ext>`, without a month folder.
- `apps-script/` is a sample Apps Script relay for uploads, with the Script Properties `UPLOAD_SERVICE_URL` and `IMAGE_BASE_URL`.

## 2.1.0

### Tables

- **More > Table** inserts a 3 × 3 table with a header row. A menu floats above the table the cursor is in: add rows and columns, turn the header row on or off, delete a row, a column or the table.
- Cells are written with inline borders, padding and header shading, with no `<p>` inside, for Gmail and Outlook. Tables pasted from Sheets, Excel or web pages are kept.
- Right-to-left tables run from the right.
- `rgb()` colours in the output are written as hex, which older Outlook versions read more reliably.

### Image sizes

- `onUploadImage` can resolve to `{ url, width, height }` instead of a URL. The editor writes the size as `width` and `height` attributes, scaled down to at most 600 pixels wide (`EMAIL_WIDTH`), because Outlook on Windows ignores `max-width`. A size the user sets with the handles still wins.
- New helper: `readUpload(result)`.
- `upload-server/` is a sample Cloud Run service that stores uploads in Cloud Storage, scales wide images down to 1200 pixels and reports their size.

### Empty emails

- An email with no text and no image is saved as `''`, even when it still has tags: blank lines, an empty list, quote, code block or table, or empty bold. Before, only blank lines and empty paragraphs were. `isEmptyHtml` follows the same rule.

### Markdown support is removed

- The `format` prop is gone: the editor stores HTML only. To keep Markdown, convert it to HTML before loading it.
- `@tiptap/markdown` is no longer a dependency.
- `removeDataImages(value)` no longer takes a format.

## 2.0.0

### A simpler API

These props are removed. The editor now always uses its built-in defaults:

- `toolbar` and `moreItems`: the toolbar layout and the **More** menu are fixed.
- `colors`: the built-in swatches.
- `imageTypes`: PNG, JPEG, GIF and WebP.
- `renderMarkers`: use `fields` for the built-in **Fields** menu, or call `ref.current.insertMarker(name)` from your own button outside the editor.
- `extensions`: extra Tiptap extensions are no longer accepted.
- `autofocus`: call `ref.current.focus()` instead.
- `debounce`: `onChange` is called 300 ms after the user stops typing, and right away on blur.
- `highlightFields`: merge fields always show as chips on screen.
- `resizableImages`: images can always be resized.

These exports are removed with them: `DEFAULT_TOOLBAR`, `DEFAULT_MARKDOWN_TOOLBAR`, `DEFAULT_MORE_ITEMS`, `MORE_MENU_ITEMS`, `TOOLBAR_ITEMS` and `DEFAULT_COLORS`.

### Pasted images

- Base64 images inside pasted or dropped content are uploaded through `onUploadImage`. Before, they were dropped.
- `file:` images, which Word and other desktop apps paste, are removed, with one message to `onError`. Linked `http(s)` images stay as they are.
- A pasted or dropped image in a type email clients don't show, such as SVG, now gets an error message. Before, nothing happened.
- When the clipboard holds text and a picture of it, as from Word or Excel, the text is pasted.
- Base64 images in stored content are kept on screen and uploaded the first time the user edits. Before, they were dropped on load.
- Without `onUploadImage`, base64 images in pasted and stored content are removed.
- New helpers: `isDataImage(url)`, `dataImageToFile(url)`, `hasDataImage(value)` and `removeDataImages(value, format)`.
- `@tiptap/extension-file-handler` is no longer a dependency.

## 1.2.0

### Merge fields are formatted as a whole

Before, applying formatting to only part of a merge field caused problems in merged emails:

- **Formatting inside a field was lost.** Bolding only "First" in `{{First Name}}` filled in the name without bold.
- **Formatting across a field's edge broke the email.** Colouring `{{Fir` produced `<span style="color:red">{{Fir</span>st Name}}`. When the field was merged, the closing tag went with it, and the rest of the email turned red.
- **Links that started inside a field disappeared**, leaving a stray `</a>`.

Now bold, italic, underline, strikethrough, text colour, highlight and links always cover the whole field:

| You do                          | HTML                                          |
| ------------------------------- | --------------------------------------------- |
| Bold "First"                    | `<strong>{{First Name}}</strong>`             |
| Colour `{{Fir`                  | `<span style="color:…">{{First Name}}</span>` |
| Link "Name}}, hi"               | `<a href="…">{{First Name}}, hi</a>`          |
| Un-bold "First" in a bold field | `{{First Name}}`                              |

- One undo reverses the whole change.
- Content saved with partial formatting is tidied the next time it is edited.
- Works for both `{{field}}` and `<<field>>` markers.
