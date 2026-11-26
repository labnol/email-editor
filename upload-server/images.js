// The image types email clients show. Not SVG: Gmail does not display it, and it can carry scripts.
const SIGNATURES = [
  {
    type: 'image/png',
    extension: 'png',
    matches: (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  },
  { type: 'image/jpeg', extension: 'jpg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: 'image/gif', extension: 'gif', matches: (b) => ['GIF87a', 'GIF89a'].includes(b.toString('latin1', 0, 6)) },
  {
    type: 'image/webp',
    extension: 'webp',
    matches: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
  },
];

/**
 * Work out an image's type from its first bytes. The Content-Type header comes from the browser and cannot be trusted.
 * @param {Buffer} bytes
 * @returns {{ type: string, extension: string } | null}
 */
export const detectImage = (bytes) => {
  if (!Buffer.isBuffer(bytes) || bytes.length < 12) return null;
  const found = SIGNATURES.find(({ matches }) => matches(bytes));
  return found ? { type: found.type, extension: found.extension } : null;
};
