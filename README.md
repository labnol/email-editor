# @labnol/email-editor

A rich-text editor for composing email bodies in React, built on [Tiptap](https://tiptap.dev) 3. It writes email-safe HTML (inline styles, no classes), inserts `{{merge fields}}`, and uploads pasted, dropped and picked images through your own server.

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

| Prop                              | Default              |                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`                           | `''`                 | The HTML to show. When it changes to something the editor did not send, the editor loads it, so an HTML source view can edit the same value.                                                                                                                                                                                                                                     |
| `onChange(value)`                 |                      | Called with the content after the user stops typing for 300 ms, and right away on blur and unmount.                                                                                                                                                                                                                                                                              |
| `dir`                             | `'ltr'`              | `'rtl'` for an editor used mainly in Arabic, Hebrew, Persian or Urdu: mirrors the toolbar, and paragraphs with no letters run right to left. Every paragraph still follows its own text. Read once.                                                                                                                                                                              |
| `onUploadImage(file)`             |                      | Upload an image and resolve to its public `http(s)` URL, or to `{ url, width, height }` to write its size (scaled to at most 600 px wide for Outlook), or to `null` when you have already told the user why it failed. If it throws, `onError` gets the message. Without it, the image button is hidden and pasted images are ignored. `cloud-run/` has a sample upload service. |
| `onError(message)`                |                      | Show a message to the user. Gets the image checks and upload failures.                                                                                                                                                                                                                                                                                                           |
| `fields`                          |                      | Merge fields for the built-in **Fields** menu: strings, or `{ label, value }` when the inserted name differs from the label. One toolbar button however many there are; past six it adds a search box, and long names wrap to two lines.                                                                                                                                         |
| `placeholder`                     |                      | Shown while the editor is empty.                                                                                                                                                                                                                                                                                                                                                 |
| `editable`                        | `true`               |                                                                                                                                                                                                                                                                                                                                                                                  |
| `maxImageSize`                    | 4 MB                 | In bytes.                                                                                                                                                                                                                                                                                                                                                                        |
| `minHeight`, `maxHeight`          | `'14rem'`, `'28rem'` | The height of the empty editor below the toolbar, and the height past which the content scrolls. A CSS length, or a number of pixels.                                                                                                                                                                                                                                            |
| `className`, `style`, `ariaLabel` |                      | On the outer element and the editable area.                                                                                                                                                                                                                                                                                                                                      |

### Ref

```jsx
const ref = useRef(null);
<EmailEditor ref={ref} … />;

ref.current.insertMarker('Email'); // insert {{Email}} at the cursor
ref.current.insertText('Hello');
ref.current.getValue(); // the current HTML, without waiting for onChange
ref.current.flush(); // send a pending onChange now
ref.current.focus();
ref.current.editor; // the Tiptap editor
```

## More

- [The HTML it writes](docs/html.md): links, empty lines, merge fields, images, pasted content and what is dropped
- [Tables](docs/tables.md)
- [Right-to-left languages](docs/right-to-left.md)
- [Toolbar and tooltips](docs/toolbar.md)
- [Image upload service for Cloud Run](cloud-run/README.md), and the [Apps Script relay](apps-script/README.md) that calls it
- [Developing and publishing](docs/developing.md)

## Theming

The stylesheet is plain CSS, every class starts with `lee-`, and it is not in a cascade layer, so it wins over Tailwind's preflight. The colours are neutral greys with a graphite accent, in a system font at 15px. They are fixed.

The editor draws no outer border, shadow or focus ring. Put it in a container that draws the frame you want; its corners follow the container's `border-radius`:

```css
.email-body {
  border: 1px solid #e5e5e5;
  border-radius: 10px;
}
```

## Helpers

`normalizeInput(html)`, `normalizeOutput(html)`, `isEmptyHtml(html)`, `hasDataImage(value)`, `removeDataImages(value, format)`, `markerText(name)`, `validateImage(file, { maxSize })`, `readAsDataURL(file)`, `dataImageToFile(url)`, `isDataImage(url)` and `isHttpUrl(url)` are exported for code that handles the same HTML outside the editor.

## Size

The editor is 711 kB minified, 194 kB gzipped, without React; about 70% of it is Tiptap and ProseMirror. The stylesheet is 12 kB, 3 kB gzipped.

## License

MIT. The Material Symbols icons are © Google, under the Apache License 2.0: `licenses/material-symbols.txt`.
