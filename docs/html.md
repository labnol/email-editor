# The HTML it writes

- Colours, background colours and alignment are inline `style` attributes; right-to-left text is `dir="rtl"`. Email clients ignore classes.
- Links open in a new tab: `<a target="_blank" rel="noopener noreferrer" href="…">`. Typing `example.com` in the link box saves `https://example.com`, and an email address saves `mailto:`.
- An empty line is `<p><br></p>`, because email clients collapse `<p></p>`. An email with no text and no image sends `''`, whatever tags it has left: blank lines, spaces, an empty list, quote or table.
- A single `&nbsp;` between words becomes a space so lines can wrap.
- `{{merge fields}}` and `<<fields>>` show as light chips in the editor. That is only on screen: the HTML keeps them as plain text.
- A merge field is formatted as a whole. Bold, colour or a link applied to part of `{{First Name}}`, or crossing its edge, covers the whole field, and removing it from part removes it from all of it. Formatting inside a field would be lost when it fills in, and formatting across its edge would leave a tag open in the merged email.
- `<<First Name>>` markers are kept as text. Without help, the browser's HTML parser would read `<First Name>` as a tag and drop it.
- Images get `style="max-width: 100%; height: auto;"` and an empty `alt=""` (a file name such as IMG_2034.png means nothing to a reader). Drag the handles on an image to resize it; the size is saved as `width` and `height` attributes, which Outlook reads.
- While an image uploads, a faded preview with a spinner shows where it will go. The preview is drawn over the document, not in it, so it never reaches `onChange` or the undo history; if the upload fails it disappears.

Tables and right-to-left text have their own pages: [Tables](tables.md), [Right-to-left languages](right-to-left.md).

## Pasted and dropped images

- **An image by itself**, such as a screenshot or a picture copied from a web page, is uploaded through `onUploadImage`, the same as one picked with the image button. A type email clients don't show, such as SVG or HEIC, gets the same message as from the button.
- **Linked images inside pasted content**, from a web page or Google Docs, stay as they are and keep loading from where they were.
- **Base64 images inside pasted content**, which some apps put on the clipboard, are uploaded through `onUploadImage`, because email clients block `data:` images.
- **Images from files on the computer** (`file:` paths, which Word and other desktop apps paste) are removed, since no one else can open them. `onError` gets one message: "Some pasted images could not be copied. Save them to your computer and add them with the image button."
- **Text with a picture of itself.** Word and Excel put both on the clipboard; the editor pastes the text.
- **Base64 images in stored content**, such as emails written in an editor that saved pasted images inline, stay on screen when the content loads and are uploaded the first time the user edits, so opening an email never uploads anything. Each `src` is then replaced with the uploaded URL, and the next `onChange` sends it. If an upload fails, the image stays as it was and `onError` gets the message.
- **Without `onUploadImage`**, pasted and dropped files are ignored, and base64 images are removed from pasted and stored content.

## What it drops

The editor keeps only what its toolbar can make. When it loads stored HTML, it drops anything else: `<div>` layouts, `<font>` tags, classes, cell colours and column widths. Base64 `data:` images are uploaded (see above), or removed when there is no `onUploadImage`. Keep a separate HTML source view for full email templates.
