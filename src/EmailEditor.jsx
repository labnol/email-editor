import { EditorContent, useEditor } from '@tiptap/react';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { DEFAULT_COLORS } from './colors';
import { createExtensions } from './extensions';
import { FieldsMenu } from './FieldsMenu';
import { markerText, normalizeInput, normalizeOutput } from './html';
import { DEFAULT_IMAGE_TYPES, DEFAULT_MAX_IMAGE_SIZE, isHttpUrl, validateImage } from './image';
import { Toolbar } from './Toolbar';
import { DEFAULT_MARKDOWN_TOOLBAR, DEFAULT_MORE_ITEMS, DEFAULT_TOOLBAR } from './toolbar-items';
import { addPlaceholder, findPlaceholder, removePlaceholder } from './uploadPlaceholder';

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
 */
const toContent = (value, format) =>
  format === 'markdown' ? [value ?? '', { contentType: 'markdown' }] : [normalizeInput(value), { contentType: 'html' }];

/**
 * A rich-text editor for email bodies, stored as HTML or Markdown.
 *
 * @param {object} props
 * @param {'html' | 'markdown'} [props.format='html'] What `value` and `onChange` carry. Read once, when the editor is created.
 *   Markdown hides the toolbar items it cannot store: colours, underline, alignment and text direction.
 * @param {'ltr' | 'rtl'} [props.dir='ltr'] The editor's direction. 'rtl' mirrors the toolbar and sets the direction of
 *   paragraphs with no letters; every paragraph still follows its own text. Read once.
 * @param {string} [props.value] The HTML or Markdown to show. When it changes to something the editor did not send, the editor loads it.
 * @param {(value: string) => void} [props.onChange] Called with email-safe HTML (or Markdown) after the user stops typing for `debounce` ms,
 *   and right away when the editor loses focus or unmounts
 * @param {number} [props.debounce=300]
 * @param {(file: File) => Promise<string | null | undefined>} [props.onUploadImage] Upload an image and resolve to its public
 *   http(s) URL. Resolve to null when you have already told the user why it failed. Without it the image button is hidden
 *   and pasted or dropped images are ignored.
 * @param {(message: string) => void} [props.onError] Show a message to the user, for example with a toast
 * @param {Array<string | { label: string, value?: string }>} [props.fields] Merge fields for the built-in "Insert field"
 *   menu, such as column names. One toolbar button however many there are; a search box appears past six.
 * @param {(api: { insertMarker: (name: string) => void, insertText: (text: string) => void, editor: import('@tiptap/core').Editor }) => import('react').ReactNode} [props.renderMarkers]
 *   Render your own merge-field picker at the end of the toolbar instead of the built-in menu
 * @param {string} [props.placeholder]
 * @param {boolean} [props.editable=true]
 * @param {string[][]} [props.toolbar] Groups of toolbar item ids; see DEFAULT_TOOLBAR and DEFAULT_MARKDOWN_TOOLBAR
 * @param {string[]} [props.moreItems] What the toolbar's More menu holds: any of hardBreak, blockquote, codeBlock, strike, underline,
 *   rtl and clear. Default: hardBreak, strike, blockquote, codeBlock and clear.
 * @param {string[]} [props.colors] Swatches for text and background colour
 * @param {number} [props.maxImageSize] Largest image in bytes; 4MB by default
 * @param {string[]} [props.imageTypes] MIME types accepted for images
 * @param {boolean} [props.resizableImages=true] Show drag handles on images; the size is saved as width and height attributes
 * @param {boolean} [props.highlightFields=true] Show {{merge fields}} as light chips in the editor. Only on screen:
 *   the HTML and Markdown stay plain text. Read once.
 * @param {boolean} [props.autofocus=false]
 * @param {import('@tiptap/core').AnyExtension[]} [props.extensions] Extra Tiptap extensions. Read once, when the editor is created.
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
      debounce = 300,
      onUploadImage,
      onError,
      fields,
      renderMarkers,
      placeholder,
      editable = true,
      toolbar,
      moreItems = DEFAULT_MORE_ITEMS,
      colors = DEFAULT_COLORS,
      maxImageSize = DEFAULT_MAX_IMAGE_SIZE,
      imageTypes = DEFAULT_IMAGE_TYPES,
      resizableImages = true,
      highlightFields = true,
      autofocus = false,
      extensions,
      className = '',
      style,
      ariaLabel = 'Email body',
    },
    ref
  ) => {
    // Callbacks live in refs so the editor, created once, always calls the latest ones
    // The format is fixed for the editor's lifetime, like its extensions
    const format = useRef(initialFormat === 'markdown' ? 'markdown' : 'html').current;
    const dir = useRef(initialDir === 'rtl' ? 'rtl' : 'ltr').current;
    const props = useRef({});
    props.current = { onChange, onUploadImage, onError, maxImageSize, imageTypes, debounce };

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

    const uploadFiles = useCallback(
      async (files, pos) => {
        const upload = props.current.onUploadImage;
        const editor = editorRef.current;
        if (!upload || !editor) return;

        // Check every file first, then show a placeholder for each where its image will go
        const accepted = [];
        files.forEach((file) => {
          const problem = validateImage(file, { maxSize: props.current.maxImageSize, types: props.current.imageTypes });
          if (problem) report(problem);
          else accepted.push(file);
        });
        const at = Math.min(typeof pos === 'number' ? pos : editor.state.selection.from, editor.state.doc.content.size);
        const pending = accepted.map((file) => {
          const preview = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '';
          return { file, preview, id: addPlaceholder(editor, at, preview) };
        });

        for (const { file, preview, id } of pending) {
          setUploading((count) => count + 1);
          try {
            const url = await upload(file);
            const { current } = editorRef;
            if (!current || current.isDestroyed) continue;
            const where = findPlaceholder(current, id);
            removePlaceholder(current, id);
            if (!url) continue;
            if (!isHttpUrl(url)) {
              report('Sorry the file could not be uploaded!');
              continue;
            }
            // Alt text starts empty, not the file name, which means nothing to a reader
            const image = { type: 'image', attrs: { src: url.trim(), alt: '' } };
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
      },
      [report]
    );

    const allExtensions = useMemo(
      () =>
        createExtensions({
          format,
          highlightFields,
          direction: dir,
          placeholder,
          imageTypes,
          resizableImages,
          onFiles: onUploadImage ? uploadFiles : undefined,
          extensions,
        }),
      // Extensions are read once; changing them would recreate the editor and lose the undo history
      // eslint-disable-next-line react-hooks/exhaustive-deps
      []
    );

    const [initialContent, { contentType }] = toContent(value, format);

    const editor = useEditor({
      extensions: allExtensions,
      content: initialContent,
      contentType,
      editable,
      autofocus,
      immediatelyRender: true,
      shouldRerenderOnTransaction: false,
      editorProps: {
        attributes: { class: 'lee-content', 'aria-label': ariaLabel, 'aria-multiline': 'true', role: 'textbox' },
      },
      onUpdate: ({ editor: current }) => {
        const next = read(current, format);
        lastSentRef.current = next;
        pendingRef.current = next;
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(flush, props.current.debounce);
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
      const [content, options] = toContent(next, format);
      editor.commands.setContent(content, { ...options, emitUpdate: false });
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

    let toolbarEnd = null;
    if (renderMarkers) toolbarEnd = renderMarkers({ insertMarker, insertText, editor });
    else if (fields?.length) toolbarEnd = <FieldsMenu fields={fields} onInsert={insertMarker} disabled={!editable} />;

    return (
      <div className={`lee-editor ${className}`.trim()} dir={dir} style={style} data-disabled={!editable || undefined}>
        <Toolbar
          editor={editor}
          items={toolbar ?? (format === 'markdown' ? DEFAULT_MARKDOWN_TOOLBAR : DEFAULT_TOOLBAR)}
          moreItems={moreItems}
          colors={colors}
          canUploadImages={Boolean(onUploadImage)}
          uploading={uploading > 0}
          onPickImage={pickImage}
          end={toolbarEnd}
        />
        {onUploadImage && (
          <input
            ref={fileInputRef}
            type='file'
            accept={imageTypes.join(',')}
            multiple
            hidden
            tabIndex={-1}
            aria-hidden='true'
            onChange={onFileInput}
          />
        )}
        <EditorContent editor={editor} className='lee-scroll' />
      </div>
    );
  }
);

EmailEditor.displayName = 'EmailEditor';
