import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

import { isHttpUrl } from '../helpers/image';

const filesKey = new PluginKey('emailImageFiles');
const pastedKey = new PluginKey('emailPastedImages');

/** True when clipboard HTML holds words, not only an image, as when copying from Word or a web page. */
const hasText = (html) => Boolean(html && new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim());

/**
 * Hands pasted and dropped files to `onFiles` instead of letting the browser insert them. When the clipboard also holds
 * text, the text is pasted and the files are ignored: Word and Excel add a picture of the selection.
 * Without `onFiles`, pasted and dropped files are ignored.
 */
export const ImageFiles = Extension.create({
  name: 'emailImageFiles',

  addOptions: () => ({ onFiles: null }),

  addProseMirrorPlugins() {
    const { onFiles } = this.options;
    const take = (data) => {
      const files = Array.from(data?.files ?? []);
      if (!files.length || hasText(data.getData('text/html'))) return null;
      return files;
    };
    return [
      new Plugin({
        key: filesKey,
        props: {
          handlePaste(_view, event) {
            const files = take(event.clipboardData);
            if (!files) return false;
            event.preventDefault();
            onFiles?.(files);
            return true;
          },
          handleDrop(view, event, _slice, moved) {
            if (moved) return false;
            const files = take(event.dataTransfer);
            if (!files) return false;
            event.preventDefault();
            onFiles?.(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
            return true;
          },
        },
      }),
    ];
  },
});

/**
 * @param {import('@tiptap/pm/model').Node | import('@tiptap/pm/model').Fragment} content
 * @param {import('@tiptap/pm/model').NodeType} type
 */
const sourcesIn = (content, type) => {
  const found = [];
  content.descendants((node) => {
    if (node.type === type) found.push(node.attrs.src);
  });
  return found;
};

/**
 * Takes images that are not on the web out of pasted and dropped HTML: base64 images, which email clients block,
 * and `file:` paths from desktop apps, which no one else can open. Linked http(s) images stay as they are.
 * The ones taken out are handed to `onImages` with where they were, so base64 ones can be uploaded;
 * without `onImages` they are just removed.
 */
export const PastedImages = Extension.create({
  name: 'emailPastedImages',

  addOptions: () => ({ onImages: null }),

  addProseMirrorPlugins() {
    const { onImages } = this.options;
    return [
      new Plugin({
        key: pastedKey,
        appendTransaction(transactions, _oldState, newState) {
          const type = newState.schema.nodes.image;
          if (!type) return null;
          const arrived = new Set();
          for (const tr of transactions) {
            if (!['paste', 'drop'].includes(tr.getMeta('uiEvent'))) continue;
            for (const step of tr.steps) {
              if (!step.slice) continue;
              sourcesIn(step.slice.content, type).forEach((src) => !isHttpUrl(src) && arrived.add(src));
            }
          }
          if (!arrived.size) return null;

          const found = [];
          newState.doc.descendants((node, pos) => {
            if (node.type === type && arrived.has(node.attrs.src)) found.push({ src: node.attrs.src, pos });
          });
          if (!found.length) return null;
          const { tr } = newState;
          for (const { pos } of [...found].reverse()) tr.delete(pos, pos + 1);
          const images = found.map(({ src, pos }) => ({ src, pos: tr.mapping.map(pos) }));
          // After this transaction is applied, so the positions are in the document the callback sees
          if (onImages) queueMicrotask(() => onImages(images));
          return tr;
        },
      }),
    ];
  },
});
