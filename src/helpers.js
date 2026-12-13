// The helpers alone, without React or Tiptap, for a server that prepares or sends the email: @labnol/email-editor/helpers
export {
  hasDataImage,
  isEmptyHtml,
  markerText,
  normalizeInput,
  normalizeOutput,
  removeDataImages,
} from './helpers/html';
export {
  dataImageToFile,
  DEFAULT_IMAGE_TYPES,
  DEFAULT_MAX_IMAGE_SIZE,
  EMAIL_WIDTH,
  isDataImage,
  isHttpUrl,
  readAsDataURL,
  readUpload,
  validateImage,
} from './helpers/image';
export { wrapEmail } from './helpers/wrapEmail';
