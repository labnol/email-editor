# Email editor sample

A small React app that shows [`@labnol/email-editor`](https://www.npmjs.com/package/@labnol/email-editor). Write an email in the editor, then switch to **HTML** to see and edit the HTML it writes. Your edits to the HTML show up when you switch back.

Below the editor, **Raw HTML** shows what `onChange` sends to your app, which is what you store on your server when you save. It is email-safe: inline styles and no classes. It is indented here for reading; the saved HTML has no line breaks.

## Run it

You need [Node.js](https://nodejs.org) 20 or later. From the repository root:

```bash
cd sample
npm install
npm run dev
```

The app opens in your browser at http://localhost:5173.

## What to try

- Format text, add links, lists and tables, and insert merge fields from the **Fields** menu.
- Switch to **HTML**, change the markup, and switch back to see the change in the editor.
- Paste content from a web page or a document, then look at the HTML that is kept.

Image uploads are off in this sample because they need a server. To turn them on, pass `onUploadImage` to `EmailEditor`, a function that uploads the file and resolves to its public URL. See the package README.
