# @labnol/email-editor

A rich-text editor for composing email bodies in React, built on [Tiptap](https://tiptap.dev) 3. It writes email-safe HTML (inline styles, no classes) or Markdown, inserts `{{merge fields}}`, and uploads pasted, dropped and picked images through your own server.

```bash
npm install @labnol/email-editor
```

React 18 or 19 is a peer dependency. Tiptap comes with the package.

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
    renderMarkers={({ insertMarker }) => <MarkersPopover onPick={insertMarker} />}
    placeholder='Write your email. Use {{First Name}} and other fields to personalize it.'
  />
);
```

### Props

| Prop                                                  | Default                   |                                                                                                                                                                                                                                                     |
| ----------------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`                                               | `''`                      | The HTML (or Markdown) to show. When it changes to something the editor did not send, the editor loads it, so an HTML source view can edit the same value.                                                                                          |
| `onChange(value)`                                     |                           | Called with the content after the user stops typing for `debounce` ms, and right away on blur and unmount.                                                                                                                                          |
| `format`                                              | `'html'`                  | `'html'` or `'markdown'`. Read once, when the editor is created.                                                                                                                                                                                    |
| `debounce`                                            | `300`                     | Milliseconds.                                                                                                                                                                                                                                       |
| `onUploadImage(file)`                                 |                           | Upload an image and resolve to its public `http(s)` URL, or to `null` when you have already told the user why it failed. If it throws, `onError` gets the message. Without it, the image button is hidden and pasted or dropped images are ignored. |
| `onError(message)`                                    |                           | Show a message to the user. Gets the image checks and upload failures.                                                                                                                                                                              |
| `renderMarkers({ insertMarker, insertText, editor })` |                           | Render your merge-field picker at the end of the toolbar. `insertMarker('First Name')` inserts `{{First Name}}` with spaces around it.                                                                                                              |
| `placeholder`                                         |                           | Shown while the editor is empty.                                                                                                                                                                                                                    |
| `editable`                                            | `true`                    |                                                                                                                                                                                                                                                     |
| `toolbar`                                             | `DEFAULT_TOOLBAR`         | Groups of item ids: `heading`, `bold`, `italic`, `underline`, `strike`, `color`, `backgroundColor`, `link`, `image`, `blockquote`, `codeBlock`, `orderedList`, `bulletList`, `align`, `rtl`, `clear`, `undo`, `redo`.                               |
| `colors`                                              | `DEFAULT_COLORS`          | Swatches for text and background colour.                                                                                                                                                                                                            |
| `maxImageSize`                                        | 4 MB                      | In bytes.                                                                                                                                                                                                                                           |
| `imageTypes`                                          | PNG, JPEG, GIF, WebP, SVG | MIME types accepted for images.                                                                                                                                                                                                                     |
| `resizableImages`                                     | `true`                    | Drag handles on images. The size is saved as `width` and `height` attributes, which Outlook reads.                                                                                                                                                  |
| `autofocus`                                           | `false`                   |                                                                                                                                                                                                                                                     |
| `extensions`                                          |                           | Extra Tiptap extensions. Read once.                                                                                                                                                                                                                 |
| `className`, `style`, `ariaLabel`                     |                           | On the outer element and the editable area.                                                                                                                                                                                                         |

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

## The HTML it writes

- Colours, background colours and alignment are inline `style` attributes; right-to-left text is `dir="rtl"`. Email clients ignore classes.
- Links open in a new tab: `<a target="_blank" rel="noopener noreferrer" href="…">`. Typing `example.com` in the link box saves `https://example.com`, and an email address saves `mailto:`.
- An empty line is `<p><br></p>`, because email clients collapse `<p></p>`. An empty editor sends `''`.
- A single `&nbsp;` between words becomes a space so lines can wrap.
- `<<First Name>>` markers are kept as text. Without help, the browser's HTML parser would read `<First Name>` as a tag and drop it.
- Images get `style="max-width: 100%; height: auto;"`.

### What it drops

The editor keeps only what its toolbar can make. When it loads stored HTML, it drops anything else: tables, `<div>` layouts, `<font>` tags, classes, and `data:` images (email clients block those, so pasted images are uploaded instead). Keep a separate HTML source view for full email templates.

## Markdown

```jsx
<EmailEditor format='markdown' value={markdown} onChange={setMarkdown} />
```

`value` and `onChange` carry Markdown. Markdown cannot store colours, underline, alignment, text direction or image sizes, so those toolbar items are hidden (`DEFAULT_MARKDOWN_TOOLBAR`). Merge fields stay as `{{First Name}}`.

## Theming

The stylesheet is plain CSS, not in a cascade layer, so it wins over Tailwind's preflight. Every class starts with `lee-`. Override the custom properties on `.lee-editor`:

```css
.lee-editor {
  --lee-border: #d1d5db;
  --lee-focus: #3b82f6;
  --lee-font-size: 14px;
  --lee-min-height: 12rem;
  --lee-max-height: 24rem; /* the content scrolls past this */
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

```bash
npm version patch
npm publish --access public
```

`prepublishOnly` runs lint, the unit tests and the browser tests first.

## License

MIT
