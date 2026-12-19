# React Email Editor with Merge Fields and Image Uploads

A rich-text email editor for React. It writes email-safe HTML, inserts `{{merge fields}}`, and uploads images through your own server.

It is the email editor in [Mail Merge](https://digitalinspiration.com/mail-merge), [Document Studio](https://digitalinspiration.com/document-studio), [Forms Studio](https://digitalinspiration.com/forms-studio) and [Form Notifications](https://digitalinspiration.com/form-notifications), Google Workspace add-ons by [Digital Inspiration](https://digitalinspiration.com/) with 50 million installs.

![The editor with an order email: merge fields as chips, a full-width table and a blue Track your order button](docs/images/editor.png)

## Features

- **Merge fields:** type `{{` or pick from the **Fields** menu. A field that isn't in your list shows in amber.
- **Email-safe HTML:** inline styles only, so Gmail, Outlook and Apple Mail show the email as written.
- **Images:** pick, paste or drop them; they upload through your server. Resize, align, add alt text or a link.
- **Buttons:** a tappable call-to-action, whose link can be a merge field.
- **Tables, lists, quotes, colours, text sizes and alignment.**
- **Gmail drafts** keep their fonts, sizes and colours.
- **Right-to-left text** in Arabic, Hebrew, Persian and Urdu.

![The Fields menu, with a search box and fields under group headings](docs/images/fields.png)

![A button's Color menu: black or one of six strong colours behind its white text](docs/images/button.png)

## Install

```bash
npm install @labnol/email-editor
```

React 18 or 19 is a peer dependency. Tiptap and TypeScript types come with the package.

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

| Prop                              | Default              |                                                                                  |
| --------------------------------- | -------------------- | -------------------------------------------------------------------------------- |
| `value`                           | `''`                 | The HTML to show. Set it from outside and the editor loads it.                   |
| `onChange(value)`                 |                      | Called with the HTML 300 ms after typing stops, and right away on blur.          |
| `fields`                          |                      | Merge fields: strings, or `{ label, value, group }` to list them under headings. |
| `onUploadImage(file)`             |                      | Uploads an image and resolves to its URL. Without it, images are off.            |
| `onError(message)`                |                      | Shows image and upload errors to the user.                                       |
| `placeholder`                     |                      | Shown while the editor is empty.                                                 |
| `dir`                             | `'ltr'`              | `'rtl'` for an editor used mainly in a right-to-left language.                   |
| `editable`                        | `true`               |                                                                                  |
| `maxImageSize`                    | 4 MB                 | In bytes.                                                                        |
| `minHeight`, `maxHeight`          | `'14rem'`, `'28rem'` | The editor's height when empty, and where its content starts to scroll.          |
| `className`, `style`, `ariaLabel` |                      | On the outer element and the editable area.                                      |

[All props in full](docs/props.md), with what each accepts and returns.

### Ref

```jsx
const ref = useRef(null);
<EmailEditor ref={ref} … />;

ref.current.insertMarker('Email'); // insert {{Email}} at the cursor
ref.current.insertText('Hello');
ref.current.getValue(); // the current HTML, without waiting for onChange
ref.current.flush(); // send a pending onChange now
ref.current.isUploading(); // true while an image uploads: check it before sending the email
ref.current.getUnknownFields(); // ['Frist Name']: fields in the text that are not in `fields`; check it before sending too
ref.current.focus();
ref.current.editor; // the Tiptap editor
```

### Sending

The saved HTML sets no font, so wrap it when you send it, after the fields are filled in. Otherwise Gmail shows it in 13 px Arial and Outlook in Times New Roman.

```js
import { wrapEmail } from '@labnol/email-editor';

const body = wrapEmail(mergedHtml); // the editor's font, 15 px size and line height
```

Store what `onChange` sends, without the wrapper. On a server, import it from `@labnol/email-editor/helpers` ([Helpers](docs/helpers.md)); for Apps Script, use [`apps-script/wrap.js`](apps-script/wrap.js).

## Styling

Import `@labnol/email-editor/style.css` once. The editor has its own 1px light grey border and 10px corners; pass `style` to change them, such as `style={{ borderColor: '#d1d5db', borderRadius: 8 }}`. Don't put it in a container with `overflow: hidden`, which would cut off its menus.

## More

- [Props in full](docs/props.md)
- [The HTML it writes](docs/html.md): links, buttons, empty lines, merge fields, images, pasted content and what is dropped
- [Helpers](docs/helpers.md) for the same HTML and images outside the editor
- [Tables](docs/tables.md), [right-to-left languages](docs/right-to-left.md), and [the toolbar](docs/toolbar.md)
- [Image upload service for Cloud Run](cloud-run/README.md), and the [Apps Script sample](apps-script/README.md) that calls it
- [Developing and publishing](docs/developing.md)

## Size

711 kB minified, 194 kB gzipped, without React; about 70% of it is Tiptap and ProseMirror. The stylesheet is 12 kB, 3 kB gzipped.

## License

MIT. The toolbar's [Tabler Icons](https://tabler.io/icons) are © Paweł Kuna, under the MIT License (`licenses/tabler-icons.txt`), and its [Lucide](https://lucide.dev) icon is © Lucide Icons and Contributors, under the ISC License (`licenses/lucide-icons.txt`).
