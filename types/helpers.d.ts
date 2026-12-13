/** Prepares stored HTML for the editor: keeps `<<markers>>` as text and reads headings and `<div>` lines. */
export function normalizeInput(html: string | null | undefined): string;
/** Turns HTML into the email-safe HTML that onChange sends. Returns `''` for an email with no text and no image. */
export function normalizeOutput(html: string | null | undefined): string;
/** True when the HTML has no text and no image. */
export function isEmptyHtml(html: string | null | undefined): boolean;
/** `markerText('First Name')` is `'{{First Name}}'`. A name that already has braces is kept. */
export function markerText(name: string): string;
export function hasDataImage(html: string | null | undefined): boolean;
export function removeDataImages(html: string | null | undefined): string;

/** Wraps a body in the editor's font, size and line height for sending. Returns `''` for an empty body. */
export function wrapEmail(html: string | null | undefined): string;

/** In bytes: 4 MB. */
export const DEFAULT_MAX_IMAGE_SIZE: number;
export const DEFAULT_IMAGE_TYPES: string[];
/** The width, in pixels, an image is scaled down to: 600. */
export const EMAIL_WIDTH: number;

/** An error message to show the user, or `null` when the file can be uploaded. */
export function validateImage(file: File, options?: { maxSize?: number; types?: string[] }): string | null;
export function readAsDataURL(file: Blob): Promise<string>;
export function isHttpUrl(url: unknown): boolean;
export function isDataImage(url: unknown): boolean;
/** A `File` for a base64 `data:` image, or `null` when the data is broken. */
export function dataImageToFile(url: string): File | null;

/** What `onUploadImage` may resolve to. `null` means the app has already told the user why the upload failed. */
export type UploadResult = string | { url: string; width?: number; height?: number } | null | undefined;
/** `null` for nothing, `false` for a URL that is not http(s). */
export function readUpload(result: UploadResult): { src: string; width?: number; height?: number } | null | false;
