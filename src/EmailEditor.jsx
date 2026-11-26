import { EditorContent, useEditor } from '@tiptap/react';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { createExtensions } from './extensions';
import { FieldsMenu } from './FieldsMenu';
import { hasDataImage, markerText, normalizeInput, normalizeOutput, removeDataImages } from './html';
import {
  dataImageToFile,
  DEFAULT_IMAGE_TYPES,
  DEFAULT_MAX_IMAGE_SIZE,
  isDataImage,
  readUpload,
  validateImage,
} from './image';
import { TableMenu } from './TableMenu';
import { Toolbar } from './Toolbar';
import { addPlaceholder, findPlaceholder, removePlaceholder } from './uploadPlaceholder';

// How long after the last keystroke onChange is called, in ms
const DEBOUNCE = 300;

const NOT_COPIED =
  'Some pasted images could not be copied. Save them to your computer and add them with the image button.';

/**
 * Text to insert so a merge field is separated from the words around it.
 * @param {import('@tiptap/core').Editor} editor
 * @param {string} text
 */
const spaced = (editor, text) => {
  const { from, to } = editor.state.selection;
  const { doc } = editor.state;
  const before = from > 1 ? doc.textBetween(from - 1, from, '\n', '\n') : '';
  const after = to < doc.content.size ? doc.textBetween(to, to + 1, '\n', '\n') : '';
  const lead = before && !/\s/.test(before) ? ' ' : '';
  const trail = !after || !/[\s.,;:!?)]/.test(after) ? ' ' : '';
  return `${lead}${text}${trail}`;
};

/**
 * Read the editor's content in the format the caller stores.
 * @param {import('@tiptap/core').Editor} editor
 * @param {'html' | 'markdown'} format
 */
const read = (editor, format) => {
  if (format === 'markdown') return editor.isEmpty ? '' : editor.getMarkdown();
  return normalizeOutput(editor.getHTML());
};

/**
 * Content and options for loading a stored value into the editor.
 * @param {string} value
 * @param {'html' | 'markdown'} format
 * @param {boolean} keepDataImages Keep base64 images, to upload them once the user edits. Without uploads they are removed.
 */
const toContent = (value, format, keepDataImages) => {
  const stored = keepDataImages ? String(value ?? '') : removeDataImages(value, format);
  return format === 'markdown'
    ? [stored, { contentType: 'markdown' }]
    : [normalizeInput(stored), { contentType: 'html' }];
};

/**
 * A rich-text editor for email bodies, stored as HTML or Markdown.
 *
 * @param {object} props
 * @param {'html' | 'markdown'} [props.format='html'] What `value` and `onChange` carry. Read once, when the editor is created.
 *   Markdown hides the toolbar items it cannot store: colours, underline, alignment and text direction.
 * @param {'ltr' | 'rtl'} [props.dir='ltr'] The editor's direction. 'rtl' mirrors the toolbar and sets the direction of
 *   paragraphs with no letters; every paragraph still follows its own text. Read once.
 * @param {string} [props.value] The HTML or Markdown to show. When it changes to something the editor did not send, the editor loads it.
 * @param {(value: string) => void} [props.onChange] Called with email-safe HTML (or Markdown) after the user stops typing for 300ms,
 *   and right away when the editor loses focus or unmounts
 * @param {(file: File) => Promise<string | { url: string, width?: number, height?: number } | null | undefined>} [props.onUploadImage]
 *   Upload an image and resolve to its public http(s) URL, or to `{ url, width, height }` with the stored image's size,
 *   which becomes its width and height attributes (at most 600 wide). Resolve to null when you have already told the user why it failed. Without it the image button is hidden
 *   and pasted or dropped images are ignored. Base64 images in pasted HTML are uploaded too, or removed without it.
 * @param {(message: string) => void} [props.onError] Show a message to the user, for example with a toast
 * @param {Array<string | { label: string, value?: string }>} [props.fields] Merge fields for the built-in "Insert field"
 *   menu, such as column names. One toolbar button however many there are; a search box appears past six.
 * @param {string} [props.placeholder]
 * @param {boolean} [props.editable=true]
 * @param {number} [props.maxImageSize] Largest image in bytes; 4MB by default
 * @param {string} [props.className]
 * @param {import('react').CSSProperties} [props.style]
 * @param {string} [props.ariaLabel='Email body']
 */
export const EmailEditor = forwardRef(
  (
    {
      format: initialFormat = 'html',
      dir: initialDir = 'ltr',
      value = '',
      onChange,
      onUploadImage,
      onError,
      fields,
      placeholder,
      editable = true,
      maxImageSize = DEFAULT_MAX_IMAGE_SIZE,
      className = '',
      style,
      ariaLabel = 'Email body',
    },
    ref
  ) => {
    // Callbacks live in refs so the editor, created once, always calls the latest ones
    // The format is fixed for the editor's lifetime
    const format = useRef(initialFormat === 'markdown' ? 'markdown' : 'html').current;
    const dir = useRef(initialDir === 'rtl' ? 'rtl' : 'ltr').current;
    const props = useRef({});
    props.current = { onChange, onUploadImage, onError, maxImageSize };

    const fileInputRef = useRef(null);
    const timerRef = useRef(null);
    const pendingRef = useRef(null);
    const lastSentRef = useRef(value ?? '');
    const [uploading, setUploading] = useState(0);

    const report = useCallback((message) => {
      if (message) props.current.onError?.(message);
    }, []);

    const flush = useCallback(() => {
      clearTimeout(timerRef.current);
      timerRef.current = null;
      if (pendingRef.current === null) return;
      const html = pendingRef.current;
      pendingRef.current = null;
      props.current.onChange?.(html);
    }, []);

    const editorRef = useRef(null);

    // Upload one by one, each into its placeholder. getFile resolves to null when a pasted image cannot be copied.
    const runUploads = useCallback(
      async (pending) => {
        const upload = props.current.onUploadImage;
        let notCopied = 0;
        for (const { id, preview, getFile } of pending) {
          setUploading((count) => count + 1);
          try {
            const file = await getFile();
            const problem =
              file && validateImage(file, { maxSize: props.current.maxImageSize, types: DEFAULT_IMAGE_TYPES });
            const uploaded = file && !problem ? readUpload(await upload(file)) : null;
            const { current } = editorRef;
            if (!current || current.isDestroyed) continue;
            const where = findPlaceholder(current, id);
            removePlaceholder(current, id);
            if (!file) notCopied += 1;
            if (problem) report(problem);
            if (uploaded === null) continue;
            if (!uploaded) {
              report('Sorry the file could not be uploaded!');
              continue;
            }
            // Alt text starts empty, not the file name, which means nothing to a reader
            const image = { type: 'image', attrs: { ...uploaded, alt: '' } };
            current.commands.insertContentAt(where ?? current.state.selection.from, image, { updateSelection: false });
          } catch (error) {
            const { current } = editorRef;
            if (current && !current.isDestroyed) removePlaceholder(current, id);
            report(`Sorry the file could not be uploaded! ${error?.message ?? ''}`.trim());
          } finally {
            if (preview) URL.revokeObjectURL(preview);
            setUploading((count) => count - 1);
          }
        }
        if (notCopied) report(NOT_COPIED);
      },
      [report]
    );

    const uploadFiles = useCallback(
      async (files, pos) => {
        const editor = editorRef.current;
        if (!props.current.onUploadImage || !editor) return;

        // Check every file first, then show a placeholder for each where its image will go
        const accepted = [];
        files.forEach((file) => {
          const problem = validateImage(file, { maxSize: props.current.maxImageSize, types: DEFAULT_IMAGE_TYPES });
          if (problem) report(problem);
          else accepted.push(file);
        });
        const at = Math.min(typeof pos === 'number' ? pos : editor.state.selection.from, editor.state.doc.content.size);
        const pending = accepted.map((file) => {
          const preview = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '';
          return { preview, id: addPlaceholder(editor, at, preview), getFile: async () => file };
        });
        await runUploads(pending);
      },
      [report, runUploads]
    );

    // Images taken out of pasted HTML: upload each base64 one where it was; the rest (file: paths) cannot be copied
    const uploadPasted = useCallback(
      async (images) => {
        const editor = editorRef.current;
        if (!props.current.onUploadImage || !editor || editor.isDestroyed) return;
        const pending = images.map(({ src, pos }) => ({
          id: addPlaceholder(editor, pos, isDataImage(src) ? src : ''),
          getFile: async () => dataImageToFile(src),
        }));
        await runUploads(pending);
      },
      [runUploads]
    );

    // Base64 images in stored content stay on screen and are uploaded once the user edits, so opening an email
    // never uploads anything. If an upload fails, the image stays as it was.
    const uploadStored = useCallback(async () => {
      const editor = editorRef.current;
      const upload = props.current.onUploadImage;
      if (!upload || !editor || editor.isDestroyed) return;
      const sources = new Set();
      editor.state.doc.descendants((node) => {
        if (node.type.name === 'image' && isDataImage(node.attrs.src)) sources.add(node.attrs.src);
      });
      for (const src of sources) {
        const file = dataImageToFile(src);
        if (!file) continue;
        const problem = validateImage(file, { maxSize: props.current.maxImageSize, types: DEFAULT_IMAGE_TYPES });
        if (problem) {
          report(problem);
          continue;
        }
        setUploading((count) => count + 1);
        try {
          const uploaded = readUpload(await upload(file));
          const { current } = editorRef;
          if (!current || current.isDestroyed) return;
          if (uploaded === null) continue;
          if (!uploaded) {
            report('Sorry the file could not be uploaded!');
            continue;
          }
          const { tr } = current.state;
          current.state.doc.descendants((node, pos) => {
            if (node.type.name === 'image' && node.attrs.src === src) {
              // A size the stored HTML already had, or the user set, stays
              const size = node.attrs.width ? {} : { width: uploaded.width ?? null, height: uploaded.height ?? null };
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...size, src: uploaded.src });
            }
          });
          // Not an undo step: undoing it would bring the base64 image back
          current.view.dispatch(tr.setMeta('addToHistory', false));
        } catch (error) {
          report(`Sorry the file could not be uploaded! ${error?.message ?? ''}`.trim());
        } finally {
          setUploading((count) => count - 1);
        }
      }
    }, [report]);

    // True while stored content has base64 images that wait for the user's first edit
    const storedImagesRef = useRef(null);

    const allExtensions = useMemo(
      () =>
        createExtensions({
          format,
          direction: dir,
          placeholder,
          onFiles: onUploadImage ? uploadFiles : undefined,
          onPastedImages: onUploadImage ? uploadPasted : undefined,
        }),
      // Extensions are read once; changing them would recreate the editor and lose the undo history
      // eslint-disable-next-line react-hooks/exhaustive-deps
      []
    );

    const [initialContent, { contentType }] = toContent(value, format, Boolean(onUploadImage));
    if (storedImagesRef.current === null)
      storedImagesRef.current = Boolean(onUploadImage) && hasDataImage(initialContent);

    const editor = useEditor({
      extensions: allExtensions,
      content: initialContent,
      contentType,
      editable,
      immediatelyRender: true,
      shouldRerenderOnTransaction: false,
      editorProps: {
        attributes: { class: 'lee-content', 'aria-label': ariaLabel, 'aria-multiline': 'true', role: 'textbox' },
      },
      onUpdate: ({ editor: current }) => {
        if (storedImagesRef.current) {
          storedImagesRef.current = false;
          uploadStored();
        }
        const next = read(current, format);
        lastSentRef.current = next;
        pendingRef.current = next;
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(flush, DEBOUNCE);
      },
      onBlur: () => flush(),
    });

    editorRef.current = editor;

    // Send a pending change when the component unmounts
    useEffect(() => () => flush(), [flush]);

    // Load HTML that changed outside the editor, such as an edit in an HTML source view
    useEffect(() => {
      if (!editor || editor.isDestroyed) return;
      const next = value ?? '';
      if (next === lastSentRef.current) return;
      lastSentRef.current = next;
      if (format === 'html' && read(editor, format) === normalizeOutput(next)) return;
      clearTimeout(timerRef.current);
      pendingRef.current = null;
      const uploads = Boolean(props.current.onUploadImage);
      const [content, options] = toContent(next, format, uploads);
      editor.commands.setContent(content, { ...options, emitUpdate: false });
      storedImagesRef.current = uploads && hasDataImage(content);
    }, [editor, value, format]);

    useEffect(() => {
      if (editor && !editor.isDestroyed && editor.isEditable !== editable) editor.setEditable(editable, false);
    }, [editor, editable]);

    const insertText = useCallback(
      (text) => {
        if (!editor || !text) return;
        editor.chain().focus().insertContent(spaced(editor, text)).run();
        // focus() above waits a frame; a picker with its own input (the field search) needs the editor back now
        editor.view.focus();
      },
      [editor]
    );

    const insertMarker = useCallback((name) => insertText(markerText(name)), [insertText]);

    useImperativeHandle(
      ref,
      () => ({
        editor,
        insertMarker,
        insertText,
        focus: () => editor?.commands.focus(),
        getValue: () => (editor ? read(editor, format) : ''),
        getHTML: () => (editor ? normalizeOutput(editor.getHTML()) : ''),
        flush,
      }),
      [editor, insertMarker, insertText, flush, format]
    );

    const pickImage = () => fileInputRef.current?.click();

    const onFileInput = async (event) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = '';
      if (!files.length) return;
      if (editor && !editor.isFocused) editor.commands.focus();
      await uploadFiles(files);
    };

    if (!editor) return null;

    const toolbarEnd = fields?.length ? (
      <FieldsMenu fields={fields} onInsert={insertMarker} disabled={!editable} />
    ) : null;

    return (
      <div className={`lee-editor ${className}`.trim()} dir={dir} style={style} data-disabled={!editable || undefined}>
        <Toolbar
          editor={editor}
          format={format}
          canUploadImages={Boolean(onUploadImage)}
          uploading={uploading > 0}
          onPickImage={pickImage}
          end={toolbarEnd}
        />
        {onUploadImage && (
          <input
            ref={fileInputRef}
            type='file'
            accept={DEFAULT_IMAGE_TYPES.join(',')}
            multiple
            hidden
            tabIndex={-1}
            aria-hidden='true'
            onChange={onFileInput}
          />
        )}
        <EditorContent editor={editor} className='lee-scroll' />
        <TableMenu editor={editor} format={format} />
      </div>
    );
  }
);

EmailEditor.displayName = 'EmailEditor';
