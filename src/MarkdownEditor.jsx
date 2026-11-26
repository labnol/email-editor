import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';

import { FieldsMenu } from './FieldsMenu';
import { hasDataImage, markerText, removeDataImages } from './html';
import { dataImageToFile, DEFAULT_IMAGE_TYPES, DEFAULT_MAX_IMAGE_SIZE, readUpload, validateImage } from './image';
import { insertSpaced, toggleWrap } from './markdownText';
import { MarkdownToolbar } from './MarkdownToolbar';

const DEBOUNCE = 300;

// ![alt](data:image/...) in stored Markdown
const DATA_IMAGE = /!\[[^\]]*\]\(\s*<?(data:image\/[^)\s>]+)>?\s*\)/g;

let uploadCount = 0;

/**
 * Apply an edit to a textarea as one step the browser can undo. execCommand is the only way to change a textarea's
 * text and keep its undo history; where it isn't available, the text is set directly.
 * @param {HTMLTextAreaElement} textarea
 * @param {{ from: number, to: number, text: string, select: [number, number] }} edit
 */
const applyEdit = (textarea, { from, to, text, select }) => {
  textarea.focus();
  textarea.setSelectionRange(from, to);
  let done;
  try {
    done = document.execCommand('insertText', false, text);
  } catch {
    done = false;
  }
  if (!done) {
    textarea.setRangeText(text, from, to, 'end');
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }
  textarea.setSelectionRange(select[0], select[1]);
};

/**
 * The editor for format='markdown': the Markdown itself, in a plain text area, with a toolbar that inserts it.
 * Takes the same props as EmailEditor, and its ref has the same methods except `editor` and `getHTML`.
 */
export const MarkdownEditor = forwardRef(
  (
    {
      dir = 'ltr',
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
    const props = useRef({});
    props.current = { onChange, onUploadImage, onError, maxImageSize };
    const textareaRef = useRef(null);
    const fileInputRef = useRef(null);
    const timerRef = useRef(null);
    const pendingRef = useRef(null);
    const lastSentRef = useRef(value ?? '');
    const load = (stored) => (onUploadImage ? String(stored ?? '') : removeDataImages(stored, 'markdown'));
    const [text, setText] = useState(() => load(value));
    const textRef = useRef(text);
    textRef.current = text;
    const [uploading, setUploading] = useState(0);
    // Base64 images in stored Markdown are uploaded on the first edit, so opening an email never uploads anything
    const storedImagesRef = useRef(Boolean(onUploadImage) && hasDataImage(text));

    const report = useCallback((message) => {
      if (message) props.current.onError?.(message);
    }, []);

    const flush = useCallback(() => {
      clearTimeout(timerRef.current);
      timerRef.current = null;
      if (pendingRef.current === null) return;
      const next = pendingRef.current;
      pendingRef.current = null;
      props.current.onChange?.(next);
    }, []);

    const changed = useCallback(
      (next) => {
        textRef.current = next;
        setText(next);
        // Only blank lines and spaces is no email: sent as ''
        const sent = next.trim() ? next : '';
        lastSentRef.current = sent;
        pendingRef.current = sent;
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(flush, DEBOUNCE);
      },
      [flush]
    );

    // Change text that the user isn't typing, such as an upload finishing: not an undo step
    const replaceText = useCallback(
      (find, replacement) => {
        const { current } = textRef;
        const at = current.indexOf(find);
        if (at === -1) return;
        const textarea = textareaRef.current;
        const caret = textarea ? [textarea.selectionStart, textarea.selectionEnd] : null;
        changed(current.slice(0, at) + replacement + current.slice(at + find.length));
        if (caret && textarea === document.activeElement) {
          const shift = (position) => (position > at ? position + replacement.length - find.length : position);
          requestAnimationFrame(() => textarea.setSelectionRange(shift(caret[0]), shift(caret[1])));
        }
      },
      [changed]
    );

    const edit = useCallback((make) => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      applyEdit(textarea, make(textarea.value, textarea.selectionStart, textarea.selectionEnd));
    }, []);

    const insertText = useCallback(
      (insert) => {
        if (insert) edit((current, start, end) => insertSpaced(current, start, end, insert));
      },
      [edit]
    );
    const insertMarker = useCallback((name) => insertText(markerText(name)), [insertText]);

    // Each image gets a placeholder in the text, ![Uploading…](), replaced by ![](url) when its upload finishes
    const uploadFiles = useCallback(
      async (files) => {
        const upload = props.current.onUploadImage;
        if (!upload) return;
        const accepted = files.filter((file) => {
          const problem = validateImage(file, { maxSize: props.current.maxImageSize, types: DEFAULT_IMAGE_TYPES });
          report(problem);
          return !problem;
        });
        const pending = accepted.map((file) => {
          uploadCount += 1;
          return { file, token: `![Uploading ${file.name || 'image'} (${uploadCount})…]()` };
        });
        if (!pending.length) return;
        edit((current, start, end) => {
          const block = pending.map(({ token }) => token).join(' ');
          return insertSpaced(current, start, end, block);
        });
        for (const { file, token } of pending) {
          setUploading((count) => count + 1);
          try {
            const uploaded = readUpload(await upload(file));
            if (uploaded === false) report('Sorry the file could not be uploaded!');
            replaceText(token, uploaded ? `![](${uploaded.src})` : '');
          } catch (error) {
            replaceText(token, '');
            report(`Sorry the file could not be uploaded! ${error?.message ?? ''}`.trim());
          } finally {
            setUploading((count) => count - 1);
          }
        }
      },
      [edit, replaceText, report]
    );

    const uploadStored = useCallback(async () => {
      const upload = props.current.onUploadImage;
      if (!upload) return;
      const sources = new Set([...textRef.current.matchAll(DATA_IMAGE)].map((match) => match[1]));
      for (const src of sources) {
        const file = dataImageToFile(src);
        const problem =
          file && validateImage(file, { maxSize: props.current.maxImageSize, types: DEFAULT_IMAGE_TYPES });
        if (!file || problem) {
          report(problem);
          continue;
        }
        setUploading((count) => count + 1);
        try {
          const uploaded = readUpload(await upload(file));
          if (uploaded) while (textRef.current.includes(src)) replaceText(src, uploaded.src);
          else if (uploaded === false) report('Sorry the file could not be uploaded!');
        } catch (error) {
          report(`Sorry the file could not be uploaded! ${error?.message ?? ''}`.trim());
        } finally {
          setUploading((count) => count - 1);
        }
      }
    }, [replaceText, report]);

    const onInput = (event) => {
      changed(event.target.value);
      if (storedImagesRef.current) {
        storedImagesRef.current = false;
        uploadStored();
      }
    };

    // Send a pending change when the component unmounts
    useEffect(() => () => flush(), [flush]);

    // Load a value changed outside the editor
    useEffect(() => {
      const next = value ?? '';
      if (next === lastSentRef.current) return;
      lastSentRef.current = next;
      clearTimeout(timerRef.current);
      pendingRef.current = null;
      const loaded = props.current.onUploadImage ? next : removeDataImages(next, 'markdown');
      textRef.current = loaded;
      setText(loaded);
      storedImagesRef.current = Boolean(props.current.onUploadImage) && hasDataImage(loaded);
    }, [value]);

    useImperativeHandle(
      ref,
      () => ({
        editor: null,
        textarea: textareaRef.current,
        insertMarker,
        insertText,
        focus: () => textareaRef.current?.focus(),
        getValue: () => (textRef.current.trim() ? textRef.current : ''),
        getHTML: () => null,
        flush,
      }),
      [insertMarker, insertText, flush]
    );

    // ⌘B and ⌘I (Ctrl on Windows) as in the formatted editor
    const onKeyDown = (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'b' && key !== 'i') return;
      event.preventDefault();
      const [marker, placeholder] = key === 'b' ? ['**', 'bold text'] : ['_', 'italic text'];
      edit((current, start, end) => toggleWrap(current, start, end, marker, placeholder));
    };

    const onPaste = (event) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      // Text wins over a picture of it, as from Word or Excel
      if (!files.length || event.clipboardData.getData('text/plain').trim()) return;
      event.preventDefault();
      uploadFiles(files);
    };

    const onDrop = (event) => {
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      if (onUploadImage) uploadFiles(files);
    };

    const onFileInput = (event) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = '';
      if (files.length) uploadFiles(files);
    };

    return (
      <div
        className={`lee-editor lee-markdown ${className}`.trim()}
        dir={dir === 'rtl' ? 'rtl' : 'ltr'}
        style={style}
        data-disabled={!editable || undefined}
      >
        <MarkdownToolbar
          textareaRef={textareaRef}
          edit={edit}
          editable={editable}
          canUploadImages={Boolean(onUploadImage)}
          uploading={uploading > 0}
          onPickImage={() => fileInputRef.current?.click()}
          end={fields?.length ? <FieldsMenu fields={fields} onInsert={insertMarker} disabled={!editable} /> : null}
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
        <div className='lee-scroll'>
          <textarea
            ref={textareaRef}
            className='lee-content lee-source'
            value={text}
            onChange={onInput}
            onBlur={flush}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onDrop={onDrop}
            placeholder={placeholder}
            readOnly={!editable}
            aria-label={ariaLabel}
            dir={dir === 'rtl' ? 'rtl' : 'ltr'}
            spellCheck
          />
        </div>
      </div>
    );
  }
);

MarkdownEditor.displayName = 'MarkdownEditor';
