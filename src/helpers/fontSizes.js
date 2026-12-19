// The Text size menu, as the CSS keywords Gmail writes and every email client reads: 10, 18 and 32 pixels.
// An empty size is Normal, Gmail's 13px (small), which removes it.
export const TEXT_SIZES = [
  { name: 'Small', size: 'x-small' },
  { name: 'Normal', size: '' },
  { name: 'Large', size: 'large' },
  { name: 'Huge', size: 'xx-large' },
];

// <font size="1"> to <font size="7"> as CSS sizes
export const FONT_TAG_SIZES = ['x-small', 'small', 'medium', 'large', 'x-large', 'xx-large', 'xxx-large'];
