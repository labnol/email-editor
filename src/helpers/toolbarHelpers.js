/**
 * Add https:// to a typed link, or mailto: to an email address. {{Fields}} and # anchors stay as they are.
 * @param {string} url
 */
export const withProtocol = (url) => {
  const value = url.trim();
  if (!value) return '';
  if (/^(https?:|mailto:|tel:|\{\{)/i.test(value) || value.startsWith('#')) return value;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  return `https://${value}`;
};
