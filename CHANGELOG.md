# Changelog

## 2.0.0

### Markdown is written as Markdown

- `format='markdown'` is now a text area where people see and write the Markdown itself, instead of a formatted editor that saved Markdown. The toolbar inserts the symbols: headings, bold, italic, strikethrough, lists, quotes, code blocks, a table to fill in, links, images and merge fields. ⌘B, ⌘I and ⌘Z work.
- Images upload with an `![Uploading…]()` placeholder in the text, replaced by `![](url)`.
- In Markdown, the ref's `editor` and `getHTML()` are `null`; `textarea` is the text area. Merge fields are no longer highlighted there.
- `@tiptap/markdown` is no longer a dependency.

### Empty emails

- An email with no text and no image is saved as `''`, even when it still has tags: blank lines, an empty list, quote, code block or table, or empty bold. Before, only blank lines and empty paragraphs were. `isEmptyHtml` follows the same rule. In Markdown, only blank lines and spaces is saved as `''`.

### Tables

- **More > Table** inserts a 3 × 3 table with a header row. A menu floats above the table the cursor is in: add rows and columns, turn the header row on or off, delete a row, a column or the table.
- Cells are written with inline borders, padding and header shading, with no `<p>` inside, for Gmail and Outlook. Tables pasted from Sheets, Excel or web pages are kept.
- Right-to-left tables run from the right.
- `rgb()` colours in the output are written as hex, which older Outlook versions read more reliably.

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

### Image sizes

- `onUploadImage` can resolve to `{ url, width, height }` instead of a URL. The editor writes the size as `width` and `height` attributes, scaled down to at most 600 pixels wide (`EMAIL_WIDTH`), because Outlook on Windows ignores `max-width`. A size the user sets with the handles still wins.
- New helper: `readUpload(result)`.
- `upload-server/` is a sample Cloud Run service that stores uploads in Cloud Storage, scales wide images down to 1200 pixels and reports their size.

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
