# @labnol/email-editor

A rich-text editor for composing email bodies in React, built on [Tiptap](https://tiptap.dev) 3. It writes email-safe HTML (inline styles, no classes) or Markdown, inserts `{{merge fields}}`, and uploads pasted, dropped and picked images through your own server.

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

| Prop                                                  | Default                                                       |                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`                                               | `''`                                                          | The HTML (or Markdown) to show. When it changes to something the editor did not send, the editor loads it, so an HTML source view can edit the same value.                                                                                                                                                                                                                                                                                               |
| `onChange(value)`                                     |                                                               | Called with the content after the user stops typing for `debounce` ms, and right away on blur and unmount.                                                                                                                                                                                                                                                                                                                                               |
| `format`                                              | `'html'`                                                      | `'html'` or `'markdown'`. Read once, when the editor is created.                                                                                                                                                                                                                                                                                                                                                                                         |
| `dir`                                                 | `'ltr'`                                                       | `'rtl'` for an editor used mainly in Arabic, Hebrew, Persian or Urdu: mirrors the toolbar, and paragraphs with no letters run right to left. Every paragraph still follows its own text. Read once.                                                                                                                                                                                                                                                      |
| `debounce`                                            | `300`                                                         | Milliseconds.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `onUploadImage(file)`                                 |                                                               | Upload an image and resolve to its public `http(s)` URL, or to `null` when you have already told the user why it failed. If it throws, `onError` gets the message. Without it, the image button is hidden and pasted or dropped images are ignored.                                                                                                                                                                                                      |
| `onError(message)`                                    |                                                               | Show a message to the user. Gets the image checks and upload failures.                                                                                                                                                                                                                                                                                                                                                                                   |
| `fields`                                              |                                                               | Merge fields for the built-in **Fields** menu: strings, or `{ label, value }` when the inserted name differs from the label. One toolbar button however many there are; past six it adds a search box, and long names wrap to two lines.                                                                                                                                                                                                                 |
| `renderMarkers({ insertMarker, insertText, editor })` |                                                               | Render your own merge-field picker at the end of the toolbar instead of the built-in menu. `insertMarker('First Name')` inserts `{{First Name}}` with spaces around it.                                                                                                                                                                                                                                                                                  |
| `placeholder`                                         |                                                               | Shown while the editor is empty.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `editable`                                            | `true`                                                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `toolbar`                                             | `DEFAULT_TOOLBAR`                                             | Groups of item ids: `undo`, `redo`, `heading`, `bold`, `italic`, `underline`, `color`, `backgroundColor`, `bulletList`, `orderedList`, `align`, `more`, `link`, `image`, and `spacer`, which pushes the groups after it to the right. `hardBreak` (a line break, like Shift+Enter), `strike`, `blockquote`, `codeBlock`, `clear` and `rtl` can also be buttons of their own. Text direction (Auto, left-to-right, right-to-left) is in the `align` menu. |
| `moreItems`                                           | `['hardBreak', 'strike', 'blockquote', 'codeBlock', 'clear']` | What the toolbar's **More** (⋯) menu holds: any of `hardBreak`, `blockquote`, `codeBlock`, `strike`, `underline`, `rtl` and `clear`.                                                                                                                                                                                                                                                                                                                     |
| `colors`                                              | `DEFAULT_COLORS`                                              | Swatches for text and background colour.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `maxImageSize`                                        | 4 MB                                                          | In bytes.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `imageTypes`                                          | PNG, JPEG, GIF, WebP                                          | MIME types accepted for images. Not SVG by default: Gmail does not display it.                                                                                                                                                                                                                                                                                                                                                                           |
| `resizableImages`                                     | `true`                                                        | Drag handles on images. The size is saved as `width` and `height` attributes, which Outlook reads.                                                                                                                                                                                                                                                                                                                                                       |
| `highlightFields`                                     | `true`                                                        | Show `{{merge fields}}` and `<<fields>>` as light chips in the editor. Only on screen: the HTML and Markdown stay plain text. Read once.                                                                                                                                                                                                                                                                                                                 |
| `autofocus`                                           | `false`                                                       |                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `extensions`                                          |                                                               | Extra Tiptap extensions. Read once.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `className`, `style`, `ariaLabel`                     |                                                               | On the outer element and the editable area.                                                                                                                                                                                                                                                                                                                                                                                                              |

### Ref

```jsx
const ref = useRef(null);
<EmailEditor ref={ref} … />;

ref.current.insertMarker('Email'); // insert {{Email}} at the cursor
ref.current.insertText('Hello');
ref.current.getValue(); // the current HTML or Markdown, without waiting for onChange
ref.current.flush(); // send a pending onChange now
ref.current.focus();
ref.current.editor; // the Tiptap editor
```

## Tooltips

Every toolbar button has a tooltip with its name. Tooltips appear after a short pause, move straight to the next button, show on keyboard focus too, and close on click or Escape. The usual keyboard shortcuts work (⌘B, ⌘I, ⌘U, ⌘Z and Tiptap's others) and buttons carry `aria-keyshortcuts` for screen readers, but the tooltips do not list them.

Tooltip colours: `--lee-tooltip-bg` and `--lee-tooltip-text`.

## The HTML it writes

- Colours, background colours and alignment are inline `style` attributes; right-to-left text is `dir="rtl"`. Email clients ignore classes.
- Links open in a new tab: `<a target="_blank" rel="noopener noreferrer" href="…">`. Typing `example.com` in the link box saves `https://example.com`, and an email address saves `mailto:`.
- An empty line is `<p><br></p>`, because email clients collapse `<p></p>`. An empty editor sends `''`.
- A single `&nbsp;` between words becomes a space so lines can wrap.
- A merge field is formatted as a whole. Bold, colour or a link applied to part of `{{First Name}}`, or crossing its edge, covers the whole field, and removing it from part removes it from all of it. Formatting inside a field would be lost when it fills in, and formatting across its edge would leave a tag open in the merged email.
- `<<First Name>>` markers are kept as text. Without help, the browser's HTML parser would read `<First Name>` as a tag and drop it.
- Images get `style="max-width: 100%; height: auto;"` and an empty `alt=""` (a file name such as IMG_2034.png means nothing to a reader).
- While an image uploads, a faded preview with a spinner shows where it will go. The preview is drawn over the document, not in it, so it never reaches `onChange` or the undo history; if the upload fails it disappears.

### What it drops

The editor keeps only what its toolbar can make. When it loads stored HTML, it drops anything else: tables, `<div>` layouts, `<font>` tags, classes, and `data:` images (email clients block those, so pasted images are uploaded instead). Keep a separate HTML source view for full email templates.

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

`value` and `onChange` carry Markdown. Markdown cannot store colours, underline, alignment, text direction or image sizes, so those toolbar items are hidden (`DEFAULT_MARKDOWN_TOOLBAR`). Merge fields stay as `{{First Name}}`.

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

`normalizeInput(html)`, `normalizeOutput(html)`, `isEmptyHtml(html)`, `markerText(name)`, `validateImage(file, { maxSize })`, `readAsDataURL(file)` and `isHttpUrl(url)` are exported for code that handles the same HTML outside the editor.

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
