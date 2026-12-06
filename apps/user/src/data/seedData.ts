import {
  ChatMessage,
  CoinPackage,
  Conversation,
  CreatorCoinAccount,
  CreatorGender,
  CreatorProfile,
  ExpenseGiftPackage,
  GiftCategory,
  GiftHistoryRecord,
  GiftItem,
  GiftRarity,
  HashtagSummary,
  LiveChatMessage,
  LiveSession,
  LiveTemplate,
  MusicTrack,
  NotificationCategory,
  NotificationItem,
  PostComment,
  SupporterEntry,
  AVYRAThemeMode,
  UserPreferencesState,
  VideoPost,
  WalletTransaction,
} from '../types/AVYRA';
import { computeGiftCoinSplit } from '../engine/AVYRAAlgorithms';

export const MY_USER_ID = 'me';

export const DEMO_VIDEO_URL = '/assets/media/demo_video.mp4';

export function getGenreCoverUrl(genreKey: string): string {
  switch (genreKey.toLowerCase()) {
    case 'comedy':
      return '/assets/images/img_genre_comedy.webp';
    case 'fashion':
      return '/assets/images/img_genre_fashion.webp';
    case 'food':
      return '/assets/images/img_genre_food.webp';
    case 'gaming':
      return '/assets/images/img_genre_gaming.webp';
    case 'music':
      return '/assets/images/img_genre_music.webp';
    case 'sports':
      return '/assets/images/img_genre_sports.webp';
    case 'technology':
    case 'tech':
      return '/assets/images/img_genre_technology.webp';
    case 'travel':
      return '/assets/images/img_genre_travel.webp';
    default:
      return '/assets/images/img_genre_lifestyle.webp';
  }
}

export function formatCompactCount(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(count);
}

export function getRarityColor(rarity: GiftRarity): string {
  switch (rarity) {
    case GiftRarity.COMMON:
      return '#94A3B8';
    case GiftRarity.RARE:
      return '#38BDF8';
    case GiftRarity.EPIC:
      return '#B388FF';
    case GiftRarity.LEGENDARY:
      return '#FFB703';
    case GiftRarity.EXCLUSIVE:
      return '#F23868';
  }
}

export const DEFAULT_USER_PREFERENCES: UserPreferencesState = {
  themeKey: AVYRAThemeMode.DARK,
  isLoggedIn: false,
  isGuest: true,
  authEmail: '',
  myDisplayName: 'Aarav Shrestha',
  myUsername: 'aarav_ktm',
  myBio: 'Kathmandu creator • Morning chiya, Himalayan trails & acoustic jams',
  myLocation: 'Kathmandu, Nepal',
  myFacebookUrl: 'https://facebook.com/aarav.ktm',
  myYoutubeUrl: 'https://youtube.com/@aarav_ktm',
  myWebsiteUrl: 'https://AVYRA.np/@aarav_ktm',
  myAvatarUrl: null,
  myFollowersCount: 4200,
  coinBalance: 2500,
  totalPurchasedCoins: 3500,
  totalSpentCoins: 1000,
  creatorEarnedCoins: 2410,
  hideBalance: false,
  privateAccount: false,
  allowComments: true,
  allowDuets: true,
  allowDownloads: true,
  showActivityStatus: true,
  pushLikes: true,
  pushComments: true,
  pushFollowers: true,
  pushLive: true,
  language: 'English (Nepal)',
  powerEfficiencyAuto: true,
  powerEfficiencyForced: false,
  hapticsEnabled: true,
  soundEffectsEnabled: true,
  screenTimeLimitMin: 60,
  accountStatus: 'active',
  backendHost: 'localhost',
  backendUseTls: false,
  apiPort: 3001,
  wsPort: 3001,
  webrtcPort: 8889,
  hlsPort: 8888,
  rtspPort: 8554,
  rtmpPort: 1935,
  mediamtxApiPort: 9997,
  minioPort: 9000,
};

export const SEED_CREATORS: CreatorProfile[] = [
  {
    id: 'c1',
    username: 'sita_pokhara',
    displayName: 'Sita Gurung',
    bio: 'Paragliding, Phewa sunrise & Annapurna trails from Pokhara.',
    location: 'Pokhara, Nepal',
    verified: true,
    followersCount: 148200,
    followingCount: 312,
    likesCount: 2410000,
    isFollowing: true,
    isBlocked: false,
    genreKey: 'travel',
    gender: 'female',
    isLiveNow: true,
    facebookUrl: 'https://facebook.com/sitapokhara',
    youtubeUrl: 'https://youtube.com/@sita_pokhara',
    websiteUrl: 'https://pokharatrails.np',
    joinedAt: 'Mar 2023',
  },
  {
    id: 'c2',
    username: 'momo_dai',
    displayName: 'Bikash Tamang',
    bio: 'Rating every momo stall from Patan to Jhamsikhel.',
    location: 'Lalitpur, Nepal',
    verified: true,
    followersCount: 92400,
    followingCount: 188,
    likesCount: 1350000,
    isFollowing: true,
    isBlocked: false,
    genreKey: 'food',
    gender: 'male',
    isLiveNow: false,
    joinedAt: 'May 2023',
  },
  {
    id: 'c3',
    username: 'sarangi_sessions',
    displayName: 'Prakash Gandharba',
    bio: 'Traditional Sarangi meets lo-fi Kathmandu rooftop beats.',
    location: 'Kathmandu, Nepal',
    verified: true,
    followersCount: 215000,
    followingCount: 94,
    likesCount: 4120000,
    isFollowing: false,
    isBlocked: false,
    genreKey: 'music',
    gender: 'male',
    isLiveNow: true,
    joinedAt: 'Jan 2023',
  },
  {
    id: 'c4',
    username: 'mustang_rider',
    displayName: 'Dipesh Thakali',
    bio: 'Upper Mustang moto-vlogs & Himalayan passes.',
    location: 'Jomsom, Mustang',
    verified: false,
    followersCount: 67800,
    followingCount: 205,
    likesCount: 890000,
    isFollowing: false,
    isBlocked: false,
    genreKey: 'travel',
    gender: 'male',
    isLiveNow: false,
    joinedAt: 'Sep 2023',
  },
  {
    id: 'c5',
    username: 'ktm_comedy_club',
    displayName: 'Roshni & Niraj',
    bio: 'Nepali family skits, New Road traffic & relatable humor.',
    location: 'Kathmandu, Nepal',
    verified: true,
    followersCount: 312000,
    followingCount: 120,
    likesCount: 6840000,
    isFollowing: true,
    isBlocked: false,
    genreKey: 'comedy',
    gender: 'duo',
    isLiveNow: false,
    joinedAt: 'Feb 2023',
  },
  {
    id: 'c6',
    username: 'nep_tech_lab',
    displayName: 'Sujan Adhikari',
    bio: 'Budget phones, coding in Nepal & indie hardware builds.',
    location: 'Biratnagar, Nepal',
    verified: false,
    followersCount: 44500,
    followingCount: 156,
    likesCount: 420000,
    isFollowing: false,
    isBlocked: false,
    genreKey: 'technology',
    gender: 'male',
    isLiveNow: true,
    joinedAt: 'Nov 2023',
  },
  {
    id: 'c7',
    username: 'everest_runner',
    displayName: 'Pasang Sherpa',
    bio: 'High-altitude trail running & Khumbu morning routines.',
    location: 'Namche Bazaar',
    verified: true,
    followersCount: 184000,
    followingCount: 74,
    likesCount: 3290000,
    isFollowing: false,
    isBlocked: false,
    genreKey: 'sports',
    gender: 'male',
    isLiveNow: false,
    joinedAt: 'Apr 2023',
  },
  {
    id: 'c8',
    username: 'thamel_threads',
    displayName: 'Anisha Shakya',
    bio: 'Dhaka weave streetwear, thrift flips & Kathmandu lookbooks.',
    location: 'Thamel, Kathmandu',
    verified: false,
    followersCount: 58900,
    followingCount: 410,
    likesCount: 745000,
    isFollowing: false,
    isBlocked: false,
    genreKey: 'fashion',
    gender: 'female',
    isLiveNow: false,
    joinedAt: 'Aug 2023',
  },
  {
    id: 'c9',
    username: 'pubg_nepal_pro',
    displayName: 'Kiran Magar',
    bio: 'Clutch montages, custom rooms & Nepali esports scrims.',
    location: 'Butwal, Nepal',
    verified: true,
    followersCount: 264000,
    followingCount: 89,
    likesCount: 5190000,
    isFollowing: false,
    isBlocked: false,
    genreKey: 'gaming',
    gender: 'male',
    isLiveNow: true,
    joinedAt: 'Jun 2023',
  },
  {
    id: 'c10',
    username: 'maya_melodies',
    displayName: 'Maya Rai',
    bio: 'Folk-pop acoustic covers, Dharan tea hills & studio sessions.',
    location: 'Dharan, Nepal',
    verified: true,
    followersCount: 138400,
    followingCount: 164,
    likesCount: 2180000,
    isFollowing: true,
    isBlocked: false,
    genreKey: 'music',
    gender: 'female',
    isLiveNow: false,
    joinedAt: 'Dec 2023',
  },
];

export function createSeedPosts(now = Date.now()): VideoPost[] {
  return [
    {
      id: 'p1',
      creatorId: 'c1',
      creatorUsername: 'sita_pokhara',
      creatorDisplayName: 'Sita Gurung',
      creatorVerified: true,
      caption: 'Golden hour above Phewa Lake! Machhapuchhre looked surreal this morning 🏔️✨',
      hashtags: ['#Pokhara', '#NepalTravel', '#PhewaLake', '#Himalayas'],
      soundTitle: 'Resham Firiri Lo-Fi',
      soundArtist: 'Prakash Gandharba',
      durationSec: 24,
      likesCount: 42800,
      commentsCount: 4,
      sharesCount: 1920,
      savesCount: 6340,
      viewsCount: 512000,
      isLiked: false,
      isSaved: false,
      genreKey: 'travel',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '2h ago',
      createdAtEpoch: now - 7_200_000,
    },
    {
      id: 'p2',
      creatorId: 'c2',
      creatorUsername: 'momo_dai',
      creatorDisplayName: 'Bikash Tamang',
      creatorVerified: true,
      caption: 'Hidden Patan courtyard buff jhol momo for NPR 160 — worth the 20 min wait!',
      hashtags: ['#MomoHunt', '#KathmanduFood', '#Patan', '#NepaliFood'],
      soundTitle: 'Thamel Groove',
      soundArtist: 'Kathmandu Beats',
      durationSec: 31,
      likesCount: 28900,
      commentsCount: 2,
      sharesCount: 1140,
      savesCount: 4810,
      viewsCount: 348000,
      isLiked: true,
      isSaved: true,
      genreKey: 'food',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '4h ago',
      createdAtEpoch: now - 14_400_000,
    },
    {
      id: 'p3',
      creatorId: 'c3',
      creatorUsername: 'sarangi_sessions',
      creatorDisplayName: 'Prakash Gandharba',
      creatorVerified: true,
      caption: 'Rainy Kathmandu rooftop Sarangi jam at midnight 🎻🌧️',
      hashtags: ['#Sarangi', '#NepaliMusic', '#KathmanduNights', '#Acoustic'],
      soundTitle: 'Midnight Sarangi',
      soundArtist: 'Prakash Gandharba',
      durationSec: 42,
      likesCount: 74200,
      commentsCount: 2,
      sharesCount: 5210,
      savesCount: 12400,
      viewsCount: 890000,
      isLiked: false,
      isSaved: false,
      genreKey: 'music',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '6h ago',
      createdAtEpoch: now - 21_600_000,
    },
    {
      id: 'p4',
      creatorId: 'c5',
      creatorUsername: 'ktm_comedy_club',
      creatorDisplayName: 'Roshni & Niraj',
      creatorVerified: true,
      caption: 'When your mom finds out you spent your Dashain dakshina on momos 😂',
      hashtags: ['#NepaliComedy', '#Dashain', '#Relatable', '#Kathmandu'],
      soundTitle: 'New Road Rush',
      soundArtist: 'Roshni & Niraj',
      durationSec: 19,
      likesCount: 112000,
      commentsCount: 1,
      sharesCount: 9430,
      savesCount: 8120,
      viewsCount: 1420000,
      isLiked: false,
      isSaved: false,
      genreKey: 'comedy',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '9h ago',
      createdAtEpoch: now - 32_400_000,
    },
    {
      id: 'p5',
      creatorId: 'c4',
      creatorUsername: 'mustang_rider',
      creatorDisplayName: 'Dipesh Thakali',
      creatorVerified: false,
      caption: 'Crossing Kagbeni wind corridor into Upper Mustang — pure Mars vibes on Earth.',
      hashtags: ['#UpperMustang', '#NepalTravel', '#MotoVlog', '#Adventure'],
      soundTitle: 'Himalayan Wind',
      soundArtist: 'Mustang Echoes',
      durationSec: 36,
      likesCount: 31500,
      commentsCount: 1,
      sharesCount: 1450,
      savesCount: 5320,
      viewsCount: 415000,
      isLiked: false,
      isSaved: false,
      genreKey: 'travel',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '12h ago',
      createdAtEpoch: now - 43_200_000,
    },
    {
      id: 'p6',
      creatorId: 'c7',
      creatorUsername: 'everest_runner',
      creatorDisplayName: 'Pasang Sherpa',
      creatorVerified: true,
      caption: '5:30 AM warm-up run above Namche Bazaar at 3,440m altitude!',
      hashtags: ['#Everest', '#TrailRunning', '#Sherpa', '#FitnessNepal'],
      soundTitle: 'High Altitude Pulse',
      soundArtist: 'Khumbu Studio',
      durationSec: 28,
      likesCount: 63900,
      commentsCount: 1,
      sharesCount: 2940,
      savesCount: 7200,
      viewsCount: 735000,
      isLiked: false,
      isSaved: false,
      genreKey: 'sports',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '1d ago',
      createdAtEpoch: now - 86_400_000,
    },
    {
      id: 'p7',
      creatorId: 'c8',
      creatorUsername: 'thamel_threads',
      creatorDisplayName: 'Anisha Shakya',
      creatorVerified: false,
      caption: 'Styled handwoven Palpali Dhaka jacket 3 ways for Kathmandu autumn 🍂',
      hashtags: ['#DhakaFashion', '#NepaliStyle', '#Thamel', '#Lookbook'],
      soundTitle: 'Kathmandu Sunset',
      soundArtist: 'Studio Lalit',
      durationSec: 22,
      likesCount: 19400,
      commentsCount: 0,
      sharesCount: 680,
      savesCount: 3490,
      viewsCount: 210000,
      isLiked: false,
      isSaved: false,
      genreKey: 'fashion',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '1d ago',
      createdAtEpoch: now - 108_000_000,
    },
    {
      id: 'p8',
      creatorId: 'c6',
      creatorUsername: 'nep_tech_lab',
      creatorDisplayName: 'Sujan Adhikari',
      creatorVerified: false,
      caption: 'Built a solar-powered weather node for Ilam tea gardens under NPR 4,500!',
      hashtags: ['#TechNepal', '#DIYElectronics', '#Ilam', '#Makers'],
      soundTitle: 'Circuit Dreams',
      soundArtist: 'Birat Synth',
      durationSec: 39,
      likesCount: 22100,
      commentsCount: 0,
      sharesCount: 1120,
      savesCount: 4150,
      viewsCount: 264000,
      isLiked: false,
      isSaved: false,
      genreKey: 'technology',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '2d ago',
      createdAtEpoch: now - 172_800_000,
    },
    {
      id: 'p9',
      creatorId: 'c9',
      creatorUsername: 'pubg_nepal_pro',
      creatorDisplayName: 'Kiran Magar',
      creatorVerified: true,
      caption: '1v4 clutch in Kathmandu Cup finals — reaction audio at the end! 🎮🔥',
      hashtags: ['#NepalEsports', '#Gaming', '#Clutch', '#Butwal'],
      soundTitle: 'Cyber Arena',
      soundArtist: 'Kiran Magar',
      durationSec: 26,
      likesCount: 54300,
      commentsCount: 0,
      sharesCount: 3100,
      savesCount: 4920,
      viewsCount: 680000,
      isLiked: false,
      isSaved: false,
      genreKey: 'gaming',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '2d ago',
      createdAtEpoch: now - 190_000_000,
    },
    {
      id: 'p_me_1',
      creatorId: MY_USER_ID,
      creatorUsername: 'aarav_ktm',
      creatorDisplayName: 'Aarav Shrestha',
      creatorVerified: false,
      caption: 'Morning chiya & Boudhanath kora walk before Kathmandu wakes up ☕🕊️',
      hashtags: ['#Boudha', '#Kathmandu', '#ChiyaTime', '#MorningVibes'],
      soundTitle: 'Resham Firiri Lo-Fi',
      soundArtist: 'Prakash Gandharba',
      durationSec: 18,
      likesCount: 1240,
      commentsCount: 1,
      sharesCount: 84,
      savesCount: 195,
      viewsCount: 14800,
      isLiked: false,
      isSaved: false,
      genreKey: 'lifestyle',
      videoUri: DEMO_VIDEO_URL,
      isDraft: false,
      visibility: 'Public',
      createdAtLabel: '3d ago',
      createdAtEpoch: now - 259_200_000,
    },
    {
      id: 'p_draft_1',
      creatorId: MY_USER_ID,
      creatorUsername: 'aarav_ktm',
      creatorDisplayName: 'Aarav Shrestha',
      creatorVerified: false,
      caption: 'Nagarkot sunrise timelapse test clip — add voiceover before posting',
      hashtags: ['#Nagarkot', '#Sunrise', '#Draft'],
      soundTitle: 'Himalayan Wind',
      soundArtist: 'Mustang Echoes',
      durationSec: 15,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      savesCount: 0,
      viewsCount: 0,
      isLiked: false,
      isSaved: false,
      genreKey: 'travel',
      videoUri: DEMO_VIDEO_URL,
      isDraft: true,
      visibility: 'Private',
      createdAtLabel: 'Draft',
      createdAtEpoch: now - 300_000_000,
    },
  ];
}

export function createSeedComments(now = Date.now()): PostComment[] {
  return [
    { id: 'cm1', postId: 'p1', authorName: 'Bikash Tamang', authorUsername: 'momo_dai', text: 'Pokhara sunrise never misses! 😍', likesCount: 142, isLiked: false, createdAtLabel: '1h ago', parentCommentId: null, createdAtEpoch: now - 3_600_000 },
    { id: 'cm2', postId: 'p1', authorName: 'Sita Gurung', authorUsername: 'sita_pokhara', text: 'Come visit this weekend dai!', likesCount: 38, isLiked: false, createdAtLabel: '48m ago', parentCommentId: 'cm1', createdAtEpoch: now - 2_880_000 },
    { id: 'cm3', postId: 'p1', authorName: 'Anisha Shakya', authorUsername: 'thamel_threads', text: 'The colors over Phewa are unreal ✨', likesCount: 64, isLiked: true, createdAtLabel: '35m ago', parentCommentId: null, createdAtEpoch: now - 2_100_000 },
    { id: 'cm4', postId: 'p1', authorName: 'Pasang Sherpa', authorUsername: 'everest_runner', text: 'Adding Annapurna base camp next?', likesCount: 29, isLiked: false, createdAtLabel: '20m ago', parentCommentId: null, createdAtEpoch: now - 1_200_000 },
    { id: 'cm5', postId: 'p2', authorName: 'Roshni & Niraj', authorUsername: 'ktm_comedy_club', text: 'Drop the exact Patan galli location ASAP!', likesCount: 215, isLiked: true, createdAtLabel: '3h ago', parentCommentId: null, createdAtEpoch: now - 10_800_000 },
    { id: 'cm6', postId: 'p2', authorName: 'Bikash Tamang', authorUsername: 'momo_dai', text: 'Right behind Golden Temple east gate!', likesCount: 87, isLiked: false, createdAtLabel: '2h ago', parentCommentId: 'cm5', createdAtEpoch: now - 7_200_000 },
    { id: 'cm7', postId: 'p3', authorName: 'Sita Gurung', authorUsername: 'sita_pokhara', text: 'Instant goosebumps 🎻', likesCount: 312, isLiked: false, createdAtLabel: '5h ago', parentCommentId: null, createdAtEpoch: now - 18_000_000 },
    { id: 'cm8', postId: 'p3', authorName: 'Aarav Shrestha', authorUsername: 'aarav_ktm', text: 'Need this track on my next Nagarkot reel!', likesCount: 54, isLiked: false, createdAtLabel: '4h ago', parentCommentId: null, createdAtEpoch: now - 14_400_000 },
    { id: 'cm9', postId: 'p4', authorName: 'Kiran Magar', authorUsername: 'pubg_nepal_pro', text: 'Too accurate 😂😂', likesCount: 410, isLiked: false, createdAtLabel: '8h ago', parentCommentId: null, createdAtEpoch: now - 28_800_000 },
    { id: 'cm10', postId: 'p5', authorName: 'Aarav Shrestha', authorUsername: 'aarav_ktm', text: 'Dream ride! How was the road past Jomsom?', likesCount: 23, isLiked: false, createdAtLabel: '10h ago', parentCommentId: null, createdAtEpoch: now - 36_000_000 },
    { id: 'cm11', postId: 'p6', authorName: 'Sujan Adhikari', authorUsername: 'nep_tech_lab', text: 'Pure inspiration brother!', likesCount: 41, isLiked: false, createdAtLabel: '20h ago', parentCommentId: null, createdAtEpoch: now - 72_000_000 },
    { id: 'cm12', postId: 'p_me_1', authorName: 'Sita Gurung', authorUsername: 'sita_pokhara', text: 'Nothing beats morning chiya at Boudha!', likesCount: 19, isLiked: false, createdAtLabel: '2d ago', parentCommentId: null, createdAtEpoch: now - 172_800_000 },
  ];
}

export const LIVE_CATEGORIES = [
  'For You',
  'Gaming',
  'Music',
  'Entertainment',
  'Education',
  'Lifestyle',
  'Travel',
  'Food',
  'Sports',
  'Technology',
  'Just Chatting',
];

export const LIVE_TEMPLATES: LiveTemplate[] = [
  {
    id: 'tpl_acoustic',
    name: 'Acoustic Jam Stage',
    tagline: 'Warm spotlight frame + song request bar',
    category: 'Music',
    genreKey: 'music',
    filterPreset: 'Warm Chiya',
    suggestedTitle: 'Evening Sarangi & Acoustic Jam 🎻',
    suggestedGoal: 2500,
    accentColor: '#FFD166',
    badgeLabel: 'ACOUSTIC STUDIO',
    layoutStyle: 'spotlight',
    stageMode: 'Multi-Guest',
    bannerText: 'Drop your Nepali song request in LIVE chat!',
  },
  {
    id: 'tpl_pk',
    name: 'PK Battle Arena',
    tagline: '50/50 split-screen VS scoreboard & timer',
    category: 'Gaming',
    genreKey: 'gaming',
    filterPreset: 'Kathmandu Neon',
    suggestedTitle: 'Kathmandu 1v1 PK Showdown ⚡',
    suggestedGoal: 5000,
    accentColor: '#F23868',
    badgeLabel: 'PK BATTLE ARENA',
    layoutStyle: 'pk_arena',
    stageMode: 'PK Battle',
    bannerText: 'Send gifts to power up your favorite creator!',
  },
  {
    id: 'tpl_podcast',
    name: 'Chiya Talk & Q&A',
    tagline: 'Co-host podcast frame with pinned AMA',
    category: 'Just Chatting',
    genreKey: 'lifestyle',
    filterPreset: 'Original',
    suggestedTitle: 'Chiya Guff & Creator AMA ☕',
    suggestedGoal: 1500,
    accentColor: '#25F4EE',
    badgeLabel: 'TALK SHOW',
    layoutStyle: 'podcast',
    stageMode: 'Multi-Guest',
    bannerText: 'Ask anything live — join stage seats open!',
  },
  {
    id: 'tpl_travel',
    name: 'Himalayan IRL',
    tagline: 'Crisp travel telemetry ribbon & horizon glow',
    category: 'Travel',
    genreKey: 'travel',
    filterPreset: 'Himalayan Crisp',
    suggestedTitle: 'Lakeside & Mountain Trail Live 🏔️',
    suggestedGoal: 3000,
    accentColor: '#38BDF8',
    badgeLabel: 'NEPAL IRL',
    layoutStyle: 'travel_hud',
    stageMode: 'Solo',
    bannerText: 'Exploring Nepal live — tap heart to boost!',
  },
  {
    id: 'tpl_food',
    name: 'Street Food Taste',
    tagline: 'Scorecard frame & tasting notes overlay',
    category: 'Food',
    genreKey: 'food',
    filterPreset: 'Warm Chiya',
    suggestedTitle: 'Patan Jhol Momo & Newari Feast 🥟',
    suggestedGoal: 2000,
    accentColor: '#FF7B54',
    badgeLabel: 'FOOD STUDIO',
    layoutStyle: 'food_board',
    stageMode: 'Solo',
    bannerText: 'Rating tonight’s best momo spot 1–10!',
  },
  {
    id: 'tpl_esports',
    name: 'Esports Squad HUD',
    tagline: 'Cyber reticle overlay & 16-seat squad deck',
    category: 'Gaming',
    genreKey: 'technology',
    filterPreset: 'Kathmandu Neon',
    suggestedTitle: 'Nepal Custom Scrims & Squad Watch 🎮',
    suggestedGoal: 4000,
    accentColor: '#9B5DE5',
    badgeLabel: 'ESPORTS HUD',
    layoutStyle: 'esports_hud',
    stageMode: 'Multi-Guest',
    bannerText: 'Squads open — join stage for comms!',
  },
];

export const SEED_LIVE_SESSIONS: LiveSession[] = [
  {
    id: 'live1',
    hostId: 'c3',
    hostName: 'Prakash Gandharba',
    hostUsername: 'sarangi_sessions',
    hostVerified: true,
    title: 'Live Sarangi & Acoustic Requests from Patan Durbar 🎻',
    category: 'Music',
    viewerCount: 1840,
    giftGoalCurrent: 3650,
    giftGoalTarget: 5000,
    isScheduled: false,
    genreKey: 'music',
    streamKey: 'live1',
    isBackendLive: false,
    maxParticipants: 16,
    participants: [
      { userId: 'c3', username: 'sarangi_sessions', displayName: 'Prakash Gandharba', role: 'HOST', micMuted: false, cameraOff: false, seatIndex: 0, isLocal: false },
      { userId: 'c1', username: 'sita_pokhara', displayName: 'Sita Gurung', role: 'COHOST', micMuted: false, cameraOff: false, seatIndex: 1, isLocal: false },
    ],
    publishReady: true,
    templateId: 'tpl_acoustic',
    filterPreset: 'Warm Chiya',
    pinnedNotice: 'Request your favorite folk melody in chat 🎻',
    activePoll: {
      id: 'poll_live1',
      question: 'Next acoustic song?',
      options: [
        { label: 'Resham Firiri', votes: 148 },
        { label: 'Phool Ko Aankhama', votes: 112 },
      ],
      votedOptionIndex: null,
    },
  },
  {
    id: 'live2',
    hostId: 'c1',
    hostName: 'Sita Gurung',
    hostUsername: 'sita_pokhara',
    hostVerified: true,
    title: 'Lakeside Sunset Walk & Q&A for Pokhara Travelers 🌅',
    category: 'Travel',
    viewerCount: 960,
    giftGoalCurrent: 1400,
    giftGoalTarget: 2500,
    isScheduled: false,
    genreKey: 'travel',
    streamKey: 'live2',
    isBackendLive: false,
    maxParticipants: 16,
    participants: [
      { userId: 'c1', username: 'sita_pokhara', displayName: 'Sita Gurung', role: 'HOST', micMuted: false, cameraOff: false, seatIndex: 0, isLocal: false },
    ],
    publishReady: true,
    templateId: 'tpl_travel',
    filterPreset: 'Himalayan Crisp',
    pinnedNotice: 'Phewa Lakeside • Golden Hour Trail',
  },
  {
    id: 'live3',
    hostId: 'c9',
    hostName: 'Kiran Magar',
    hostUsername: 'pubg_nepal_pro',
    hostVerified: true,
    title: 'Nepal Scrims PK Battle — Butwal vs Biratnagar ⚡🎮',
    category: 'Gaming',
    viewerCount: 2420,
    giftGoalCurrent: 4100,
    giftGoalTarget: 6000,
    isScheduled: false,
    genreKey: 'gaming',
    streamKey: 'live3',
    isBackendLive: false,
    maxParticipants: 16,
    participants: [
      { userId: 'c9', username: 'pubg_nepal_pro', displayName: 'Kiran Magar', role: 'HOST', micMuted: false, cameraOff: false, seatIndex: 0, isLocal: false },
      { userId: 'c6', username: 'nep_tech_lab', displayName: 'Sujan Adhikari', role: 'COHOST', micMuted: false, cameraOff: false, seatIndex: 1, isLocal: false },
    ],
    publishReady: true,
    templateId: 'tpl_pk',
    filterPreset: 'Kathmandu Neon',
    pinnedNotice: 'PK Round 1 LIVE — tap Gift Host or Gift Rival!',
    pkBattle: {
      isActive: true,
      status: 'active',
      opponentId: 'c6',
      opponentName: 'Sujan Adhikari',
      opponentUsername: 'nep_tech_lab',
      opponentVerified: false,
      opponentGenreKey: 'technology',
      hostScore: 1850,
      opponentScore: 1620,
      remainingSec: 165,
      durationSec: 180,
      roundNumber: 1,
      winnerSide: null,
    },
  },
  {
    id: 'live4',
    hostId: 'c6',
    hostName: 'Sujan Adhikari',
    hostUsername: 'nep_tech_lab',
    hostVerified: false,
    title: 'Building an Open Nepali Speech Dataset Live 💻',
    category: 'Technology',
    viewerCount: 410,
    giftGoalCurrent: 620,
    giftGoalTarget: 1500,
    isScheduled: false,
    genreKey: 'technology',
    streamKey: 'live4',
    isBackendLive: false,
    maxParticipants: 16,
    participants: [
      { userId: 'c6', username: 'nep_tech_lab', displayName: 'Sujan Adhikari', role: 'HOST', micMuted: false, cameraOff: false, seatIndex: 0, isLocal: false },
    ],
    publishReady: true,
    templateId: 'tpl_esports',
    filterPreset: 'Kathmandu Neon',
  },
  {
    id: 'live5',
    hostId: 'c2',
    hostName: 'Bikash Tamang',
    hostUsername: 'momo_dai',
    hostVerified: true,
    title: 'Midnight Street Food Crawl in Basantapur',
    category: 'Food',
    viewerCount: 0,
    giftGoalCurrent: 0,
    giftGoalTarget: 2000,
    isScheduled: true,
    scheduledTimeLabel: 'Tonight • 8:30 PM NPT',
    genreKey: 'food',
    streamKey: 'live5',
    isBackendLive: false,
    maxParticipants: 16,
    participants: [],
    publishReady: false,
  },
  {
    id: 'live6',
    hostId: 'c5',
    hostName: 'Roshni & Niraj',
    hostUsername: 'ktm_comedy_club',
    hostVerified: true,
    title: 'Sunday Improv Roast & Viewer Skits',
    category: 'Entertainment',
    viewerCount: 0,
    giftGoalCurrent: 0,
    giftGoalTarget: 3000,
    isScheduled: true,
    scheduledTimeLabel: 'Tomorrow • 7:00 PM NPT',
    genreKey: 'comedy',
    streamKey: 'live6',
    isBackendLive: false,
    maxParticipants: 16,
    participants: [],
    publishReady: false,
  },
];

export const INITIAL_LIVE_CHAT: LiveChatMessage[] = [
  { id: 'lc1', senderName: 'sita_pokhara', message: 'Namaste everyone! Sound is crystal clear 🙌' },
  { id: 'lc2', senderName: 'momo_dai', message: 'Play Resham Firiri next please!' },
  { id: 'lc3', senderName: 'ktm_comedy_club', message: 'sent a Himalayan Crown', isGift: true, giftEmoji: '👑' },
  { id: 'lc4', senderName: 'thamel_threads', message: 'Greetings from Thamel ✨' },
];

export const INITIAL_SUPPORTERS: SupporterEntry[] = [
  { username: 'ktm_comedy_club', displayName: 'Roshni & Niraj', coinsContributed: 1500, topGiftEmoji: '👑' },
  { username: 'sita_pokhara', displayName: 'Sita Gurung', coinsContributed: 850, topGiftEmoji: '🌟' },
  { username: 'momo_dai', displayName: 'Bikash Tamang', coinsContributed: 500, topGiftEmoji: '🥟' },
  { username: 'everest_runner', displayName: 'Pasang Sherpa', coinsContributed: 350, topGiftEmoji: '🎻' },
];

export const MUSIC_TRACKS: MusicTrack[] = [
  { id: 'm1', title: 'Resham Firiri Lo-Fi', artist: 'Prakash Gandharba', durationSec: 30, usesCount: 84200, genreKey: 'music' },
  { id: 'm2', title: 'Thamel Groove', artist: 'Kathmandu Beats', durationSec: 28, usesCount: 53100, genreKey: 'food' },
  { id: 'm3', title: 'Himalayan Wind', artist: 'Mustang Echoes', durationSec: 35, usesCount: 41900, genreKey: 'travel' },
  { id: 'm4', title: 'Midnight Sarangi', artist: 'Prakash Gandharba', durationSec: 42, usesCount: 92400, genreKey: 'music' },
  { id: 'm5', title: 'New Road Rush', artist: 'Roshni & Niraj', durationSec: 20, usesCount: 67500, genreKey: 'comedy' },
  { id: 'm6', title: 'Kathmandu Sunset', artist: 'Studio Lalit', durationSec: 24, usesCount: 38200, genreKey: 'fashion' },
];

export const TRENDING_HASHTAGS: HashtagSummary[] = [
  { tag: '#Pokhara', postsCount: 18400, viewsCount: 14_200_000, genreKey: 'travel' },
  { tag: '#MomoHunt', postsCount: 12900, viewsCount: 9_800_000, genreKey: 'food' },
  { tag: '#Sarangi', postsCount: 8400, viewsCount: 7_100_000, genreKey: 'music' },
  { tag: '#NepaliComedy', postsCount: 24100, viewsCount: 21_500_000, genreKey: 'comedy' },
  { tag: '#UpperMustang', postsCount: 6200, viewsCount: 5_400_000, genreKey: 'travel' },
  { tag: '#NepalEsports', postsCount: 15300, viewsCount: 12_700_000, genreKey: 'gaming' },
  { tag: '#DhakaFashion', postsCount: 4900, viewsCount: 3_200_000, genreKey: 'fashion' },
  { tag: '#TechNepal', postsCount: 5100, viewsCount: 3_900_000, genreKey: 'technology' },
];

export const COIN_PACKAGES: CoinPackage[] = [
  { id: 'pkg_100', name: 'Chiya Pack', coins: 100, bonusCoins: 0, priceNpr: 100 },
  { id: 'pkg_500', name: 'Momo Pack', coins: 500, bonusCoins: 50, priceNpr: 450, badge: 'Most Popular', isPopular: true },
  { id: 'pkg_1000', name: 'Thamel Pack', coins: 1000, bonusCoins: 150, priceNpr: 800, badge: '+15% Bonus' },
  { id: 'pkg_2000', name: 'Pokhara Pack', coins: 2000, bonusCoins: 350, priceNpr: 1500, badge: 'Best Value' },
  { id: 'pkg_5000', name: 'Annapurna Pack', coins: 5000, bonusCoins: 1000, priceNpr: 3500, badge: '+20% Bonus' },
  { id: 'pkg_10000', name: 'Everest VIP', coins: 10000, bonusCoins: 2500, priceNpr: 6500, badge: 'Creator Tier' },
  { id: 'pkg_25000', name: 'Sagarmatha Sovereign', coins: 25000, bonusCoins: 6000, priceNpr: 15500, badge: '+24% VIP' },
  { id: 'pkg_50000', name: 'AVYRA Universe Vault', coins: 50000, bonusCoins: 15000, priceNpr: 29999, badge: 'Universe VIP' },
];

export const GIFT_CATEGORIES: GiftCategory[] = [
  'Love',
  'Nepali Snacks',
  'Floral & Love',
  'Culture & Music',
  'Luxury & Rides',
  'Himalayan VIP',
];

export const GIFT_CATALOG: GiftItem[] = [
  // =========================================================================
  // TIER 1: MICRO & COMBO STICKERS (1–20 Coins) — Short Feed (<100) & LIVE
  // Lower-left slide-in combo banner + 3-second radial combo button
  // =========================================================================
  { id: 'g_rose', name: 'Laligurans Rose', emoji: '🌹', coinCost: 1, category: 'Floral & Love', tier: 'short_feed', panelGroup: 'classic', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 1, recommendedFor: 'female', animated: true, rarity: GiftRarity.COMMON, description: "Nepal's iconic 1-coin crimson rhododendron bloom with petal combo pop." },
  { id: 'g_chiya', name: 'Himalayan Chiya', emoji: '☕', coinCost: 1, category: 'Nepali Snacks', tier: 'short_feed', panelGroup: 'festival', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 1, recommendedFor: 'all', animated: true, rarity: GiftRarity.COMMON, description: 'Steaming 1-coin cup of spiced Nepali masala chiya with curling aroma clouds.' },
  { id: 'g_ice_cream', name: 'Himalayan Kulfi', emoji: '🍦', coinCost: 1, category: 'Nepali Snacks', tier: 'short_feed', panelGroup: 'classic', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 1, recommendedFor: 'all', animated: true, rarity: GiftRarity.COMMON, description: 'Cool pistachio-cardamom ice cream cone built for rapid 1-coin tap combos.' },
  { id: 'g_heart_me', name: 'Heart Me Fan', emoji: '🫶', coinCost: 1, category: 'Love', tier: 'short_feed', panelGroup: 'team', animationTier: 1, badgeLabel: 'Team', comboEligible: true, nprApprox: 1, recommendedFor: 'all', animated: true, rarity: GiftRarity.COMMON, description: 'Join creator Fan Club streak and level up your supporter badge.' },
  { id: 'g_gg_pulse', name: 'Pixel GG', emoji: '⚡', coinCost: 1, category: 'Culture & Music', tier: 'short_feed', panelGroup: 'team', animationTier: 1, badgeLabel: 'Team', comboEligible: true, nprApprox: 1, recommendedFor: 'male', animated: true, rarity: GiftRarity.COMMON, description: 'Clutch gaming & PK hype sticker with neon cyan spark.' },
  { id: 'g_paper_plane', name: 'Paper Jet', emoji: '✈️', coinCost: 3, category: 'Luxury & Rides', tier: 'short_feed', panelGroup: 'classic', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 3, recommendedFor: 'all', animated: true, rarity: GiftRarity.COMMON, description: 'Origami glider banking across the screen with a neon cyan contrail.' },
  { id: 'g_momo', name: 'Chicken Momo', emoji: '🥟', coinCost: 5, category: 'Nepali Snacks', tier: 'short_feed', panelGroup: 'festival', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 4, recommendedFor: 'male', animated: true, rarity: GiftRarity.COMMON, description: 'Hot bamboo steamer of Kathmandu chicken momo with jhol shockwave.' },
  { id: 'g_finger_heart', name: 'Finger Heart', emoji: '🫰', coinCost: 5, category: 'Love', tier: 'short_feed', panelGroup: 'classic', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 4, recommendedFor: 'all', animated: true, rarity: GiftRarity.COMMON, description: 'Quick finger heart pop with sparkling pink shimmer.' },
  { id: 'g_love_heart', name: 'Heart Pulse', emoji: '💖', coinCost: 10, category: 'Love', tier: 'short_feed', panelGroup: 'classic', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 9, recommendedFor: 'all', animated: true, rarity: GiftRarity.COMMON, description: 'Glowing 3D crystal heart pulsing with warm sparkles.' },
  { id: 'g_friendship_band', name: 'Team Bracelet', emoji: '📿', coinCost: 10, category: 'Culture & Music', tier: 'short_feed', panelGroup: 'team', animationTier: 1, badgeLabel: 'Team', comboEligible: true, nprApprox: 9, recommendedFor: 'all', animated: true, rarity: GiftRarity.COMMON, description: 'Nepali rudraksha-gold squad bracelet celebrating loyal stream regulars.' },
  { id: 'g_boba', name: 'Iced Boba & Matcha', emoji: '🧋', coinCost: 12, category: 'Nepali Snacks', tier: 'short_feed', panelGroup: 'classic', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 10, recommendedFor: 'all', animated: true, rarity: GiftRarity.COMMON, description: 'Frosty matcha boba cup with bouncing tapioca pearls and chill fizz.' },
  { id: 'g_selroti', name: 'Sel Roti & Achar', emoji: '🍩', coinCost: 15, category: 'Nepali Snacks', tier: 'short_feed', panelGroup: 'festival', animationTier: 1, badgeLabel: 'Festival', comboEligible: true, nprApprox: 13, recommendedFor: 'all', animated: true, rarity: GiftRarity.RARE, festivalIds: ['maghe_sankranti', 'tihar'], availableBsMonths: [6, 9], description: 'Crispy festive Nepali ring bread spinning over a brass thal.' },
  { id: 'g_laphing', name: 'Boudha Laphing', emoji: '🌶️', coinCost: 20, category: 'Nepali Snacks', tier: 'short_feed', panelGroup: 'festival', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 17, recommendedFor: 'male', animated: true, rarity: GiftRarity.RARE, description: 'Spicy Kathmandu street treat erupting with fiery chili embers.' },
  { id: 'g_perfume', name: 'Himalayan Musk', emoji: '✨', coinCost: 20, category: 'Floral & Love', tier: 'short_feed', panelGroup: 'classic', animationTier: 1, badgeLabel: 'Combo', comboEligible: true, nprApprox: 17, recommendedFor: 'female', animated: true, rarity: GiftRarity.RARE, description: 'Crystal perfume bottle misting golden starlight across the screen.' },

  // =========================================================================
  // TIER 2 (SHORT FEED & LIVE): INTERACTIVE & AR FX (21–99 Coins)
  // Allowed on BOTH Short Feed (<100) and LIVE
  // =========================================================================
  { id: 'g_marigold', name: 'Marigold Garland', emoji: '🌼', coinCost: 25, category: 'Floral & Love', tier: 'short_feed', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Festival', comboEligible: true, nprApprox: 21, recommendedFor: 'female', animated: true, rarity: GiftRarity.RARE, festivalIds: ['tihar', 'dashain'], availableBsMonths: [5, 6], description: 'Golden Sayapatri garland swaying gently across the screen.' },
  { id: 'g_khukuri', name: 'Khukuri Charm', emoji: '⚔️', coinCost: 30, category: 'Culture & Music', tier: 'short_feed', panelGroup: 'interactive', animationTier: 2, badgeLabel: 'Interactive', comboEligible: true, nprApprox: 26, recommendedFor: 'male', animated: true, rarity: GiftRarity.RARE, description: 'Heroic twin Gorkha Khukuri cross-slash with steel sparks.' },
  { id: 'g_yomari', name: 'Steamed Yomari Platter', emoji: '🥮', coinCost: 35, category: 'Nepali Snacks', tier: 'short_feed', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Festival', comboEligible: true, nprApprox: 30, recommendedFor: 'all', animated: true, rarity: GiftRarity.RARE, festivalIds: ['yomari_punhi', 'maghe_sankranti'], availableBsMonths: [7, 8, 9], seasonalExclusive: true, description: 'Steaming Newa Yomari with melted chaku & sesame in a brass Tapari.' },
  { id: 'g_shooting_star', name: 'Shooting Star', emoji: '🌠', coinCost: 45, category: 'Himalayan VIP', tier: 'short_feed', panelGroup: 'interactive', animationTier: 2, badgeLabel: 'Interactive', comboEligible: true, nprApprox: 38, recommendedFor: 'all', animated: true, rarity: GiftRarity.RARE, description: 'Blazing golden comet streaking diagonally across a starry sky.' },
  { id: 'g_teej_madal', name: 'Teej Crimson Madal', emoji: '🪘', coinCost: 45, category: 'Culture & Music', tier: 'short_feed', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Festival', comboEligible: true, nprApprox: 38, recommendedFor: 'female', animated: true, rarity: GiftRarity.RARE, festivalIds: ['teej'], availableBsMonths: [3, 4], seasonalExclusive: true, description: 'Rhythmic Dhaka-trimmed Madal drum with emerald & gold bangles.' },
  { id: 'g_flying_kiss', name: 'Flying Kiss', emoji: '💋', coinCost: 50, category: 'Love', tier: 'short_feed', panelGroup: 'interactive', animationTier: 2, badgeLabel: 'AR FX', comboEligible: true, nprApprox: 43, recommendedFor: 'all', animated: true, rarity: GiftRarity.RARE, description: 'Sculpted flying kiss with golden Cupid halo & rising hearts.' },
  { id: 'g_dhaka', name: 'Dhaka Topi Crown', emoji: '👑', coinCost: 50, category: 'Culture & Music', tier: 'short_feed', panelGroup: 'festival', animationTier: 2, badgeLabel: 'AR FX', comboEligible: true, nprApprox: 43, recommendedFor: 'all', animated: true, rarity: GiftRarity.RARE, festivalIds: ['dashain', 'nepali_new_year'], availableBsMonths: [0, 5], description: 'Handwoven Palpali Dhaka royalty crown descending in spotlight.' },
  { id: 'g_holi_abir', name: 'Holi Pichkari & Abir', emoji: '🎨', coinCost: 65, category: 'Culture & Music', tier: 'short_feed', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Interactive', comboEligible: true, nprApprox: 55, recommendedFor: 'all', animated: true, rarity: GiftRarity.RARE, festivalIds: ['fagu_purnima'], availableBsMonths: [10, 11], seasonalExclusive: true, description: 'Brass pichkari cannon bursting with seven vibrant Basantapur abir pigments.' },
  { id: 'g_scooter', name: 'Thamel Street Moto', emoji: '🛵', coinCost: 69, category: 'Luxury & Rides', tier: 'short_feed', panelGroup: 'interactive', animationTier: 2, badgeLabel: 'Interactive', comboEligible: true, nprApprox: 59, recommendedFor: 'all', animated: true, rarity: GiftRarity.RARE, description: 'Zippy retro-neon street moto weaving through Kathmandu neon light streaks.' },
  { id: 'g_lantern', name: 'Swayambhu Lanterns', emoji: '🏮', coinCost: 75, category: 'Floral & Love', tier: 'short_feed', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Festival', comboEligible: true, nprApprox: 64, recommendedFor: 'female', animated: true, rarity: GiftRarity.EPIC, festivalIds: ['tihar', 'maha_shivaratri'], availableBsMonths: [6, 10], description: 'Glowing golden temple lanterns floating skyward with warm embers.' },
  { id: 'g_tihar_diyo', name: 'Tihar Diyo & Rangoli', emoji: '🪔', coinCost: 88, category: 'Floral & Love', tier: 'short_feed', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Festival', comboEligible: true, nprApprox: 75, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, festivalIds: ['tihar'], availableBsMonths: [6], seasonalExclusive: true, description: 'Glowing clay diyo lamp centered over an illuminated mandala Rangoli.' },
  { id: 'g_trophy', name: 'Clutch MVP Trophy', emoji: '🏆', coinCost: 89, category: 'Himalayan VIP', tier: 'short_feed', panelGroup: 'team', animationTier: 2, badgeLabel: 'Team', comboEligible: true, nprApprox: 76, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, description: 'Spinning golden championship chalice with victory confetti & spotlights.' },
  { id: 'g_bouquet', name: 'Velvet Rose Bouquet', emoji: '💐', coinCost: 95, category: 'Floral & Love', tier: 'short_feed', panelGroup: 'classic', animationTier: 2, badgeLabel: 'Interactive', comboEligible: true, nprApprox: 81, recommendedFor: 'female', animated: true, rarity: GiftRarity.EPIC, description: 'Velvet-wrapped crimson rose bouquet unfurling across the screen.' },
  { id: 'g_love_letter', name: 'Love Letter', emoji: '💌', coinCost: 99, category: 'Love', tier: 'short_feed', panelGroup: 'classic', animationTier: 2, badgeLabel: 'Interactive', comboEligible: true, nprApprox: 84, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, description: 'Unsealing silk love letter releasing a rising ribbon of hearts.' },

  // =========================================================================
  // TIER 2 (LIVE INTERACTIVE AR): 100–199 Coins — LIVE Exclusive
  // =========================================================================
  { id: 'g_sarangi', name: 'Sarangi Encore', emoji: '🎻', coinCost: 100, category: 'Culture & Music', tier: 'live_premium', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Interactive', comboEligible: true, nprApprox: 85, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, description: 'Golden Himalayan folk strings serenade across the LIVE stage.' },
  { id: 'g_confetti_blast', name: 'Confetti Cannon', emoji: '🎉', coinCost: 100, category: 'Culture & Music', tier: 'live_premium', panelGroup: 'interactive', animationTier: 2, badgeLabel: 'Interactive', comboEligible: true, nprApprox: 85, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, description: 'Party confetti blaster raining gold & cyan streamers across LIVE stream.' },
  { id: 'g_tika_jamara', name: 'Dashain Tika & Jamara', emoji: '🌺', coinCost: 108, category: 'Culture & Music', tier: 'live_premium', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Festival', comboEligible: false, nprApprox: 92, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, festivalIds: ['dashain'], availableBsMonths: [5], seasonalExclusive: true, description: 'Sacred brass Puja Thali with crimson Tika, sprouted Jamara & auspicious Kalash.' },
  { id: 'g_chhath_arghya', name: 'Chhath Surya Arghya', emoji: '🌞', coinCost: 125, category: 'Himalayan VIP', tier: 'live_premium', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Festival', comboEligible: false, nprApprox: 106, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, festivalIds: ['chhath'], availableBsMonths: [6, 7], seasonalExclusive: true, description: 'Woven bamboo Soop with golden Thekuwa offering toward the rising Sun.' },
  { id: 'g_damaru_trishul', name: 'Pashupati Sacred Damaru', emoji: '🔱', coinCost: 150, category: 'Culture & Music', tier: 'live_premium', panelGroup: 'festival', animationTier: 2, badgeLabel: 'Festival', comboEligible: false, nprApprox: 128, recommendedFor: 'all', animated: true, rarity: GiftRarity.LEGENDARY, festivalIds: ['maha_shivaratri'], availableBsMonths: [10], seasonalExclusive: true, description: 'Golden Trishul, resonating hourglass Damaru & Rudraksha orbit.' },
  { id: 'g_sunglasses_ar', name: 'Neon Sunglasses AR', emoji: '🕶️', coinCost: 199, category: 'Luxury & Rides', tier: 'live_premium', panelGroup: 'interactive', animationTier: 2, badgeLabel: 'AR FX', comboEligible: true, nprApprox: 169, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, description: '3D holographic visor glasses dropping onto stage with cool bass glint.' },
  { id: 'g_dj_booth', name: 'Neon DJ Drop', emoji: '🎧', coinCost: 199, category: 'Culture & Music', tier: 'live_premium', panelGroup: 'interactive', animationTier: 2, badgeLabel: 'AR FX', comboEligible: false, nprApprox: 169, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, description: 'Twin vinyl turntables with live audio equalizer laser beams & bass shockwave.' },

  // =========================================================================
  // TIER 3: MID-SCREEN 3D OVERLAY ANIMATIONS (200–999 Coins) — LIVE Exclusive
  // Transparent 3–5s overlay choreography + Priority Queue
  // =========================================================================
  { id: 'g_yacht', name: 'Phewa Yacht', emoji: '⛵', coinCost: 299, category: 'Luxury & Rides', tier: 'live_premium', panelGroup: 'classic', animationTier: 3, badgeLabel: '3D Stage', comboEligible: false, nprApprox: 254, recommendedFor: 'female', animated: true, rarity: GiftRarity.EPIC, description: 'Luxury lakeside cruise animation slicing across Pokhara waves.' },
  { id: 'g_birthday_stage', name: 'Celebration Cake Stage', emoji: '🎂', coinCost: 300, category: 'Floral & Love', tier: 'live_premium', panelGroup: 'team', animationTier: 3, badgeLabel: 'Team', comboEligible: false, nprApprox: 255, recommendedFor: 'all', animated: true, rarity: GiftRarity.EPIC, description: '3-tier glowing sparkler cake & Fan Club celebration spotlight.' },
  { id: 'g_superbike', name: 'Cyber Sport Bike', emoji: '🏍️', coinCost: 399, category: 'Luxury & Rides', tier: 'live_premium', panelGroup: 'classic', animationTier: 3, badgeLabel: '3D Stage', comboEligible: false, nprApprox: 339, recommendedFor: 'all', animated: true, rarity: GiftRarity.LEGENDARY, description: 'TikTok-style superbike wheelie entrance with xenon beam & exhaust flame jets.' },
  { id: 'g_money_gun', name: 'Himalayan Money Gun', emoji: '💸', coinCost: 500, category: 'Luxury & Rides', tier: 'live_premium', panelGroup: 'interactive', animationTier: 3, badgeLabel: '3D Stage', comboEligible: false, nprApprox: 425, recommendedFor: 'all', animated: true, rarity: GiftRarity.LEGENDARY, description: 'Golden blaster raining fluttering NPR bank-notes & glowing AVYRA coins across screen.' },
  { id: 'g_rocket', name: 'Pokhara Neon Rocket', emoji: '🚀', coinCost: 500, category: 'Luxury & Rides', tier: 'live_premium', panelGroup: 'interactive', animationTier: 3, badgeLabel: '3D Stage', comboEligible: false, nprApprox: 425, recommendedFor: 'all', animated: true, rarity: GiftRarity.LEGENDARY, description: 'Supersonic neon rocket ignition blasting upward through starlight clouds.' },
  { id: 'g_supercar', name: 'Thamel Supercar', emoji: '🏎️', coinCost: 500, category: 'Luxury & Rides', tier: 'live_premium', panelGroup: 'classic', animationTier: 3, badgeLabel: '3D Stage', comboEligible: false, nprApprox: 425, recommendedFor: 'male', animated: true, rarity: GiftRarity.LEGENDARY, description: 'Neon purple supercar stage drift entrance with twin laser trails.' },
  { id: 'g_promise_ring', name: 'Promise Ring', emoji: '💍', coinCost: 520, category: 'Love', tier: 'live_premium', panelGroup: 'classic', animationTier: 3, badgeLabel: '3D Stage', comboEligible: false, nprApprox: 442, recommendedFor: 'all', animated: true, rarity: GiftRarity.LEGENDARY, description: 'Velvet ring box opening to reveal a sparkling solitaire diamond.' },

  // =========================================================================
  // TIER 4: FULL-SCREEN CINEMATIC TAKEOVERS (1,000–44,999 Coins) — LIVE Exclusive
  // Priority Queue + Gold Top Banner + Full-Viewport 3D Takeover
  // =========================================================================
  { id: 'g_palace', name: 'Patan Royal Palace', emoji: '🏰', coinCost: 1000, category: 'Culture & Music', tier: 'live_premium', panelGroup: 'festival', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 850, recommendedFor: 'female', animated: true, rarity: GiftRarity.LEGENDARY, festivalIds: ['nepali_new_year'], availableBsMonths: [0], description: 'Golden heritage pagoda palace celebration with full-screen fireworks.' },
  { id: 'g_love_wings', name: 'Love Wings', emoji: '🪽', coinCost: 1314, category: 'Love', tier: 'live_premium', panelGroup: 'classic', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 1117, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'Golden feathered angel wings soaring around a crystal heart crown.' },
  { id: 'g_helicopter', name: 'Everest Heli Flyover', emoji: '🚁', coinCost: 1500, category: 'Luxury & Rides', tier: 'live_premium', panelGroup: 'classic', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 1275, recommendedFor: 'all', animated: true, rarity: GiftRarity.LEGENDARY, description: 'Twin-blade VIP helicopter swooping across the screen with sweeping searchlight.' },
  { id: 'g_everest', name: 'Sagarmatha Summit', emoji: '🏔️', coinCost: 2500, category: 'Himalayan VIP', tier: 'live_premium', panelGroup: 'festival', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 2125, recommendedFor: 'male', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'Summit of Everest golden crown storm & blizzard for PK champions.' },
  { id: 'g_phoenix', name: 'Golden Phoenix', emoji: '🦅', coinCost: 3500, category: 'Himalayan VIP', tier: 'live_premium', panelGroup: 'classic', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 2975, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'Blazing mythic phoenix soaring full-screen with molten ember feathers.' },
  { id: 'g_diamond_gun', name: 'Diamond Khukuri Gun', emoji: '💎', coinCost: 5000, category: 'Luxury & Rides', tier: 'live_premium', panelGroup: 'interactive', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 4250, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'Crystal-plated diamond cannon firing prismatic gems & PK surge shockwaves.' },
  { id: 'g_galaxy', name: 'Annapurna Galaxy', emoji: '🌌', coinCost: 5000, category: 'Himalayan VIP', tier: 'live_premium', panelGroup: 'classic', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 4250, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'Full-screen cosmic Himalayan nebula aurora drop.' },
  { id: 'g_interstellar', name: 'Interstellar Mustang', emoji: '🛸', coinCost: 10000, category: 'Himalayan VIP', tier: 'live_premium', panelGroup: 'classic', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 8500, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'Hyper-warp orbital craft circling the Himalayan night sky.' },
  { id: 'g_planet', name: 'Himalayan Planet', emoji: '🪐', coinCost: 15000, category: 'Himalayan VIP', tier: 'live_premium', panelGroup: 'classic', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 12750, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'Saturnian crystal planet with twin gold rings & orbiting diamond moons.' },
  { id: 'g_diamond_flight', name: 'Diamond Jet Flight', emoji: '🛩️', coinCost: 18000, category: 'Luxury & Rides', tier: 'live_premium', panelGroup: 'classic', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 15300, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'VIP supersonic diamond jet tearing through golden aurora trails.' },
  { id: 'g_lion', name: 'Royal Himalayan Lion', emoji: '🦁', coinCost: 29999, category: 'Himalayan VIP', tier: 'live_premium', panelGroup: 'classic', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 25499, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'Sovereign golden lion roaring center-stage with shockwave roar rings.' },
  { id: 'g_thunder_garuda', name: 'Thunder Garuda', emoji: '⚡', coinCost: 39999, category: 'Himalayan VIP', tier: 'live_premium', panelGroup: 'festival', animationTier: 4, badgeLabel: 'VIP', comboEligible: false, nprApprox: 33999, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'Mythic Himalayan Garuda descending amidst electric gold thunderbolts.' },
  { id: 'g_universe', name: 'AVYRA Universe', emoji: '🌠', coinCost: 44999, category: 'Himalayan VIP', tier: 'live_premium', panelGroup: 'classic', animationTier: 4, badgeLabel: 'Universe', comboEligible: false, nprApprox: 38249, recommendedFor: 'all', animated: true, rarity: GiftRarity.EXCLUSIVE, description: 'The ultimate 44,999-coin cosmic sovereign takeover across the entire LIVE room.' },
];

export const EXPENSE_GIFT_PACKAGES: ExpenseGiftPackage[] = [
  {
    id: 'pkg_female_daily',
    name: 'Chiya & Laligurans Daily',
    tagline: '1× Himalayan Chiya + 1× Laligurans Rose + 1× Heart Pulse',
    targetGender: 'female',
    expenseBand: 'Daily Micro',
    giftIds: ['g_chiya', 'g_rose', 'g_love_heart'],
    totalCoins: 12,
    priceNprEst: 10,
    dominantCategory: 'Floral & Love',
    badge: 'Female Daily',
    accentColor: '#F23868',
    reason: 'Built for everyday Short Feed support to female travel, fashion & music creators.',
  },
  {
    id: 'pkg_female_weekly',
    name: 'Sayapatri & Lantern Pack',
    tagline: '1× Marigold Garland + 1× Swayambhu Lanterns + 1× Dhaka Crown',
    targetGender: 'female',
    expenseBand: 'Weekly Social',
    giftIds: ['g_marigold', 'g_lantern', 'g_dhaka'],
    totalCoins: 150,
    priceNprEst: 128,
    dominantCategory: 'Floral & Love',
    badge: 'Female Weekly',
    accentColor: '#FF6B9D',
    reason: 'Matches mid-week LIVE room gratitude with Floral & Love + Heritage flair.',
  },
  {
    id: 'pkg_female_monthly',
    name: 'Patan Queen Royal VIP',
    tagline: '1× Patan Royal Palace + 1× Phewa Yacht + 1× Sarangi Encore',
    targetGender: 'female',
    expenseBand: 'Monthly VIP',
    giftIds: ['g_palace', 'g_yacht', 'g_sarangi'],
    totalCoins: 1399,
    priceNprEst: 1189,
    dominantCategory: 'Culture & Music',
    badge: 'Female Monthly VIP',
    accentColor: '#B388FF',
    reason: 'Signature monthly milestone package for top female LIVE hosts & musicians.',
  },
  {
    id: 'pkg_male_daily',
    name: 'Chiya & Momo Bro Pack',
    tagline: '1× Himalayan Chiya + 1× Chicken Momo + 1× Boudha Laphing',
    targetGender: 'male',
    expenseBand: 'Daily Micro',
    giftIds: ['g_chiya', 'g_momo', 'g_laphing'],
    totalCoins: 26,
    priceNprEst: 22,
    dominantCategory: 'Nepali Snacks',
    badge: 'Male Daily',
    accentColor: '#25F4EE',
    reason: 'Matches daily micro-gifting for male food, moto-vlog & comedy creators.',
  },
  {
    id: 'pkg_male_weekly',
    name: 'Khukuri & Sarangi Hustle',
    tagline: '1× Khukuri Charm + 1× Dhaka Crown + 1× Sarangi Encore',
    targetGender: 'male',
    expenseBand: 'Weekly Social',
    giftIds: ['g_khukuri', 'g_dhaka', 'g_sarangi'],
    totalCoins: 180,
    priceNprEst: 153,
    dominantCategory: 'Culture & Music',
    badge: 'Male Weekly',
    accentColor: '#FFD166',
    reason: 'Designed for weekend acoustic LIVE sessions, sports runs & tech streams.',
  },
  {
    id: 'pkg_male_monthly',
    name: 'Thamel Supercar PK Boss',
    tagline: '1× Thamel Supercar + 1× Dhaka Topi Crown',
    targetGender: 'male',
    expenseBand: 'Monthly VIP',
    giftIds: ['g_supercar', 'g_dhaka'],
    totalCoins: 550,
    priceNprEst: 468,
    dominantCategory: 'Luxury & Rides',
    badge: 'Male Monthly VIP',
    accentColor: '#38BDF8',
    reason: 'High-impact monthly PK battle & gaming scrim stage drop for male creators.',
  },
];

export function resolveCreatorGender(
  usernameOrId: string,
  creators: CreatorProfile[] = SEED_CREATORS
): CreatorGender {
  const clean = usernameOrId.trim().toLowerCase().replace(/^@/, '');
  const match = creators.find(
    (c) => c.username.toLowerCase() === clean || c.id.toLowerCase() === clean
  );
  if (match?.gender) return match.gender;
  if (
    clean.includes('sita') ||
    clean.includes('anisha') ||
    clean.includes('maya') ||
    clean.includes('priya') ||
    clean.includes('thamel_threads')
  ) {
    return 'female';
  }
  if (clean.includes('club') || clean.includes('&')) return 'duo';
  return 'male';
}

export function resolveGiftCategory(giftName: string, coinCost: number): GiftCategory {
  const clean = giftName.toLowerCase().replace(/\s*×\d+$/, '').trim();
  const found = GIFT_CATALOG.find((g) => g.name.toLowerCase() === clean);
  if (found) return found.category;
  if (clean.includes('heart') || clean.includes('kiss') || clean.includes('love') || clean.includes('ring') || clean.includes('wings')) {
    return 'Love';
  }
  if (clean.includes('momo') || clean.includes('chiya') || clean.includes('laphing') || clean.includes('roti') || clean.includes('yomari')) {
    return 'Nepali Snacks';
  }
  if (clean.includes('rose') || clean.includes('star') || clean.includes('marigold') || clean.includes('lantern') || clean.includes('diyo') || clean.includes('rangoli')) {
    return 'Floral & Love';
  }
  if (clean.includes('car') || clean.includes('yacht')) {
    return 'Luxury & Rides';
  }
  if (clean.includes('bonfire') || clean.includes('summit') || clean.includes('galaxy') || clean.includes('chhath') || clean.includes('arghya') || clean.includes('surya') || coinCost >= 2000) {
    return 'Himalayan VIP';
  }
  return 'Culture & Music';
}

export function createSeedWalletTransactions(now = Date.now()): WalletTransaction[] {
  return [
    {
      id: 'tx1',
      title: 'Coin Recharge (2,000 + 350 Bonus)',
      subtitle: 'Paid via Khalti • NPR 1,500',
      coinDelta: 2350,
      amountNpr: 1500,
      provider: 'Khalti',
      txType: 'credit',
      status: 'Completed',
      createdAtLabel: 'Today',
      timestamp: now - 14_400_000,
    },
    {
      id: 'tx2',
      title: 'Sent Thamel Supercar 🏎️',
      subtitle: 'To @pubg_nepal_pro (Male • Gaming) in LIVE Room',
      coinDelta: -500,
      amountNpr: null,
      provider: null,
      txType: 'debit',
      status: 'Completed',
      createdAtLabel: '12h ago',
      timestamp: now - 43_200_000,
    },
    {
      id: 'tx3',
      title: 'Sent Phewa Yacht ⛵',
      subtitle: 'To @sita_pokhara (Female • Travel) in LIVE Room',
      coinDelta: -299,
      amountNpr: null,
      provider: null,
      txType: 'debit',
      status: 'Completed',
      createdAtLabel: '20h ago',
      timestamp: now - 72_000_000,
    },
    {
      id: 'tx4',
      title: 'Sent Sarangi Encore 🎻',
      subtitle: 'To @sarangi_sessions (Male • Music) in LIVE Room',
      coinDelta: -100,
      amountNpr: null,
      provider: null,
      txType: 'debit',
      status: 'Completed',
      createdAtLabel: '2 days ago',
      timestamp: now - 172_800_000,
    },
    {
      id: 'tx5',
      title: 'Coin Recharge (1,000 + 150 Bonus)',
      subtitle: 'Paid via eSewa • NPR 800 (incl. 10% fee notice)',
      coinDelta: 1150,
      amountNpr: 800,
      provider: 'eSewa',
      txType: 'credit',
      status: 'Completed',
      createdAtLabel: '3 days ago',
      timestamp: now - 259_200_000,
    },
    {
      id: 'tx6',
      title: 'Sent Swayambhu Lanterns 🏮',
      subtitle: 'To @thamel_threads (Female • Fashion) on Short Feed',
      coinDelta: -75,
      amountNpr: null,
      provider: null,
      txType: 'debit',
      status: 'Completed',
      createdAtLabel: '4 days ago',
      timestamp: now - 345_600_000,
    },
    {
      id: 'tx7',
      title: 'Sent Chicken Momo ×4 🥟',
      subtitle: 'To @momo_dai (Male • Food) on Short Feed',
      coinDelta: -20,
      amountNpr: null,
      provider: null,
      txType: 'debit',
      status: 'Completed',
      createdAtLabel: '5 days ago',
      timestamp: now - 432_000_000,
    },
    {
      id: 'tx8',
      title: 'Sent Laligurans Rose 🌹',
      subtitle: 'To @maya_melodies (Female • Music) on Short Feed',
      coinDelta: -10,
      amountNpr: null,
      provider: null,
      txType: 'debit',
      status: 'Completed',
      createdAtLabel: '6 days ago',
      timestamp: now - 518_400_000,
    },
    {
      id: 'tx9',
      title: 'Creator Gift Earnings Summary',
      subtitle: 'Creator payouts paused under policy review',
      coinDelta: 0,
      amountNpr: 2410,
      provider: 'AVYRA Policy',
      txType: 'credit',
      status: 'Pending Policy',
      createdAtLabel: '1 week ago',
      timestamp: now - 604_800_000,
    },
  ];
}

export function createSeedGiftHistory(now = Date.now()): GiftHistoryRecord[] {
  return [
    { id: 'gh1', giftName: 'Thamel Supercar', giftEmoji: '🏎️', giftCategory: 'Luxury & Rides', coinCost: 500, peerUsername: 'pubg_nepal_pro', recipientGender: 'male', direction: 'sent', createdAtLabel: '12h ago', timestamp: now - 43_200_000 },
    { id: 'gh2', giftName: 'Phewa Yacht', giftEmoji: '⛵', giftCategory: 'Luxury & Rides', coinCost: 299, peerUsername: 'sita_pokhara', recipientGender: 'female', direction: 'sent', createdAtLabel: '20h ago', timestamp: now - 72_000_000 },
    { id: 'gh3', giftName: 'Sarangi Encore', giftEmoji: '🎻', giftCategory: 'Culture & Music', coinCost: 100, peerUsername: 'sarangi_sessions', recipientGender: 'male', direction: 'sent', createdAtLabel: '2 days ago', timestamp: now - 172_800_000 },
    { id: 'gh4', giftName: 'Swayambhu Lanterns', giftEmoji: '🏮', giftCategory: 'Floral & Love', coinCost: 75, peerUsername: 'thamel_threads', recipientGender: 'female', direction: 'sent', createdAtLabel: '4 days ago', timestamp: now - 345_600_000 },
    { id: 'gh5', giftName: 'Chicken Momo ×4', giftEmoji: '🥟', giftCategory: 'Nepali Snacks', coinCost: 20, peerUsername: 'momo_dai', recipientGender: 'male', direction: 'sent', createdAtLabel: '5 days ago', timestamp: now - 432_000_000 },
    { id: 'gh6', giftName: 'Laligurans Rose', giftEmoji: '🌹', giftCategory: 'Floral & Love', coinCost: 10, peerUsername: 'maya_melodies', recipientGender: 'female', direction: 'sent', createdAtLabel: '6 days ago', timestamp: now - 518_400_000 },
    { id: 'gh7', giftName: 'Chicken Momo ×10', giftEmoji: '🥟', giftCategory: 'Nepali Snacks', coinCost: 50, peerUsername: 'momo_dai', recipientGender: 'male', direction: 'received', createdAtLabel: '5 days ago', timestamp: now - 432_000_000 },
    { id: 'gh8', giftName: 'Patan Royal Palace', giftEmoji: '🏰', giftCategory: 'Culture & Music', coinCost: 1000, peerUsername: 'ktm_comedy_club', recipientGender: 'duo', direction: 'received', createdAtLabel: '1 week ago', timestamp: now - 604_800_000 },
  ];
}

export function createSeedConversations(now = Date.now()): Conversation[] {
  return [
    {
      id: 'conv1',
      peerId: 'c1',
      peerName: 'Sita Gurung',
      peerUsername: 'sita_pokhara',
      lastMessage: 'Sunrise flight slots are open tomorrow at 6 AM!',
      lastTimestampLabel: '12m',
      unreadCount: 2,
      isMuted: false,
      isOnline: true,
      updatedAt: now - 720_000,
    },
    {
      id: 'conv2',
      peerId: 'c2',
      peerName: 'Bikash Tamang',
      peerUsername: 'momo_dai',
      lastMessage: "Let's film the Patan jhol momo collab this Friday 🥟",
      lastTimestampLabel: '2h',
      unreadCount: 1,
      isMuted: false,
      isOnline: true,
      updatedAt: now - 7_200_000,
    },
    {
      id: 'conv3',
      peerId: 'c3',
      peerName: 'Prakash Gandharba',
      peerUsername: 'sarangi_sessions',
      lastMessage: 'Sent you the clean Resham Firiri WAV stem.',
      lastTimestampLabel: 'Yesterday',
      unreadCount: 0,
      isMuted: false,
      isOnline: false,
      updatedAt: now - 86_400_000,
    },
    {
      id: 'conv4',
      peerId: 'c5',
      peerName: 'Roshni & Niraj',
      peerUsername: 'ktm_comedy_club',
      lastMessage: 'Haha that Boudha traffic clip was gold!',
      lastTimestampLabel: '3d',
      unreadCount: 0,
      isMuted: true,
      isOnline: false,
      updatedAt: now - 259_200_000,
    },
  ];
}

export function createSeedChatMessages(now = Date.now()): ChatMessage[] {
  return [
    { id: 'msg1', conversationId: 'conv1', senderIsMe: false, text: 'Namaste Aarav! Loved your Boudha morning reel.', timestampLabel: '9:15 AM', dayGroup: 'Yesterday', createdAt: now - 90_000_000 },
    { id: 'msg2', conversationId: 'conv1', senderIsMe: true, text: 'Thank you Sita! Planning a Pokhara trip next week.', timestampLabel: '9:22 AM', dayGroup: 'Yesterday', createdAt: now - 89_000_000 },
    { id: 'msg3', conversationId: 'conv1', senderIsMe: false, text: 'Sunrise flight slots are open tomorrow at 6 AM!', timestampLabel: '10:40 AM', dayGroup: 'Today', createdAt: now - 720_000 },
    { id: 'msg4', conversationId: 'conv2', senderIsMe: true, text: 'Yo dai, which Patan spot had the best sesame achar?', timestampLabel: '11:05 AM', dayGroup: 'Today', createdAt: now - 10_000_000 },
    { id: 'msg5', conversationId: 'conv2', senderIsMe: false, text: "Let's film the Patan jhol momo collab this Friday 🥟", timestampLabel: '11:18 AM', dayGroup: 'Today', createdAt: now - 7_200_000 },
    { id: 'msg6', conversationId: 'conv3', senderIsMe: false, text: 'Sent you the clean Resham Firiri WAV stem.', timestampLabel: '4:12 PM', dayGroup: 'Yesterday', createdAt: now - 86_400_000 },
    { id: 'msg7', conversationId: 'conv4', senderIsMe: false, text: 'Haha that Boudha traffic clip was gold!', timestampLabel: '2:30 PM', dayGroup: 'Earlier', createdAt: now - 259_200_000 },
  ];
}

export function createSeedNotifications(now = Date.now()): NotificationItem[] {
  return [
    { id: 'n1', category: NotificationCategory.LIKES, actorId: 'c1', actorName: 'Sita Gurung', actorUsername: 'sita_pokhara', message: 'liked your video', previewText: 'Morning chiya & Boudhanath kora walk', timeLabel: '8m', isRead: false, createdAt: now - 480_000 },
    { id: 'n2', category: NotificationCategory.COMMENTS, actorId: 'c2', actorName: 'Bikash Tamang', actorUsername: 'momo_dai', message: 'replied to your comment', previewText: '"Right behind Golden Temple east gate!"', timeLabel: '32m', isRead: false, createdAt: now - 1_920_000 },
    { id: 'n3', category: NotificationCategory.FOLLOWERS, actorId: 'c8', actorName: 'Anisha Shakya', actorUsername: 'thamel_threads', message: 'started following you', previewText: null, timeLabel: '1h', isRead: false, createdAt: now - 3_600_000 },
    { id: 'n4', category: NotificationCategory.LIVE, actorId: 'c3', actorName: 'Prakash Gandharba', actorUsername: 'sarangi_sessions', message: 'is LIVE now: Live Sarangi & Acoustic Requests', previewText: null, timeLabel: '2h', isRead: true, createdAt: now - 7_200_000 },
    { id: 'n5', category: NotificationCategory.MENTIONS, actorId: 'c5', actorName: 'Roshni & Niraj', actorUsername: 'ktm_comedy_club', message: 'mentioned you in a caption', previewText: '#Kathmandu creator meetup this Saturday', timeLabel: '5h', isRead: true, createdAt: now - 18_000_000 },
  ];
}

export const DEFAULT_GENRE_AFFINITY: Record<string, number> = {
  travel: 3,
  food: 4,
  music: 3,
  comedy: 2,
  gaming: 2,
  technology: 1,
  sports: 1,
  fashion: 1,
  lifestyle: 2,
};

export function createSeedCreatorCoinAccounts(now = Date.now()): Record<string, CreatorCoinAccount> {
  const accounts: Record<string, CreatorCoinAccount> = {};
  for (const c of SEED_CREATORS) {
    const baseGross = c.isLiveNow ? 1200 : 450;
    const split = computeGiftCoinSplit(baseGross);
    accounts[c.username.toLowerCase()] = {
      username: c.username,
      displayName: c.displayName,
      grossGiftedCoins: baseGross,
      netEarnedCoins: split.receiverCreditCoins,
      giftsReceivedCount: c.isLiveNow ? 4 : 2,
      lastGiftEmoji: c.genreKey === 'music' ? '🎻' : c.genreKey === 'travel' ? '⛵' : '🥟',
      lastUpdatedAt: now - 86_400_000,
    };
  }
  for (const gh of createSeedGiftHistory(now).filter((g) => g.direction === 'sent')) {
    const key = gh.peerUsername.toLowerCase();
    const split = computeGiftCoinSplit(gh.coinCost);
    const prev = accounts[key];
    if (prev) {
      accounts[key] = {
        ...prev,
        grossGiftedCoins: prev.grossGiftedCoins + gh.coinCost,
        netEarnedCoins: prev.netEarnedCoins + split.receiverCreditCoins,
        giftsReceivedCount: prev.giftsReceivedCount + 1,
        lastGiftEmoji: gh.giftEmoji,
        lastUpdatedAt: Math.max(prev.lastUpdatedAt, gh.timestamp),
      };
    }
  }
  return accounts;
}


