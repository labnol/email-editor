// The Font menu: fonts every Windows and Mac computer has, each with fallbacks for phones. Outlook for Windows reads
// only the first, and shows Times New Roman when it is missing. One font is the whole email's, written by withFont.
export const FONT_FAMILIES = [
  { name: 'Sans Serif', family: 'Arial, Helvetica, sans-serif' },
  { name: 'Verdana', family: 'Verdana, Geneva, sans-serif' },
  { name: 'Tahoma', family: 'Tahoma, Verdana, sans-serif' },
  { name: 'Trebuchet', family: "'Trebuchet MS', Helvetica, sans-serif" },
  { name: 'Serif', family: "Georgia, 'Times New Roman', serif" },
  { name: 'Fixed width', family: "'Courier New', Courier, monospace" },
];

// Gmail's compose font
export const DEFAULT_FONT_FAMILY = FONT_FAMILIES[0].family;
