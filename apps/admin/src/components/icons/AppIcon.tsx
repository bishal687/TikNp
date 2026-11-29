import { type ComponentType, type SVGProps } from 'react';
import { getIconComponent, type IconCategory, type IconName } from './iconRegistry';
import { getIconSize, type IconSizeToken } from './iconSizes';

export type IconColor =
  | 'primary'
  | 'secondary'
  | 'muted'
  | 'accent'
  | 'accent2'
  | 'active'
  | 'success'
  | 'warning'
  | 'error'
  | 'disabled'
  | 'inherit';

export interface AppIconProps extends Omit<SVGProps<SVGSVGElement>, 'color' | 'size'> {
  category: IconCategory;
  name: string;
  size?: IconSizeToken | number;
  color?: IconColor;
  /**
   * Duotone offset (TikTok-style). When enabled (default), a secondary-color
   * echo is drawn behind the icon so every icon reads as a two-tone mark while
   * the icon itself keeps its adaptive color (so it stays legible on solid
   * primary/danger buttons). Set `duotone={false}` to render a flat icon.
   */
  duotone?: boolean;
  strokeWidth?: number | string;
  className?: string;
  'aria-label'?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}

const colorClassMap: Record<Exclude<IconColor, 'inherit'>, string> = {
  primary: 'text-[var(--ds-text-primary)]',
  secondary: 'text-[var(--ds-text-secondary)]',
  muted: 'text-[var(--ds-text-muted)]',
  accent: 'text-[var(--ds-accent)]',
  accent2: 'text-[var(--ds-accent-2)]',
  active: 'text-[var(--ds-accent)]',
  success: 'text-[var(--ds-success)]',
  warning: 'text-[var(--ds-warning)]',
  error: 'text-[var(--ds-error)]',
  disabled: 'text-[var(--ds-text-muted)] opacity-50',
};

export const AppIcon = ({
  category,
  name,
  size = 'base',
  color = 'primary',
  duotone = true,
  strokeWidth = 2,
  className = '',
  style,
  'aria-label': ariaLabel,
  'aria-hidden': ariaHidden = false,
  ...props
}: AppIconProps) => {
  const IconComponent = getIconComponent(category, name);
  const iconSize = getIconSize(size);

  const colorClass = color === 'inherit' ? '' : colorClassMap[color];

  const computedStrokeWidth = typeof strokeWidth === 'number' ? strokeWidth : parseFloat(strokeWidth);

  const mergedStyle = duotone
    ? { filter: 'drop-shadow(1px 1px 0 rgba(var(--ds-accent-2-rgb), 0.85))', ...style }
    : style;

  return (
    <IconComponent
      ref={props.ref}
      width={iconSize}
      height={iconSize}
      strokeWidth={computedStrokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${colorClass} ${className}`}
      style={mergedStyle}
      aria-label={ariaLabel}
      aria-hidden={ariaHidden}
      {...props}
    />
  );
};

AppIcon.displayName = 'AppIcon';

export function createIcon<C extends IconCategory>(
  category: C,
  name: IconName<C>
): ComponentType<Omit<AppIconProps, 'category' | 'name'>> {
  return function SpecificIcon(props) {
    return <AppIcon category={category} name={String(name)} {...props} />;
  };
}

// Navigation icons
export const NavIcon = createIcon('navigation', 'home');
export const ExploreIcon = createIcon('navigation', 'explore');
export const ProfileIcon = createIcon('navigation', 'profile');
export const LiveIcon = createIcon('navigation', 'live');
export const MessagesIcon = createIcon('navigation', 'messages');
export const NotificationsIcon = createIcon('navigation', 'notifications');
export const CreateIcon = createIcon('navigation', 'create');
export const InboxIcon = createIcon('navigation', 'inbox');
export const SendIcon = createIcon('navigation', 'send');
export const CheckCheckIcon = createIcon('navigation', 'checkCheck');
export const RefreshIcon = createIcon('navigation', 'refresh');
export const ChevronUpIcon = createIcon('navigation', 'chevronUp');
export const ChevronDownIcon = createIcon('navigation', 'chevronDown');
export const LoadingIcon = createIcon('navigation', 'loader');
export const UserIcon = createIcon('navigation', 'user');
export const BookmarkIcon = createIcon('navigation', 'bookmark');
export const FlameIcon = createIcon('navigation', 'flame');
export const GamingIcon = createIcon('navigation', 'gaming');
export const HeadphonesIcon = createIcon('navigation', 'headphones');
export const PlaneIcon = createIcon('navigation', 'plane');
export const ShirtIcon = createIcon('navigation', 'shirt');
export const TrophyIcon = createIcon('navigation', 'trophy');
export const UtensilsIcon = createIcon('navigation', 'utensils');
export const LaptopIcon = createIcon('navigation', 'laptop');
export const ArrowUpRightIcon = createIcon('navigation', 'arrowUpRight');
export const MapPinIcon = createIcon('navigation', 'mapPin');
export const LinkIcon = createIcon('navigation', 'link');
export const ShieldOffIcon = createIcon('navigation', 'shieldOff');
export const FolderIcon = createIcon('navigation', 'folder');
export const FolderPlusIcon = createIcon('navigation', 'folderPlus');
export const FileTextIcon = createIcon('navigation', 'fileText');
export const GaugeIcon = createIcon('navigation', 'gauge');
export const ScaleIcon = createIcon('navigation', 'scale');
export const MessageSquareIcon = createIcon('navigation', 'messageSquare');
export const AwardIcon = createIcon('navigation', 'award');
export const BriefcaseIcon = createIcon('navigation', 'briefcase');
export const BuildingIcon = createIcon('navigation', 'building');
export const BookOpenIcon = createIcon('navigation', 'bookOpen');
export const BotIcon = createIcon('navigation', 'bot');
export const GitBranchIcon = createIcon('navigation', 'gitBranch');
export const LifeBuoyIcon = createIcon('navigation', 'lifeBuoy');
export const MegaphoneIcon = createIcon('navigation', 'megaphone');
export const PackageIcon = createIcon('navigation', 'pkg');
export const RocketIcon = createIcon('navigation', 'rocket');
export const ShieldAlertIcon = createIcon('navigation', 'shieldAlert');
export const TargetIcon = createIcon('navigation', 'target');
export const TicketIcon = createIcon('navigation', 'ticket');
export const TruckIcon = createIcon('navigation', 'truck');
export const XCircleIcon = createIcon('navigation', 'xCircle');
export const CheckCircleIcon = createIcon('navigation', 'checkCircle');
export const WalletIcon = createIcon('navigation', 'wallet');
export const SavedIcon = createIcon('navigation', 'saved');
export const SearchIcon = createIcon('navigation', 'search');
export const MoreIcon = createIcon('navigation', 'more');
export const HelpIcon = createIcon('navigation', 'help');
export const CoinsIcon = createIcon('navigation', 'coins');
export const SettingsIcon = createIcon('navigation', 'settings');
export const FriendsIcon = createIcon('navigation', 'friends');
export const LogoutIcon = createIcon('navigation', 'logout');
export const MenuIcon = createIcon('navigation', 'menu');
export const BackIcon = createIcon('navigation', 'back');
export const ForwardIcon = createIcon('navigation', 'forward');
export const CloseIcon = createIcon('navigation', 'close');

// Interaction icons
export const LikeIcon = createIcon('interactions', 'like');
export const CommentIcon = createIcon('interactions', 'comment');
export const ShareIcon = createIcon('interactions', 'share');
export const SaveIcon = createIcon('interactions', 'save');
export const VolumeIcon = createIcon('interactions', 'volume');
export const MuteIcon = createIcon('interactions', 'mute');
export const PlayIcon = createIcon('interactions', 'play');
export const PauseIcon = createIcon('interactions', 'pause');
export const FullscreenIcon = createIcon('interactions', 'fullscreen');
export const MusicIcon = createIcon('interactions', 'music');
export const FollowIcon = createIcon('interactions', 'follow');
export const BarChartIcon = createIcon('interactions', 'stats');
export const ActivityIcon = createIcon('interactions', 'activity');

// Content icons
export const VideoIcon = createIcon('content', 'video');
export const ImageIcon = createIcon('content', 'image');
export const UploadIcon = createIcon('content', 'upload');
export const CameraIcon = createIcon('content', 'camera');
export const CameraOffIcon = createIcon('content', 'cameraOff');
export const DurationIcon = createIcon('content', 'duration');
export const TrendingIcon = createIcon('content', 'trending');
export const HashtagIcon = createIcon('content', 'hashtag');
export const VerifiedIcon = createIcon('content', 'verified');
export const ExternalLinkIcon = createIcon('content', 'externalLink');
export const EditIcon = createIcon('content', 'edit');
export const DownloadIcon = createIcon('content', 'download');

// Wallet icons
export const WalletIconMain = createIcon('wallet', 'wallet');
export const CoinsIconMain = createIcon('wallet', 'coins');
export const CoinIcon = createIcon('wallet', 'coin');
export const BalanceIcon = createIcon('wallet', 'balance');
export const EarningsIcon = createIcon('wallet', 'earnings');
export const GiftIcon = createIcon('wallet', 'gift');
export const PaymentIcon = createIcon('wallet', 'payment');
export const ReceiptIcon = createIcon('wallet', 'receipt');
export const WithdrawIcon = createIcon('wallet', 'withdraw');
export const DepositIcon = createIcon('wallet', 'deposit');
export const ShieldIcon = createIcon('wallet', 'shield');
export const SparklesIcon = createIcon('wallet', 'sparkles');
export const ArrowDownLeftIcon = createIcon('wallet', 'withdraw');
export const MountainIcon = createIcon('wallet', 'mountain');
export const BanknoteIcon = createIcon('wallet', 'banknote');
export const PhoneIcon = createIcon('wallet', 'phone');
export const HistoryIcon = createIcon('wallet', 'history');

// Live icons
export const LiveMainIcon = createIcon('live', 'live');
export const ViewerIcon = createIcon('live', 'viewer');
export const ConnectionIcon = createIcon('live', 'connection');
export const DisconnectedIcon = createIcon('live', 'disconnected');
export const RecordingIcon = createIcon('live', 'recording');
export const LiveCameraIcon = createIcon('live', 'camera');
export const LiveCameraOffIcon = createIcon('live', 'cameraOff');
export const LiveMicIcon = createIcon('live', 'mic');
export const LiveMicOffIcon = createIcon('live', 'micOff');
export const LiveScreenIcon = createIcon('live', 'screen');
export const LiveSettingsIcon = createIcon('live', 'settings');
export const LiveServerIcon = createIcon('live', 'server');
export const LiveSignalIcon = createIcon('live', 'signal');
export const LiveStatsIcon = createIcon('live', 'stats');
export const LiveAnalyticsIcon = createIcon('live', 'analytics');
export const LiveActivityIcon = createIcon('live', 'activity');
export const LiveRefreshIcon = createIcon('live', 'refresh');
export const RotateCcwIcon = createIcon('live', 'rotateCcw');
export const LiveAlertIcon = createIcon('live', 'alert');
export const LiveErrorIcon = createIcon('live', 'error');
export const LiveInfoIcon = createIcon('live', 'info');
export const LivePlayIcon = createIcon('live', 'play');
export const LiveStopIcon = createIcon('live', 'stop');
export const LiveMaximizeIcon = createIcon('live', 'maximize');
export const LiveVolumeIcon = createIcon('live', 'volume');
export const LiveMuteIcon = createIcon('live', 'mute');
export const LiveChatIcon = createIcon('live', 'chat');
export const LiveSendIcon = createIcon('live', 'send');
export const LiveSparklesIcon = createIcon('live', 'sparkles');
export const LiveFlameIcon = createIcon('live', 'flame');
export const LiveGamingIcon = createIcon('live', 'gaming');
export const LiveMusicIcon = createIcon('live', 'music');
export const LiveEntertainmentIcon = createIcon('live', 'entertainment');
export const LiveEducationIcon = createIcon('live', 'education');
export const LiveLifestyleIcon = createIcon('live', 'lifestyle');
export const LiveTravelIcon = createIcon('live', 'travel');
export const LiveFoodIcon = createIcon('live', 'food');
export const LiveSportsIcon = createIcon('live', 'sports');
export const LiveClockIcon = createIcon('live', 'clock');
export const LiveScheduleIcon = createIcon('live', 'schedule');
export const LiveUsersIcon = createIcon('live', 'users');
export const LiveBadgeIcon = createIcon('live', 'badge');
export const LiveLinkIcon = createIcon('live', 'link');
export const LiveExternalLinkIcon = createIcon('live', 'externalLink');
export const LiveCopyIcon = createIcon('live', 'copy');
export const LiveCheckIcon = createIcon('live', 'check');
export const LiveCheckCheckIcon = createIcon('live', 'checkCheck');
export const LiveCloseIcon = createIcon('live', 'close');
export const LiveChevronDownIcon = createIcon('live', 'chevronDown');
export const LiveChevronRightIcon = createIcon('live', 'chevronRight');
export const LiveChevronLeftIcon = createIcon('live', 'chevronLeft');
export const LiveArrowLeftIcon = createIcon('live', 'arrowLeft');
export const LiveArrowRightIcon = createIcon('live', 'arrowRight');
export const LiveArrowUpIcon = createIcon('live', 'arrowUp');
export const LiveArrowDownIcon = createIcon('live', 'arrowDown');
export const LiveLoaderIcon = createIcon('live', 'loader');
export const LiveMoreIcon = createIcon('live', 'more');
export const LiveMenuIcon = createIcon('live', 'menu');
export const LiveSunIcon = createIcon('live', 'sun');
export const LiveMoonIcon = createIcon('live', 'moon');
export const LiveStarIcon = createIcon('live', 'star');
export const LiveStarHalfIcon = createIcon('live', 'starHalf');
export const LiveThumbsUpIcon = createIcon('live', 'thumbsUp');
export const LiveThumbsDownIcon = createIcon('live', 'thumbsDown');
export const LiveFlagIcon = createIcon('live', 'flag');
export const LiveMessageIcon = createIcon('live', 'message');
export const LiveZapIcon = createIcon('live', 'zap');

// Form icons
export const FormSearchIcon = createIcon('forms', 'search');
export const FormCloseIcon = createIcon('forms', 'close');
export const FormEyeIcon = createIcon('forms', 'eye');
export const FormEyeOffIcon = createIcon('forms', 'eyeOff');
export const FormCalendarIcon = createIcon('forms', 'calendar');
export const FormMailIcon = createIcon('forms', 'mail');
export const FormLockIcon = createIcon('forms', 'lock');
export const FormUserIcon = createIcon('forms', 'user');
export const FormKeyIcon = createIcon('forms', 'key');
export const FormGlobeIcon = createIcon('forms', 'globe');
export const FormInfoIcon = createIcon('forms', 'info');
export const FormWarningIcon = createIcon('forms', 'warning');
export const FormErrorIcon = createIcon('forms', 'error');
export const FormSuccessIcon = createIcon('forms', 'success');
export const FormChevronDownIcon = createIcon('forms', 'chevronDown');
export const FormChevronRightIcon = createIcon('forms', 'chevronRight');
export const FormChevronLeftIcon = createIcon('forms', 'chevronLeft');
export const FormUploadIcon = createIcon('forms', 'upload');
export const FormImageIcon = createIcon('forms', 'image');
export const FormVideoIcon = createIcon('forms', 'video');
export const FormMusicIcon = createIcon('forms', 'music');
export const FormPlayIcon = createIcon('forms', 'play');
export const FormPauseIcon = createIcon('forms', 'pause');
export const FormVolumeIcon = createIcon('forms', 'volume');
export const FormMuteIcon = createIcon('forms', 'mute');
export const FormDownloadIcon = createIcon('forms', 'download');
export const FormExternalLinkIcon = createIcon('forms', 'externalLink');
export const FormCopyIcon = createIcon('forms', 'copy');
export const FormEditIcon = createIcon('forms', 'edit');
export const FormDeleteIcon = createIcon('forms', 'delete');
export const FormCheckIcon = createIcon('forms', 'check');
export const FormXIcon = createIcon('forms', 'x');
export const FormPlusIcon = createIcon('forms', 'plus');
export const FormMinusIcon = createIcon('forms', 'minus');
export const FormMoreIcon = createIcon('forms', 'more');
export const FormSettingsIcon = createIcon('forms', 'settings');
export const FormShieldIcon = createIcon('forms', 'shield');
export const FormShieldCheckIcon = createIcon('forms', 'shieldCheck');
export const FormStarIcon = createIcon('forms', 'star');
export const FormStarHalfIcon = createIcon('forms', 'starHalf');
export const FormHeartIcon = createIcon('forms', 'heart');
export const FormBookmarkIcon = createIcon('forms', 'bookmark');
export const FormTagIcon = createIcon('forms', 'tag');
export const FormFilterIcon = createIcon('forms', 'filter');
export const FormSortIcon = createIcon('forms', 'sort');
export const FormGridIcon = createIcon('forms', 'grid');
export const FormListIcon = createIcon('forms', 'list');
export const FormLayoutListIcon = createIcon('forms', 'layoutList');
export const FormCalendarRangeIcon = createIcon('forms', 'calendarRange');
export const FormClockIcon = createIcon('forms', 'clock');
export const FormTimerIcon = createIcon('forms', 'timer');
export const FormAlarmIcon = createIcon('forms', 'alarm');
export const FormStopwatchIcon = createIcon('forms', 'stopwatch');
export const FormHourglassIcon = createIcon('forms', 'hourglass');
export const FormRefreshIcon = createIcon('forms', 'refresh');
export const FormRotateIcon = createIcon('forms', 'rotate');
export const FormExpandIcon = createIcon('forms', 'expand');
export const FormMinimizeIcon = createIcon('forms', 'minimize');
export const FormFullscreenIcon = createIcon('forms', 'fullscreen');
export const FormSunIcon = createIcon('forms', 'sun');
export const FormMoonIcon = createIcon('forms', 'moon');
export const FormPaletteIcon = createIcon('forms', 'palette');
export const FormLayersIcon = createIcon('forms', 'layers');
export const FormScanIcon = createIcon('forms', 'scan');
export const FormQrCodeIcon = createIcon('forms', 'qrCode');
export const FormBarcodeIcon = createIcon('forms', 'barcode');
export const FormBadgeIcon = createIcon('forms', 'badge');
export const FormVerifiedIcon = createIcon('forms', 'verified');
export const FormUsersIcon = createIcon('forms', 'users');
export const FormUserPlusIcon = createIcon('forms', 'userPlus');
export const FormUserMinusIcon = createIcon('forms', 'userMinus');
export const FormUserCheckIcon = createIcon('forms', 'userCheck');
export const FormUserXIcon = createIcon('forms', 'userX');
export const FormUserCircleIcon = createIcon('forms', 'userCircle');
export const FormUsersRoundIcon = createIcon('forms', 'usersRound');
export const FormGroupIcon = createIcon('forms', 'group');
export const FormTeamIcon = createIcon('forms', 'team');
export const FormCrowdIcon = createIcon('forms', 'crowd');
export const FormAudienceIcon = createIcon('forms', 'audience');
export const FormViewersIcon = createIcon('forms', 'viewers');
export const FormFollowersIcon = createIcon('forms', 'followers');
export const FormFollowingIcon = createIcon('forms', 'following');
export const FormFriendsIcon = createIcon('forms', 'friends');
export const FormContactsIcon = createIcon('forms', 'contacts');
export const FormNetworkIcon = createIcon('forms', 'network');
export const FormConnectionsIcon = createIcon('forms', 'connections');
export const FormLinkIcon = createIcon('forms', 'link');
export const FormUnlinkIcon = createIcon('forms', 'unlink');
export const FormChainIcon = createIcon('forms', 'chain');
export const FormChainBrokenIcon = createIcon('forms', 'chainBroken');
export const FormUnlockIcon = createIcon('forms', 'unlock');
export const FormPasswordIcon = createIcon('forms', 'password');
export const FormFingerprintIcon = createIcon('forms', 'fingerprint');
export const FormFaceIdIcon = createIcon('forms', 'faceId');
export const FormTouchIdIcon = createIcon('forms', 'touchId');
export const FormPasskeyIcon = createIcon('forms', 'passkey');
export const FormHardwareKeyIcon = createIcon('forms', 'hardwareKey');
export const FormSecurityIcon = createIcon('forms', 'security');
export const FormPrivacyIcon = createIcon('forms', 'privacy');
export const FormTwoFactorIcon = createIcon('forms', 'twoFactor');
export const FormBackupIcon = createIcon('forms', 'backup');
export const FormSyncIcon = createIcon('forms', 'sync');
export const FormCloudIcon = createIcon('forms', 'cloud');
export const FormCloudUploadIcon = createIcon('forms', 'cloudUpload');
export const FormCloudDownloadIcon = createIcon('forms', 'cloudDownload');
export const FormCloudOffIcon = createIcon('forms', 'cloudOff');
export const FormServerIcon = createIcon('forms', 'server');
export const FormDatabaseIcon = createIcon('forms', 'database');
export const FormHardDriveIcon = createIcon('forms', 'hardDrive');
export const FormCpuIcon = createIcon('forms', 'cpu');
export const FormMemoryIcon = createIcon('forms', 'memory');
export const FormWifiIcon = createIcon('forms', 'wifi');
export const FormWifiOffIcon = createIcon('forms', 'wifiOff');
export const FormSignalIcon = createIcon('forms', 'signal');
export const FormBluetoothIcon = createIcon('forms', 'bluetooth');
export const FormUsbIcon = createIcon('forms', 'usb');
export const FormHdmiIcon = createIcon('forms', 'hdmi');
export const FormPrinterIcon = createIcon('forms', 'printer');
export const FormScannerIcon = createIcon('forms', 'scan');
export const FormCameraIcon = createIcon('forms', 'camera');
export const FormMicrophoneIcon = createIcon('forms', 'microphone');
export const FormHeadphonesIcon = createIcon('forms', 'headphones');
export const FormSpeakerIcon = createIcon('forms', 'speaker');
export const FormVolumeIcon2 = createIcon('forms', 'volume2');
export const FormMuteIcon2 = createIcon('forms', 'mute2');
export const FormArrowUpIcon = createIcon('forms', 'arrowUp');
export const FormArrowDownIcon = createIcon('forms', 'arrowDown');
export const FormSparklesIcon = createIcon('forms', 'sparkles');
export const FormAtSignIcon = createIcon('forms', 'atSign');
export const FormGiftIcon = createIcon('forms', 'gift');
export const FormBellIcon = createIcon('forms', 'bell');
export const FormCheckCheckIcon = createIcon('forms', 'checkCheck');
export const FormMessageIcon = createIcon('forms', 'message');
export const FormFollowIcon = createIcon('forms', 'follow');
export const FormSendIcon = createIcon('forms', 'send');
export const FormReplyIcon = createIcon('forms', 'reply');
export const FormFlagIcon = createIcon('forms', 'flag');
export const FormSlidersIcon = createIcon('forms', 'sliders');
export const FormLanguagesIcon = createIcon('forms', 'languages');
export const FormBanIcon = createIcon('forms', 'ban');
export const FormHelpIcon = createIcon('forms', 'help');
export const FormSmartphoneIcon = createIcon('forms', 'smartphone');
export const FormCreditCardIcon = createIcon('forms', 'creditCard');
export const FormBanknoteIcon = createIcon('forms', 'banknote');
export const FormGripVerticalIcon = createIcon('forms', 'gripVertical');

// Status icons
export const StatusLoadingIcon = createIcon('status', 'loading');
export const StatusSuccessIcon = createIcon('status', 'success');
export const StatusErrorIcon = createIcon('status', 'error');
export const StatusWarningIcon = createIcon('status', 'warning');
export const StatusInfoIcon = createIcon('status', 'info');
export const StatusOnlineIcon = createIcon('status', 'online');
export const StatusOfflineIcon = createIcon('status', 'offline');
export const StatusBusyIcon = createIcon('status', 'busy');
export const StatusAwayIcon = createIcon('status', 'away');
export const StatusDndIcon = createIcon('status', 'dnd');
export const StatusRecordingIcon = createIcon('status', 'recording');
export const StatusStreamingIcon = createIcon('status', 'streaming');
export const StatusLiveIcon = createIcon('status', 'live');
export const StatusEndedIcon = createIcon('status', 'ended');
export const StatusPausedIcon = createIcon('status', 'paused');
export const StatusPlayingIcon = createIcon('status', 'playing');
export const StatusBufferingIcon = createIcon('status', 'buffering');
export const StatusConnectingIcon = createIcon('status', 'connecting');
export const StatusDisconnectedIcon = createIcon('status', 'disconnected');
export const StatusReconnectingIcon = createIcon('status', 'reconnecting');
export const StatusFailedIcon = createIcon('status', 'failed');
export const StatusVerifiedIcon = createIcon('status', 'verified');
export const StatusUnverifiedIcon = createIcon('status', 'unverified');
export const StatusPendingIcon = createIcon('status', 'pending');
export const StatusApprovedIcon = createIcon('status', 'approved');
export const StatusRejectedIcon = createIcon('status', 'rejected');
export const StatusCancelledIcon = createIcon('status', 'cancelled');
export const StatusCompletedIcon = createIcon('status', 'completed');
export const StatusInProgressIcon = createIcon('status', 'inProgress');
export const StatusQueuedIcon = createIcon('status', 'queued');
export const StatusProcessingIcon = createIcon('status', 'processing');
export const StatusUploadingIcon = createIcon('status', 'uploading');
export const StatusDownloadingIcon = createIcon('status', 'downloading');
export const StatusSyncingIcon = createIcon('status', 'syncing');
export const StatusBackedUpIcon = createIcon('status', 'backedUp');
export const StatusNotBackedUpIcon = createIcon('status', 'notBackedUp');
export const StatusEncryptedIcon = createIcon('status', 'encrypted');
export const StatusDecryptedIcon = createIcon('status', 'decrypted');
export const StatusSecureIcon = createIcon('status', 'secure');
export const StatusInsecureIcon = createIcon('status', 'insecure');
export const StatusPrivateIcon = createIcon('status', 'private');
export const StatusPublicIcon = createIcon('status', 'public');
export const StatusProtectedIcon = createIcon('status', 'protected');