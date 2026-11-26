// Icons from Lucide (ISC license, https://lucide.dev), drawn at one size and stroke so the toolbar reads as one set.
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold as BoldIcon,
  Braces,
  ChevronDown,
  Highlighter,
  Image,
  Italic as ItalicIcon,
  Link,
  List,
  ListOrdered,
  LoaderCircle,
  PilcrowLeft,
  Quote,
  Redo2,
  RemoveFormatting,
  SquareCode,
  Strikethrough as StrikeIcon,
  Type,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';

const ICON = { size: 18, strokeWidth: 1.75, 'aria-hidden': 'true', focusable: 'false' };

export const Bold = () => <BoldIcon {...ICON} />;
export const Italic = () => <ItalicIcon {...ICON} />;
export const Underline = () => <UnderlineIcon {...ICON} />;
export const Strike = () => <StrikeIcon {...ICON} />;
export const LinkIcon = () => <Link {...ICON} />;
export const ImageIcon = () => <Image {...ICON} />;
export const QuoteIcon = () => <Quote {...ICON} />;
export const CodeBlockIcon = () => <SquareCode {...ICON} />;
export const OrderedListIcon = () => <ListOrdered {...ICON} />;
export const BulletListIcon = () => <List {...ICON} />;
export const AlignLeftIcon = () => <AlignLeft {...ICON} />;
export const AlignCenterIcon = () => <AlignCenter {...ICON} />;
export const AlignRightIcon = () => <AlignRight {...ICON} />;
export const AlignJustifyIcon = () => <AlignJustify {...ICON} />;
export const RtlIcon = () => <PilcrowLeft {...ICON} />;
export const ClearIcon = () => <RemoveFormatting {...ICON} />;
export const UndoIcon = () => <Undo2 {...ICON} />;
export const RedoIcon = () => <Redo2 {...ICON} />;
export const FieldIcon = () => <Braces {...ICON} />;

export const ChevronIcon = () => <ChevronDown size={14} strokeWidth={2} aria-hidden='true' focusable='false' />;

export const SpinnerIcon = () => (
  <LoaderCircle className='lee-spin' size={18} strokeWidth={1.75} aria-hidden='true' focusable='false' />
);

// A colour icon with a bar under it showing the colour in use
const ColorIcon = ({ Icon, color }) => (
  <span className='lee-color-icon'>
    <Icon size={16} strokeWidth={1.75} aria-hidden='true' focusable='false' />
    <span className='lee-color-bar' style={color ? { backgroundColor: color } : undefined} />
  </span>
);

export const TextColorIcon = ({ color }) => <ColorIcon Icon={Type} color={color} />;
export const BackgroundColorIcon = ({ color }) => <ColorIcon Icon={Highlighter} color={color} />;
