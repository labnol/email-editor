import type { Editor } from '@tiptap/core';
import type { CSSProperties, ForwardRefExoticComponent, ReactElement, RefAttributes } from 'react';

import type { UploadResult } from './helpers';

export * from './helpers';

/**
 * A merge field: a name, or a label shown in the menu with the name inserted as `{{value}}`.
 * Fields with the same `group` are listed under that label; keep each group's fields together.
 */
export type Field = string | { label: string; value?: string; group?: string };

export interface EmailEditorProps {
  /** The HTML to show. A new value the editor did not send is loaded. */
  value?: string;
  /** Called with the HTML 300 ms after the user stops typing, and right away on blur and unmount. */
  onChange?: (value: string) => void;
  /** Upload an image and resolve to its public http(s) URL. Without it, images are off. */
  onUploadImage?: (file: File) => UploadResult | Promise<UploadResult>;
  /** Show a message to the user: image checks and upload failures. */
  onError?: (message: string) => void;
  /** The merge fields for the Fields menu and `{{` autocomplete. */
  fields?: Field[];
  placeholder?: string;
  /** Read once. */
  dir?: 'ltr' | 'rtl';
  editable?: boolean;
  /** In bytes. Default 4 MB. */
  maxImageSize?: number;
  /** A CSS length, or a number of pixels. Default `'14rem'`. */
  minHeight?: string | number;
  /** A CSS length, or a number of pixels. Default `'28rem'`. */
  maxHeight?: string | number;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

export interface EmailEditorHandle {
  /** The Tiptap editor, or `null` before it exists. */
  editor: Editor | null;
  /** Insert `{{name}}` at the cursor. */
  insertMarker: (name: string) => void;
  insertText: (text: string) => void;
  focus: () => void;
  /** The current HTML, without waiting for onChange. */
  getValue: () => string;
  getHTML: () => string;
  /** True while an image uploads: check it before sending. */
  isUploading: () => boolean;
  /** Fields in the text that are not in `fields`, such as `'Frist Name'`. */
  getUnknownFields: () => string[];
  /** Send a pending onChange now. */
  flush: () => void;
}

export const EmailEditor: ForwardRefExoticComponent<EmailEditorProps & RefAttributes<EmailEditorHandle>>;

export interface FieldsMenuProps {
  fields: Field[];
  onInsert: (name: string) => void;
  disabled?: boolean;
  label?: string;
  shortLabel?: string;
}

export function FieldsMenu(props: FieldsMenuProps): ReactElement | null;
