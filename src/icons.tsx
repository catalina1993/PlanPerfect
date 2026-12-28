import {
  ArrowLeft, ArrowRepeat, Award, Bell, BellFill, Bicycle, Book, BookFill, Brush, Calendar, Calendar2CheckFill,
  Calendar2WeekFill, Calendar3, CalendarCheck, Calendar2Event, Calendar2EventFill, Camera, Cart, ChatDots, Check2, Check2Square,
  CheckLg, ChevronLeft, ChevronRight, Clock, ClockFill, Copy, Cursor, DashLg, Download, Droplet, EmojiNeutral, EmojiFrown,
  EmojiSmile, Envelope, Eraser, ExclamationCircle, Eye, EyeFill, EyeSlash, FileEarmarkImage, FileEarmarkPdf,
  FileEarmarkText, Folder, FolderFill, Gear, GeoAlt, GeoAltFill, GraphUp, HourglassSplit, HouseDoor, HouseDoorFill, Images,
  Image as ImageIcon, JournalText, ListCheck, Lock, Magic, Moon, Pencil, People, PeopleFill, PlayFill, PlusCircle,
  PlusLg, QuestionCircle, Search, Send, ShieldCheck, Sliders, Stopwatch, Sun, Sunrise, Tag, Telephone, ThreeDotsVertical,
  Trash, TrophyFill, Upload, XLg, type Icon as BootstrapIcon,
} from 'react-bootstrap-icons'

/** The design uses Bootstrap Icons, so the app uses the same set under short names. */
const icons: Record<string, BootstrapIcon> = {
  back: ArrowLeft, repeat: ArrowRepeat, award: Award, bell: Bell, 'bell-fill': BellFill, bike: Bicycle, book: Book,
  'book-fill': BookFill, brush: Brush, calendar: Calendar, 'calendar-check-fill': Calendar2CheckFill,
  'calendar-week-fill': Calendar2WeekFill, calendar3: Calendar3, 'calendar-check': CalendarCheck, plan: Calendar2Event,
  'plan-fill': Calendar2EventFill, camera: Camera, cart: Cart, chat: ChatDots, check: Check2, 'check-square': Check2Square,
  'check-lg': CheckLg, left: ChevronLeft, right: ChevronRight, clock: Clock, 'clock-fill': ClockFill, copy: Copy, cursor: Cursor,
  download: Download, droplet: Droplet, okay: EmojiNeutral, hard: EmojiFrown, good: EmojiSmile, envelope: Envelope,
  eraser: Eraser, warn: ExclamationCircle, eye: Eye, 'eye-fill': EyeFill, 'eye-slash': EyeSlash, 'file-image': FileEarmarkImage,
  'file-pdf': FileEarmarkPdf, 'file-text': FileEarmarkText, folder: Folder, 'folder-fill': FolderFill, gear: Gear, geo: GeoAlt,
  'geo-fill': GeoAltFill, graph: GraphUp, hourglass: HourglassSplit, home: HouseDoor, 'home-fill': HouseDoorFill, images: Images,
  image: ImageIcon, journal: JournalText, 'list-check': ListCheck, lock: Lock, magic: Magic, moon: Moon, pencil: Pencil,
  people: People, 'people-fill': PeopleFill, play: PlayFill, create: PlusCircle, plus: PlusLg, minus: DashLg, sliders: Sliders, help: QuestionCircle, search: Search,
  send: Send, shield: ShieldCheck, stopwatch: Stopwatch, sun: Sun, sunrise: Sunrise, tag: Tag, phone: Telephone,
  dots: ThreeDotsVertical, trash: Trash, trophy: TrophyFill, upload: Upload, x: XLg,
}

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const C = icons[name] ?? icons.check
  return <C size={size} aria-hidden="true" focusable="false" />
}

export const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path d="M16.92 9.1875C16.92 8.6025 16.8675 8.04 16.77 7.5H9V10.695H13.44C13.245 11.7225 12.66 12.5925 11.7825 13.1775V15.255H14.46C16.02 13.815 16.92 11.7 16.92 9.1875Z" fill="#4285F4" />
    <path d="M8.99977 17.2502C11.2273 17.2502 13.0948 16.5152 14.4598 15.2552L11.7823 13.1777C11.0473 13.6727 10.1098 13.9727 8.99977 13.9727C6.85477 13.9727 5.03227 12.5252 4.37977 10.5752H1.63477V12.7052C2.99227 15.3977 5.77477 17.2502 8.99977 17.2502Z" fill="#34A853" />
    <path d="M4.38 10.5677C4.215 10.0727 4.1175 9.54773 4.1175 9.00023C4.1175 8.45273 4.215 7.92773 4.38 7.43273V5.30273H1.635C1.0725 6.41273 0.75 7.66523 0.75 9.00023C0.75 10.3352 1.0725 11.5877 1.635 12.6977L3.7725 11.0327L4.38 10.5677Z" fill="#FBBC05" />
    <path d="M8.99977 4.035C10.2148 4.035 11.2948 4.455 12.1573 5.265L14.5198 2.9025C13.0873 1.5675 11.2273 0.75 8.99977 0.75C5.77477 0.75 2.99227 2.6025 1.63477 5.3025L4.37977 7.4325C5.03227 5.4825 6.85477 4.035 8.99977 4.035Z" fill="#EA4335" />
  </svg>
)

export const FacebookLogo = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path d="M18 9.055C18 4.054 13.971 0 9 0C4.028 0 0 4.054 0 9.056C0 13.575 3.29 17.322 7.592 18V11.673H5.309V9.056H7.595V7.06C7.595 4.79 8.939 3.537 10.994 3.537C11.98 3.537 13.009 3.714 13.009 3.714V5.941H11.874C10.757 5.941 10.408 6.64 10.408 7.357V9.055H12.903L12.505 11.672H10.407V18C14.709 17.321 18 13.574 18 9.055Z" fill="#0866FF" />
  </svg>
)
