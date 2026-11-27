export const DEFAULT_MAX_IMAGE_SIZE = 4 * 1024 * 1024; // 4 MB

// The types Gmail and other email clients show. Not SVG: Gmail does not display it.
export const DEFAULT_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

/**
 * Format a byte count for a size limit message: "4MB", "512KB".
 * @param {number} bytes
 */
const formatSize = (bytes) => {
  if (bytes >= 1024 * 1024) return `${Math.round((bytes / (1024 * 1024)) * 10) / 10}MB`;
  return `${Math.round(bytes / 1024)}KB`;
};

/**
 * Check a file before it is uploaded.
 * @param {{ type?: string, size?: number } | null | undefined} file
 * @param {{ maxSize?: number, types?: string[] }} [options] types: the MIME types allowed
 * @returns {string | null} An error message, or null when the file can be uploaded
 */
export const validateImage = (file, { maxSize = DEFAULT_MAX_IMAGE_SIZE, types = DEFAULT_IMAGE_TYPES } = {}) => {
  if (!file) return 'Please select a file to upload';
  const { type = '', size = 0 } = file;
  if (!types.includes(type.toLowerCase())) return `Please select a valid image file (${type})`;
  if (size > maxSize) return `Please upload a file that is ${formatSize(maxSize)} or smaller.`;
  return null;
};

/**
 * Read a file as a data: URL, for servers that take images as base64 in a JSON body.
 * @param {Blob} file
 * @returns {Promise<string>}
 */
export const readAsDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

/**
 * True for an http(s) URL. Uploads must resolve to one: email clients block data: images.
 * @param {unknown} url
 */
export const isHttpUrl = (url) => typeof url === 'string' && /^https?:\/\/\S+$/i.test(url.trim());

/**
 * True for a base64 data: image, as some apps put in copied HTML.
 * @param {unknown} url
 */
export const isDataImage = (url) => typeof url === 'string' && /^data:image\/[\w.+-]+;base64,/i.test(url.trim());

/**
 * Turn a base64 data: image, as some apps put in copied HTML, into a file that can be uploaded.
 * @param {string} url
 * @returns {File | null} Null when it is not a base64 image or the data is broken
 */
export const dataImageToFile = (url) => {
  if (!isDataImage(url)) return null;
  try {
    const [, type, data] = url.trim().match(/^data:(image\/[\w.+-]+);base64,(.*)$/is);
    const binary = atob(data.replace(/\s/g, ''));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const extension = type.split('/')[1].toLowerCase().replace('jpeg', 'jpg').replace(/\+.*/, '');
    return new File([bytes], `image.${extension}`, { type: type.toLowerCase() });
  } catch {
    return null;
  }
};

// The width most email layouts and Gmail's reading pane give a message. An image's width attribute is capped at it,
// because Outlook on Windows ignores max-width and shows an image at its width attribute or its full size.
export const EMAIL_WIDTH = 600;

/**
 * Read what onUploadImage resolved to: a URL, or `{ url, width, height }` with the stored image's size in pixels.
 * The size becomes the image's width and height attributes, scaled to fit EMAIL_WIDTH.
 * @param {unknown} result
 * @returns {{ src: string, width?: number, height?: number } | null | false} null for nothing (the uploader
 *   already told the user), false for something that is not an http(s) URL
 */
export const readUpload = (result) => {
  if (result === null || result === undefined || result === '') return null;
  const url = typeof result === 'string' ? result : result?.url;
  if (!isHttpUrl(url)) return false;
  const image = { src: url.trim() };
  const width = Number(result?.width);
  const height = Number(result?.height);
  if (Number.isFinite(width) && width > 0) {
    const scale = Math.min(1, EMAIL_WIDTH / width);
    image.width = Math.round(width * scale);
    if (Number.isFinite(height) && height > 0) image.height = Math.max(1, Math.round(height * scale));
  }
  return image;
};
