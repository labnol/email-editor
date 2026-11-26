// Small stroke icons drawn for this package, sized by the toolbar's CSS.

const Svg = ({ children }) => (
  <svg
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2'
    strokeLinecap='round'
    strokeLinejoin='round'
    aria-hidden='true'
    focusable='false'
  >
    {children}
  </svg>
);

export const LinkIcon = () => (
  <Svg>
    <path d='M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1' />
    <path d='M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1' />
  </Svg>
);

export const ImageIcon = () => (
  <Svg>
    <rect x='3' y='4' width='18' height='16' rx='2' />
    <circle cx='9' cy='10' r='1.5' />
    <path d='m21 16-5-5L5 20' />
  </Svg>
);

export const QuoteIcon = () => (
  <Svg>
    <path d='M4 6v12' />
    <path d='M9 8h11M9 12h11M9 16h7' />
  </Svg>
);

export const CodeBlockIcon = () => (
  <Svg>
    <path d='m9 8-4 4 4 4M15 8l4 4-4 4' />
  </Svg>
);

export const OrderedListIcon = () => (
  <Svg>
    <path d='M10 6h10M10 12h10M10 18h10' />
    <path d='M4 5h1v4M4 9h2' />
    <path d='M4 15h2l-2 3h2' />
  </Svg>
);

export const BulletListIcon = () => (
  <Svg>
    <path d='M9 6h11M9 12h11M9 18h11' />
    <circle cx='4.5' cy='6' r='1' fill='currentColor' />
    <circle cx='4.5' cy='12' r='1' fill='currentColor' />
    <circle cx='4.5' cy='18' r='1' fill='currentColor' />
  </Svg>
);

const AlignIcon = ({ lines }) => (
  <Svg>
    {lines.map(([x1, x2], row) => {
      const d = `M${x1} ${6 + row * 4}h${x2 - x1}`;
      return <path key={d} d={d} />;
    })}
  </Svg>
);

export const AlignLeftIcon = () => (
  <AlignIcon
    lines={[
      [4, 20],
      [4, 14],
      [4, 20],
      [4, 14],
    ]}
  />
);
export const AlignCenterIcon = () => (
  <AlignIcon
    lines={[
      [4, 20],
      [7, 17],
      [4, 20],
      [7, 17],
    ]}
  />
);
export const AlignRightIcon = () => (
  <AlignIcon
    lines={[
      [4, 20],
      [10, 20],
      [4, 20],
      [10, 20],
    ]}
  />
);
export const AlignJustifyIcon = () => (
  <AlignIcon
    lines={[
      [4, 20],
      [4, 20],
      [4, 20],
      [4, 20],
    ]}
  />
);

export const RtlIcon = () => (
  <Svg>
    <path d='M14 4v12M18 4v12M18 4h-5.5a3.5 3.5 0 0 0 0 7H14' />
    <path d='M20 20H5m3-3-3 3 3 3' />
  </Svg>
);

export const ClearIcon = () => (
  <Svg>
    <path d='M6 5h12M12 5 8 19' />
    <path d='m15 14 5 5m0-5-5 5' />
  </Svg>
);

export const UndoIcon = () => (
  <Svg>
    <path d='M9 14 4 9l5-5' />
    <path d='M4 9h11a5 5 0 0 1 0 10h-3' />
  </Svg>
);

export const RedoIcon = () => (
  <Svg>
    <path d='m15 14 5-5-5-5' />
    <path d='M20 9H9a5 5 0 0 0 0 10h3' />
  </Svg>
);

export const TextColorIcon = ({ color }) => (
  <Svg>
    <path d='m7 16 5-12 5 12M9 11h6' />
    <path d='M4 20h16' stroke={color || 'currentColor'} strokeWidth='3' />
  </Svg>
);

export const BackgroundColorIcon = ({ color }) => (
  <Svg>
    <path d='m9 11 6-6 3 3-6 6H9z' />
    <path d='m9 14-2 2' />
    <path d='M4 20h16' stroke={color || 'currentColor'} strokeWidth='3' />
  </Svg>
);

export const ChevronIcon = () => (
  <Svg>
    <path d='m7 10 5 5 5-5' />
  </Svg>
);

export const SpinnerIcon = () => (
  <Svg>
    <path d='M12 3a9 9 0 1 0 9 9' />
  </Svg>
);
