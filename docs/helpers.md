# Helpers

The package exports the functions the editor uses, for code that handles the same HTML or images outside it, such as a server that sends the email. Import them from `@labnol/email-editor/helpers`, which loads no React or Tiptap and runs in Node, or from `@labnol/email-editor` with the editor.

```js
import { isEmptyHtml, normalizeOutput, wrapEmail } from '@labnol/email-editor/helpers';
```

## HTML

| Helper                   | What it does                                                                                                                                                                                                                                                                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `normalizeOutput(html)`  | Turns HTML into the email-safe HTML `onChange` sends: a `<div>` for each paragraph, `<div><br></div>` for blank lines, no `<div>` inside list items and single-paragraph cells, inline margins on lists and quotes, the editor's look inline on code blocks, hex colours, and `''` for an email with no text.                                   |
| `normalizeInput(html)`   | Prepares stored HTML for the editor. Keeps `<<First Name>>` markers as text, which the browser would otherwise read as a tag and drop, turns headings into bold paragraphs at the nearest text size, reads a `<div>` line as a paragraph, and drops the bold from a button's style, which saving writes back, so it doesn't become a Bold mark. |
| `isEmptyHtml(html)`      | True when the HTML has no text and no image, only blank lines, spaces and empty tags. Use it to stop an empty email from being sent.                                                                                                                                                                                                            |
| `markerText(name)`       | The text for a merge field: `markerText('First Name')` is `'{{First Name}}'`. A name that already has braces is kept as it is.                                                                                                                                                                                                                  |
| `hasDataImage(html)`     | True when the HTML has a base64 `data:` image.                                                                                                                                                                                                                                                                                                  |
| `removeDataImages(html)` | Removes base64 `data:` images, which email clients block.                                                                                                                                                                                                                                                                                       |

## Sending

| Helper            | What it does                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wrapEmail(html)` | Wraps an email body in a `<div>` with the editor's font, 15 px size and line height, so the inbox shows it as it was written. Call it on the merged HTML when the email is sent; store the HTML without it. Returns `''` for an empty body. The wrapper is `<div style="font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; line-height: 1.6;">`. |

## Images

| Helper                                    | What it does                                                                                                                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `validateImage(file, { maxSize, types })` | Checks a file before it is uploaded. Returns an error message to show the user, or `null` when the file is fine. By default it allows PNG, JPEG, GIF and WebP up to 4 MB.                     |
| `readUpload(result)`                      | Reads what `onUploadImage` resolved to, a URL or `{ url, width, height }`, and scales the size to fit a 600 px email. Returns `null` for nothing and `false` for a URL that is not `http(s)`. |
| `readAsDataURL(file)`                     | Reads a file as a `data:` URL, for an upload server that takes images as base64 in a JSON body.                                                                                               |
| `dataImageToFile(url)`                    | Turns a base64 `data:` image into a `File` that can be uploaded, or `null` when the data is broken.                                                                                           |
| `isDataImage(url)`                        | True for a base64 `data:` image.                                                                                                                                                              |
| `isHttpUrl(url)`                          | True for an `http(s)` URL. An upload must resolve to one.                                                                                                                                     |

## Constants

| Constant                 | Value                                                    |
| ------------------------ | -------------------------------------------------------- |
| `EMAIL_WIDTH`            | `600`, the widest an image is written, in pixels         |
| `DEFAULT_MAX_IMAGE_SIZE` | 4 MB, in bytes                                           |
| `DEFAULT_IMAGE_TYPES`    | `['image/png', 'image/jpeg', 'image/gif', 'image/webp']` |

## Fields menu

`FieldsMenu` is the editor's **Fields** button, exported to use in your own toolbar or form: `<FieldsMenu fields={fields} onInsert={(name) => …} />`. It takes the same `fields` as the editor, and calls `onInsert` with the name of the field picked.
