# @labnol/email-editor

A rich-text editor for composing email bodies in React, built on [Tiptap](https://tiptap.dev) 3. It writes email-safe HTML (inline styles, no classes), or lets people write Markdown directly, inserts `{{merge fields}}`, and uploads pasted, dropped and picked images through your own server.

```bash
npm install @labnol/email-editor
```

React 18 or 19 is a peer dependency. Tiptap comes with the package. The toolbar uses Google's [Material Symbols](https://fonts.google.com/icons), the icons Gmail and Google Docs use, built in under the Apache License 2.0 (see `licenses/`).

## Usage

```jsx
import '@labnol/email-editor/style.css';

import { EmailEditor } from '@labnol/email-editor';
import toast from 'react-hot-toast';

const uploadImage = async (file) => {
  // Send the image to your own server and resolve to its public URL
  const body = new FormData();
  body.append('file', file);
  const response = await fetch('/api/upload', { method: 'POST', body });
  if (!response.ok) {
    toast.error('Sorry, the image could not be uploaded.');
    return null;
  }
  const { url } = await response.json();
  return url;
};

export const Editor = ({ html, onChange }) => (
  <EmailEditor
    value={html}
    onChange={onChange}
    onUploadImage={uploadImage}
    onError={(message) => toast.error(message)}
    fields={['First Name', 'Email', 'Company', 'What is your first name?']}
    placeholder='Write your email. Use {{First Name}} and other fields to personalize it.'
  />
);
```

### Props

| Prop                              | Default  |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `value`                           | `''`     | The HTML (or Markdown) to show. When it changes to something the editor did not send, the editor loads it, so an HTML source view can edit the same value.                                                                                                                                                                                                                                                                                                                                                                                             |
| `onChange(value)`                 |          | Called with the content after the user stops typing for 300 ms, and right away on blur and unmount.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `format`                          | `'html'` | `'html'` for the formatted editor, or `'markdown'` for a text area where people write Markdown (see [Markdown](#markdown)). Changing it replaces the editor and its undo history.                                                                                                                                                                                                                                                                                                                                                                      |
| `dir`                             | `'ltr'`  | `'rtl'` for an editor used mainly in Arabic, Hebrew, Persian or Urdu: mirrors the toolbar, and paragraphs with no letters run right to left. Every paragraph still follows its own text. Read once.                                                                                                                                                                                                                                                                                                                                                    |
| `onUploadImage(file)`             |          | Upload an image and resolve to its public `http(s)` URL, or to `{ url, width, height }` with the stored image's size in pixels, which the editor writes as `width` and `height` attributes, scaled down to at most 600 wide (`EMAIL_WIDTH`) for Outlook, which ignores `max-width` (`upload-server/` has a sample service for Cloud Run and Cloud Storage), or to `null` when you have already told the user why it failed. If it throws, `onError` gets the message. Without it, the image button is hidden and pasted or dropped images are ignored. |
| `onError(message)`                |          | Show a message to the user. Gets the image checks and upload failures.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `fields`                          |          | Merge fields for the built-in **Fields** menu: strings, or `{ label, value }` when the inserted name differs from the label. One toolbar button however many there are; past six it adds a search box, and long names wrap to two lines.                                                                                                                                                                                                                                                                                                               |
| `placeholder`                     |          | Shown while the editor is empty.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `editable`                        | `true`   |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `maxImageSize`                    | 4 MB     | In bytes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `className`, `style`, `ariaLabel` |          | On the outer element and the editable area.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

### Ref

```jsx
const ref = useRef(null);
<EmailEditor ref={ref} … />;

ref.current.insertMarker('Email'); // insert {{Email}} at the cursor
ref.current.insertText('Hello');
ref.current.getValue(); // the current HTML or Markdown, without waiting for onChange
ref.current.flush(); // send a pending onChange now
ref.current.focus();
ref.current.editor; // the Tiptap editor (null in Markdown)
ref.current.getHTML(); // the HTML (null in Markdown)
```

## Tooltips

Every toolbar button has a tooltip with its name. Tooltips appear after a short pause, move straight to the next button, show on keyboard focus too, and close on click or Escape. The usual keyboard shortcuts work (⌘B, ⌘I, ⌘U, ⌘Z and Tiptap's others) and buttons carry `aria-keyshortcuts` for screen readers, but the tooltips do not list them.

Tooltip colours: `--lee-tooltip-bg` and `--lee-tooltip-text`.

## The HTML it writes

- Colours, background colours and alignment are inline `style` attributes; right-to-left text is `dir="rtl"`. Email clients ignore classes.
- Links open in a new tab: `<a target="_blank" rel="noopener noreferrer" href="…">`. Typing `example.com` in the link box saves `https://example.com`, and an email address saves `mailto:`.
- An empty line is `<p><br></p>`, because email clients collapse `<p></p>`. An email with no text and no image sends `''`, whatever tags it has left: blank lines, spaces, an empty list, quote or table. In Markdown, only blank lines and spaces send `''`.
- A single `&nbsp;` between words becomes a space so lines can wrap.
- `{{merge fields}}` and `<<fields>>` show as light chips in the editor. That is only on screen: the HTML and Markdown keep them as plain text.
- A merge field is formatted as a whole. Bold, colour or a link applied to part of `{{First Name}}`, or crossing its edge, covers the whole field, and removing it from part removes it from all of it. Formatting inside a field would be lost when it fills in, and formatting across its edge would leave a tag open in the merged email.
- `<<First Name>>` markers are kept as text. Without help, the browser's HTML parser would read `<First Name>` as a tag and drop it.
- Images get `style="max-width: 100%; height: auto;"` and an empty `alt=""` (a file name such as IMG_2034.png means nothing to a reader). Drag the handles on an image to resize it; the size is saved as `width` and `height` attributes, which Outlook reads (not in Markdown, which cannot store a size).
- While an image uploads, a faded preview with a spinner shows where it will go. The preview is drawn over the document, not in it, so it never reaches `onChange` or the undo history; if the upload fails it disappears.

### Pasted and dropped images

- **An image by itself**, such as a screenshot or a picture copied from a web page, is uploaded through `onUploadImage`, the same as one picked with the image button. A type email clients don't show, such as SVG or HEIC, gets the same message as from the button.
- **Linked images inside pasted content**, from a web page or Google Docs, stay as they are and keep loading from where they were.
- **Base64 images inside pasted content**, which some apps put on the clipboard, are uploaded through `onUploadImage`, because email clients block `data:` images.
- **Images from files on the computer** (`file:` paths, which Word and other desktop apps paste) are removed, since no one else can open them. `onError` gets one message: "Some pasted images could not be copied. Save them to your computer and add them with the image button."
- **Text with a picture of itself.** Word and Excel put both on the clipboard; the editor pastes the text.
- **Base64 images in stored content**, such as emails written in an editor that saved pasted images inline, stay on screen when the content loads and are uploaded the first time the user edits, so opening an email never uploads anything. Each `src` is then replaced with the uploaded URL, and the next `onChange` sends it. If an upload fails, the image stays as it was and `onError` gets the message.
- **Without `onUploadImage`**, pasted and dropped files are ignored, and base64 images are removed from pasted and stored content.

### What it drops

The editor keeps only what its toolbar can make. When it loads stored HTML, it drops anything else: `<div>` layouts, `<font>` tags, classes, cell colours and column widths. Base64 `data:` images are uploaded (see above), or removed when there is no `onUploadImage`. Keep a separate HTML source view for full email templates.

## Tables

**More** (⋯) > **Table** inserts a table of three columns and three rows, the first a header row. Tab moves to the next cell, and Tab in the last cell adds a row. While the cursor is in a table, a small menu floats above it: add a row above or below, add a column left or right, and under ⋯, turn the header row on or off, delete the row or column, or delete the table. A table can't go inside another.

Email clients ignore stylesheets, so every cell carries its own style, and the editor shows the same:

```html
<table style="border-collapse: collapse;">
  <tbody>
    <tr>
      <th
        style="border: 1px solid #d4d4d4; padding: 6px 10px; vertical-align: top; background-color: #f5f5f5; font-weight: bold; text-align: left;"
      >
        Item
      </th>
      <th style="…">Price</th>
    </tr>
    <tr>
      <td style="border: 1px solid #d4d4d4; padding: 6px 10px; vertical-align: top;">{{Product}}</td>
      <td style="…">{{Price}}</td>
    </tr>
  </tbody>
</table>
```

- The table is as wide as its text, with no fixed column widths, so it fits a phone. Columns can't be dragged wider.
- A cell's text has no `<p>` around it, as in list items, and an empty cell is `<br>` so it keeps its height.
- Merge fields work in cells like anywhere else.
- A table pasted from Google Sheets, Excel or a web page is kept, in these styles; its cell backgrounds, widths and classes are dropped.
- In a right-to-left table, the first column is on the right and header cells align right. "Add column left" adds it on the left as you see it.

## Right-to-left languages

Each paragraph and heading takes its direction from its first letter, so an Arabic, Hebrew, Persian or Urdu paragraph runs right to left and an English one left to right, in the same email. Merge fields are skipped when deciding, so `{{First Name}} عزيزي` is right to left. Lists and quotes follow their first paragraph, so bullets and the quote bar sit on the correct side. In a right-to-left paragraph, right is the default alignment.

The HTML says so explicitly, because email clients handle `dir="rtl"` more reliably than `dir="auto"`:

```html
<p>Hello {{First Name}},</p>
<p dir="rtl">مرحبا بكم في متجرنا</p>
<ul dir="rtl">
  <li dir="rtl">إرجاع مجاني</li>
</ul>
```

A left-to-right editor writes no `dir` on left-to-right paragraphs. A right-to-left editor (`dir='rtl'`) writes `dir` on every block, since the email has no wrapper to inherit it from.

To override a paragraph, open the alignment menu and pick **Left-to-right** or **Right-to-left**; the choice sticks as the text changes. **Auto** goes back to following the text. Stored HTML whose `dir` disagrees with its text is treated as a choice and kept.

A stored email gets its `dir` attributes the first time it is edited and saved. Markdown has no way to store direction.

## Markdown

```jsx
<EmailEditor format='markdown' value={markdown} onChange={setMarkdown} />
```

With `format='markdown'` the editor is a text area where people see and write the Markdown itself, in a monospace font: `**bold**`, `# Heading`, `- item`, `[text](url)`. `value` and `onChange` carry exactly that text.

The toolbar writes the Markdown for them:

| Button                               | Writes                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Text style                           | `#` to `####` at the start of the line, or removes it                                             |
| Bold, Italic, Strikethrough (⌘B, ⌘I) | `**`, `_` or `~~` around the selection, or removes them                                           |
| Bulleted list, Numbered list, Quote  | `- `, `1. ` or `> ` at the start of each selected line, or removes them                           |
| Code block                           | ` ``` ` lines around the selected lines                                                           |
| Table                                | A two-column table to fill in, with "Column 1" selected                                           |
| Link                                 | `[selected text](url)`                                                                            |
| Image                                | Uploads through `onUploadImage`, showing `![Uploading photo.png…]()` until `![](url)` replaces it |
| Fields                               | `{{First Name}}`, with spaces around it                                                           |

- **Undo:** ⌘Z undoes a toolbar change like typing.
- **Images:** pasted and dropped images are uploaded as from the button. Base64 images in stored Markdown are uploaded on the first edit, as in HTML, or removed without `onUploadImage`.
- **What it can't do:** Markdown can't store colours, underline, alignment or image sizes, so there are no buttons for them. Merge fields are plain text, without chips.
- **Right-to-left text:** each line runs by its own first letter, so Arabic and English lines can be mixed.
- **The ref:** it has `insertMarker`, `insertText`, `getValue`, `flush` and `focus`. `editor` and `getHTML()` are `null`, and `textarea` is the text area.

## Theming

The stylesheet is plain CSS and the editor does not need Tailwind. It is not in a cascade layer, so in an app that does use Tailwind it wins over Tailwind's preflight. Every class starts with `lee-`. The toolbar measures itself as the editor resizes, so it stays on one row as long as it can: when space runs short, **Link** and **Image** show only their icons first (they are familiar), and **Fields** keeps its label longest. When the toolbar has to wrap anyway, as in a narrow sidebar, every label comes back and the group dividers go.

The editor draws no outer border, shadow or focus ring, and nothing around it lights up while typing. Put it in a container that draws the frame you want; its corners follow the container's `border-radius`. For example:

```css
.email-body {
  border: 1px solid #e5e5e5;
  border-radius: 10px;
}
```

The colours are neutral greys with a graphite accent. Override the custom properties on `.lee-editor`:

```css
.lee-editor {
  --lee-text: #171717;
  --lee-icon: #525252; /* toolbar icons */
  --lee-border: #e5e5e5; /* the line under the toolbar, menu borders */
  --lee-hover: #f0f0f0;
  --lee-active: #ededed; /* pressed toolbar button */
  --lee-active-text: #171717;
  --lee-focus: #171717; /* keyboard focus outline, Apply button */
  --lee-link: #1155cc; /* Gmail's link colour, which recipients see */
  --lee-field-bg: #f1f1f1; /* merge field chips */
  --lee-field-border: transparent;
  --lee-field-mark: #a3a3a3; /* the {{ and }} around a field name */
  --lee-font-size: 15px;
  --lee-min-height: 14rem;
  --lee-max-height: 28rem; /* the content scrolls past this */
}
```

## Helpers

`normalizeInput(html)`, `normalizeOutput(html)`, `isEmptyHtml(html)`, `hasDataImage(value)`, `removeDataImages(value, format)`, `markerText(name)`, `validateImage(file, { maxSize })`, `readAsDataURL(file)`, `dataImageToFile(url)`, `isDataImage(url)` and `isHttpUrl(url)` are exported for code that handles the same HTML outside the editor.

## Size

Measured as an app bundles it, minified, without React:

|                | Minified | Gzipped |
| -------------- | -------- | ------- |
| The editor     | 711 kB   | 194 kB  |
| The stylesheet | 12 kB    | 3 kB    |

About 70% of it is [Tiptap](https://tiptap.dev) and ProseMirror, the engine behind the formatted editor; the Markdown editor loads it too, since both are one component. This package's own code is about a tenth.

## Developing

```bash
npm install
npm run dev           # the example page, using the source
npm run lint
npm test              # unit tests for the helpers
npm run test:browser  # builds, then runs the example page in Chromium with Playwright
```

The browser tests need Playwright's Chromium (`npx playwright install chromium`). To use another Chromium, set `CHROMIUM_PATH`.

## Publishing

Releases publish from GitHub Actions (`.github/workflows/publish.yml`) with npm trusted publishing, so no npm token is stored anywhere.

1. Bump the version and push it:

   ```bash
   npm version minor
   ```

   ```bash
   git push origin main --follow-tags
   ```

2. On GitHub, publish a release for that tag (for example `v1.2.0`). The workflow checks the tag matches `package.json`, runs lint, the unit tests and the browser tests, and publishes.

The workflow can also be run by hand from the Actions tab. To publish from your own machine instead, `npm publish --access public` runs the same checks first.

## License

MIT. The Material Symbols icons are © Google, under the Apache License 2.0: `licenses/material-symbols.txt`.
