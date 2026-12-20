// Tabler Icons (outline) by Paweł Kuna, MIT License: https://tabler.io/icons
// The license is in licenses/tabler-icons.txt. Path data copied from @tabler/icons 3.54.0.
// ImageIcon is Lucide's image-plus, FontIcon its type and ClearIcon its remove-formatting, ISC License: https://lucide.dev
// The license is in licenses/lucide-icons.txt. Path data copied from lucide-static 1.94.0.

const STROKE = 1.75; // Tabler draws at 2, which looks heavy at 20px

const Svg = ({ size = 20, className, children }) => (
  <svg
    viewBox='0 0 24 24'
    width={size}
    height={size}
    fill='none'
    stroke='currentColor'
    strokeWidth={STROKE}
    strokeLinecap='round'
    strokeLinejoin='round'
    className={className}
    aria-hidden='true'
    focusable='false'
  >
    {children}
  </svg>
);

// Draws `children` at `size` units, centred, for an icon drawn bigger than the toolbar's usual 16 of 24, whose
// (cx, cy) is its drawing's centre. The stroke is widened by as much, so its lines match the other icons'.
const Fit = ({ size, cx = 12, cy = 12, drawn, children }) => {
  const scale = size / drawn;
  return (
    <g transform={`translate(${12 - cx * scale} ${12 - cy * scale}) scale(${scale})`} strokeWidth={STROKE / scale}>
      {children}
    </g>
  );
};

export const UndoIcon = () => (
  <Svg>
    <path d='M9 14l-4 -4l4 -4' />
    <path d='M5 10h11a4 4 0 1 1 0 8h-1' />
  </Svg>
);

export const RedoIcon = () => (
  <Svg>
    <path d='M15 14l4 -4l-4 -4' />
    <path d='M19 10h-11a4 4 0 1 0 0 8h1' />
  </Svg>
);

export const Bold = () => (
  <Svg>
    <path d='M7 5h6a3.5 3.5 0 0 1 0 7h-6l0 -7' />
    <path d='M13 12h1a3.5 3.5 0 0 1 0 7h-7v-7' />
  </Svg>
);

export const Italic = () => (
  <Svg>
    <path d='M11 5l6 0' />
    <path d='M7 19l6 0' />
    <path d='M14 5l-4 14' />
  </Svg>
);

export const Underline = () => (
  <Svg>
    <path d='M7 5v5a5 5 0 0 0 10 0v-5' />
    <path d='M5 19h14' />
  </Svg>
);

export const Strike = () => (
  <Svg>
    <path d='M5 12l14 0' />
    <path d='M16 6.5a4 2 0 0 0 -4 -1.5h-1a3.5 3.5 0 0 0 0 7h2a3.5 3.5 0 0 1 0 7h-1.5a4 2 0 0 1 -4 -1.5' />
  </Svg>
);

export const BulletListIcon = () => (
  <Svg>
    <path d='M9 6l11 0' />
    <path d='M9 12l11 0' />
    <path d='M9 18l11 0' />
    <path d='M5 6l0 .01' />
    <path d='M5 12l0 .01' />
    <path d='M5 18l0 .01' />
  </Svg>
);

export const OrderedListIcon = () => (
  <Svg>
    <path d='M11 6h9' />
    <path d='M11 12h9' />
    <path d='M12 18h8' />
    <path d='M4 16a2 2 0 1 1 4 0c0 .591 -.5 1 -1 1.5l-3 2.5h4' />
    <path d='M6 10v-6l-2 2' />
  </Svg>
);

export const AlignLeftIcon = () => (
  <Svg>
    <path d='M4 6l16 0' />
    <path d='M4 12l10 0' />
    <path d='M4 18l14 0' />
  </Svg>
);

export const AlignCenterIcon = () => (
  <Svg>
    <path d='M4 6l16 0' />
    <path d='M8 12l8 0' />
    <path d='M6 18l12 0' />
  </Svg>
);

export const AlignRightIcon = () => (
  <Svg>
    <path d='M4 6l16 0' />
    <path d='M10 12l10 0' />
    <path d='M6 18l14 0' />
  </Svg>
);

export const AlignJustifyIcon = () => (
  <Svg>
    <path d='M4 6l16 0' />
    <path d='M4 12l16 0' />
    <path d='M4 18l10 0' />
  </Svg>
);

export const RtlIcon = () => (
  <Svg>
    <path d='M16 4h-6.5a3.5 3.5 0 0 0 0 7h.5' />
    <path d='M14 15v-11' />
    <path d='M10 15v-11' />
    <path d='M5 19h14' />
    <path d='M7 21l-2 -2l2 -2' />
  </Svg>
);

export const DividerIcon = () => (
  <Svg>
    <path d='M3 12l0 .01' />
    <path d='M7 12l10 0' />
    <path d='M21 12l0 .01' />
  </Svg>
);

export const QuoteIcon = () => (
  <Svg>
    <path d='M6 15h15' />
    <path d='M21 19h-15' />
    <path d='M15 11h6' />
    <path d='M21 7h-6' />
    <path d='M9 9h1a1 1 0 1 1 -1 1v-2.5a2 2 0 0 1 2 -2' />
    <path d='M3 9h1a1 1 0 1 1 -1 1v-2.5a2 2 0 0 1 2 -2' />
  </Svg>
);

export const CodeBlockIcon = () => (
  <Svg>
    <path d='M7 8l-4 4l4 4' />
    <path d='M17 8l4 4l-4 4' />
    <path d='M14 4l-4 16' />
  </Svg>
);

export const LinkIcon = () => (
  <Svg>
    <path d='M9 15l6 -6' />
    <path d='M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464' />
    <path d='M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463' />
  </Svg>
);

// Drawn 19 wide with its plus out at the top right, so brought to 16 and centred
export const ImageIcon = () => (
  <Svg>
    <Fit size={16} drawn={19} cx={12.5} cy={11.5}>
      <path d='M16 5h6' />
      <path d='M19 2v6' />
      <path d='M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5' />
      <path d='m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21' />
      <circle cx='9' cy='9' r='2' />
    </Fit>
  </Svg>
);

// Lucide's remove-formatting, a Tx. Drawn 16 tall, it is scaled to the 14 of Bold, Italic and Underline, as Font is.
export const ClearIcon = () => (
  <Svg>
    <Fit size={14} drawn={16}>
      <path d='M4 7V4h16v3' />
      <path d='M5 20h6' />
      <path d='M13 4 8 20' />
      <path d='m15 15 5 5' />
      <path d='m20 15-5 5' />
    </Fit>
  </Svg>
);

export const LtrIcon = () => (
  <Svg>
    <path d='M5 19h14' />
    <path d='M17 21l2 -2l-2 -2' />
    <path d='M16 4h-6.5a3.5 3.5 0 0 0 0 7h.5' />
    <path d='M14 15v-11' />
    <path d='M10 15v-11' />
  </Svg>
);

export const SearchIcon = () => (
  <Svg size={18}>
    <path d='M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0' />
    <path d='M21 21l-6 -6' />
  </Svg>
);

export const LineBreakIcon = () => (
  <Svg>
    <path d='M18 6v6a3 3 0 0 1 -3 3h-10l4 -4m0 8l-4 -4' />
  </Svg>
);

export const MoreIcon = () => (
  <Svg>
    <path d='M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' />
    <path d='M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' />
    <path d='M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' />
  </Svg>
);

export const ChevronIcon = () => (
  <Svg size={16}>
    <path d='M6 9l6 6l6 -6' />
  </Svg>
);

export const SpinnerIcon = () => (
  <Svg className='lee-spin'>
    <path d='M12 3a9 9 0 1 0 9 9' />
  </Svg>
);

// Lucide's type, a T with serifs. Drawn 16 tall, it is scaled to the 14 of Bold, Italic and Underline.
export const FontIcon = () => (
  <Svg>
    <Fit size={14} drawn={16}>
      <path d='M12 4v16' />
      <path d='M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2' />
      <path d='M9 20h6' />
    </Fit>
  </Svg>
);

// Tabler's text-size, a big T beside a small one, as Gmail's text size button
export const TextSizeIcon = () => (
  <Svg>
    <path d='M3 7v-2h13v2' />
    <path d='M10 5v14' />
    <path d='M12 19h-4' />
    <path d='M15 13v-1h6v1' />
    <path d='M18 12v7' />
    <path d='M17 19h2' />
  </Svg>
);

// Drawn for this editor, after the usual text colour control: an A over a solid bar
export const ColorIcon = () => (
  <Svg>
    <path d='M7 15l5 -11l5 11' />
    <path d='M8.8 11h6.4' />
    <rect x='4' y='18' width='16' height='3' rx='1' fill='currentColor' stroke='none' />
  </Svg>
);

// Tabler draws it 18 wide, bigger than its neighbours Link and Image
export const TableIcon = () => (
  <Svg>
    <Fit size={16} drawn={18}>
      <path d='M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14' />
      <path d='M3 10h18' />
      <path d='M10 3v18' />
    </Fit>
  </Svg>
);

export const AddRowAboveIcon = () => (
  <Svg>
    <path d='M4 18v-4a1 1 0 0 1 1 -1h14a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-14a1 1 0 0 1 -1 -1' />
    <path d='M12 9v-4' />
    <path d='M10 7l4 0' />
  </Svg>
);

export const AddRowBelowIcon = () => (
  <Svg>
    <path d='M20 6v4a1 1 0 0 1 -1 1h-14a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h14a1 1 0 0 1 1 1' />
    <path d='M12 15l0 4' />
    <path d='M14 17l-4 0' />
  </Svg>
);

export const AddColumnLeftIcon = () => (
  <Svg>
    <path d='M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-14a1 1 0 0 1 1 -1' />
    <path d='M5 12l4 0' />
    <path d='M7 10l0 4' />
  </Svg>
);

export const AddColumnRightIcon = () => (
  <Svg>
    <path d='M6 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-14a1 1 0 0 1 1 -1' />
    <path d='M15 12l4 0' />
    <path d='M17 10l0 4' />
  </Svg>
);

export const DeleteRowIcon = () => (
  <Svg>
    <path d='M20 6v4a1 1 0 0 1 -1 1h-14a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h14a1 1 0 0 1 1 1' />
    <path d='M10 16l4 4' />
    <path d='M10 20l4 -4' />
  </Svg>
);

export const DeleteColumnIcon = () => (
  <Svg>
    <path d='M6 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-14a1 1 0 0 1 1 -1' />
    <path d='M16 10l4 4' />
    <path d='M16 14l4 -4' />
  </Svg>
);

export const HeaderRowIcon = () => (
  <Svg>
    <path d='M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12' />
    <path d='M4 9l16 0' />
  </Svg>
);

export const FullWidthIcon = () => (
  <Svg>
    <path d='M7 8l-4 4l4 4' />
    <path d='M17 8l4 4l-4 4' />
    <path d='M3 12l18 0' />
  </Svg>
);

// Tabler's "click"
export const ButtonIcon = () => (
  <Svg>
    <path d='M3 12l3 0' />
    <path d='M12 3l0 3' />
    <path d='M7.8 7.8l-2.2 -2.2' />
    <path d='M16.2 7.8l2.2 -2.2' />
    <path d='M7.8 16.2l-2.2 2.2' />
    <path d='M12 12l9 3l-4 2l-2 4l-3 -9' />
  </Svg>
);

export const DeleteIcon = () => (
  <Svg>
    <path d='M4 7l16 0' />
    <path d='M10 11l0 6' />
    <path d='M14 11l0 6' />
    <path d='M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12' />
    <path d='M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3' />
  </Svg>
);

export const GripIcon = () => (
  <Svg size={12}>
    <path d='M8 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' />
    <path d='M8 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' />
    <path d='M8 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' />
    <path d='M14 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' />
    <path d='M14 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' />
    <path d='M14 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0' />
  </Svg>
);

export const PlusIcon = () => (
  <Svg size={10}>
    <path d='M12 5l0 14' />
    <path d='M5 12l14 0' />
  </Svg>
);

export const EditIcon = () => (
  <Svg size={18}>
    <path d='M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4' />
    <path d='M13.5 6.5l4 4' />
  </Svg>
);

export const OpenInNewIcon = () => (
  <Svg size={18}>
    <path d='M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6' />
    <path d='M11 13l9 -9' />
    <path d='M15 4h5v5' />
  </Svg>
);

export const LinkOffIcon = () => (
  <Svg size={18}>
    <path d='M17 22v-2' />
    <path d='M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464' />
    <path d='M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463' />
    <path d='M20 17h2' />
    <path d='M2 7h2' />
    <path d='M7 2v2' />
  </Svg>
);

export const CloseIcon = () => (
  <Svg size={18}>
    <path d='M18 6l-12 12' />
    <path d='M6 6l12 12' />
  </Svg>
);

export const CheckIcon = ({ className }) => (
  <Svg size={16} className={className}>
    <path d='M5 12l5 5l10 -10' />
  </Svg>
);
