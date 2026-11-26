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
