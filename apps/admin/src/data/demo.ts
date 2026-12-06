export type User = { id: string; name: string; username: string; avatar: string; bio: string; followers: number; following: number; likes: number; verified?: boolean; location?: string; joined?: string; website?: string }
export type Post = { id: string; user: User; caption: string; hashtags: string[]; videoUrl: string; thumbnail: string; likes: number; comments: number; shares: number; saves: number; sound: string; createdAt: string; views?: number; duration?: string }

export const me: User = { id: 'me', name: 'You', username: 'you', avatar: 'https://i.pravatar.cc/100?img=1', bio: 'AVYRA creator sharing moments from Nepal', followers: 12400, following: 340, likes: 89000, verified: false, location: 'Kathmandu, Nepal', joined: 'Mar 2025' }

export const users: User[] = [
  { id: '1', name: 'Aarav Sharma', username: 'aarav', avatar: 'https://i.pravatar.cc/100?img=2', bio: 'Nepal travel & food explorer ??', followers: 45000, following: 200, likes: 320000, verified: true, location: 'Kathmandu, Nepal', joined: 'Jan 2024' },
  { id: '2', name: 'Sita Rai', username: 'sita', avatar: 'https://i.pravatar.cc/100?img=5', bio: 'Dance & lifestyle creator ??', followers: 82000, following: 120, likes: 1200000, verified: true, location: 'Pokhara, Nepal', joined: 'Jun 2023' },
  { id: '3', name: 'Bikash Thapa', username: 'bikash', avatar: 'https://i.pravatar.cc/100?img=8', bio: 'Tech & gadgets reviewer ??', followers: 15000, following: 500, likes: 90000, verified: false, location: 'Butwal, Nepal', joined: 'Sep 2024' },
  { id: '4', name: 'Priya Joshi', username: 'priya', avatar: 'https://i.pravatar.cc/100?img=9', bio: 'Music & sessions', followers: 27000, following: 89, likes: 180000, verified: true, location: 'Lalitpur, Nepal', joined: 'Nov 2023' },
  { id: '5', name: 'Rohan Shrestha', username: 'rohan', avatar: 'https://i.pravatar.cc/100?img=11', bio: 'Photography & mountains ??', followers: 38000, following: 150, likes: 210000, verified: true, location: 'Dharan, Nepal', joined: 'Mar 2024' },
  { id: '6', name: 'Anisha Gurung', username: 'anisha', avatar: 'https://i.pravatar.cc/100?img=16', bio: 'Music & dance ??', followers: 22000, following: 95, likes: 150000, verified: false, location: 'Biratnagar, Nepal', joined: 'Jul 2024' },
  { id: '7', name: 'Suman Adhikari', username: 'suman', avatar: 'https://i.pravatar.cc/100?img=20', bio: 'Tech enthusiast & gadgets ??', followers: 12000, following: 300, likes: 67000, verified: false, location: 'Chitwan, Nepal', joined: 'Oct 2024' },
  { id: '8', name: 'Kriti Thapa', username: 'kriti', avatar: 'https://i.pravatar.cc/100?img=24', bio: 'Lifestyle creator ??', followers: 56000, following: 180, likes: 420000, verified: true, location: 'Kathmandu, Nepal', joined: 'Apr 2023' },
  { id: '9', name: 'Ramesh Adhikari', username: 'ramesh', avatar: 'https://i.pravatar.cc/100?img=28', bio: 'Travel & adventure vlogger ??', followers: 31000, following: 110, likes: 190000, verified: false, location: 'Pokhara, Nepal', joined: 'Dec 2023' },
  { id: '10', name: 'Comedy Junction', username: 'comedyjn', avatar: 'https://i.pravatar.cc/100?img=14', bio: 'Nepali comedy & entertainment ??', followers: 67000, following: 45, likes: 890000, verified: true, location: 'Kathmandu, Nepal', joined: 'Feb 2023' },
  { id: '11', name: 'Melody Nepal', username: 'melody', avatar: 'https://i.pravatar.cc/100?img=25', bio: 'Singing & music covers ??', followers: 41000, following: 75, likes: 310000, verified: true, location: 'Dharan, Nepal', joined: 'Jan 2024' },
  { id: '12', name: 'Foodie Nepal', username: 'foodie', avatar: 'https://i.pravatar.cc/100?img=33', bio: 'Nepali food & street food tours ??', followers: 29000, following: 140, likes: 230000, verified: false, location: 'Kathmandu, Nepal', joined: 'May 2024' },
]

export const posts: Post[] = [
  { id: 'p1', user: users[0], caption: 'Sunrise over Pokhara! The Himalayas never disappoint ??', hashtags: ['nepal', 'pokhara', 'travel', 'himalaya'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p1/400/700', likes: 12400, comments: 342, shares: 89, saves: 210, sound: 'Original sound - Aarav', createdAt: '2h', views: 45000, duration: '0:15' },
  { id: 'p2', user: users[1], caption: 'New dance challenge ?? Can you keep up? #DanceNepal', hashtags: ['dance', 'trending', 'nepaldance'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p2/400/700', likes: 89000, comments: 1200, shares: 450, saves: 3200, sound: 'Trending beat - DJ Nepal', createdAt: '5h', views: 230000, duration: '0:32' },
  { id: 'p3', user: users[2], caption: 'Unboxing the latest smartphone ?? Full review in bio!', hashtags: ['tech', 'review', 'unboxing', 'gadgets'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p3/400/700', likes: 3200, comments: 88, shares: 12, saves: 45, sound: 'Original sound - Bikash', createdAt: '1d', views: 12300, duration: '1:15' },
  { id: 'p4', user: users[3], caption: 'Acoustic session from Lalitpur ?? Request your favorite song!', hashtags: ['music', 'acoustic', 'music', 'nepalimusic'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p4/400/700', likes: 15600, comments: 560, shares: 230, saves: 890, sound: 'Acoustic guitar - Melody Nepal', createdAt: '3h', views: 67000, duration: '2:45' },
  { id: 'p5', user: users[4], caption: 'Chitwan National Park safari ?? Spotted a rhino today!', hashtags: ['travel', 'wildlife', 'chitwan', 'nature'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p5/400/700', likes: 28000, comments: 740, shares: 310, saves: 1500, sound: 'Jungle sounds - Rohan', createdAt: '6h', views: 89000, duration: '0:48' },
  { id: 'p6', user: users[5], caption: 'Traditional Nepali dance performance ??', hashtags: ['dance', 'culture', 'tradition', 'nepal'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p6/400/700', likes: 44000, comments: 980, shares: 420, saves: 1800, sound: 'Traditional beat - Anisha', createdAt: '12h', views: 150000, duration: '0:24' },
  { id: 'p7', user: users[6], caption: 'Best budget smartphones under NPR 30,000 ??', hashtags: ['tech', 'budget', 'smartphone', 'nepal'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p7/400/700', likes: 8900, comments: 320, shares: 150, saves: 600, sound: 'Tech review - Suman', createdAt: '18h', views: 34000, duration: '1:02' },
  { id: 'p8', user: users[7], caption: 'Morning yoga by Phewa Lake ?? Find your peace.', hashtags: ['lifestyle', 'yoga', 'pokhara', 'wellness'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p8/400/700', likes: 67000, comments: 1400, shares: 560, saves: 2900, sound: 'Calm instrumental - Kriti', createdAt: '1d', views: 180000, duration: '0:55' },
  { id: 'p9', user: users[8], caption: 'Street food tour of Kathmandu ?? Momos, chatpate, and more!', hashtags: ['food', 'kathmandu', 'streetfood', 'momo'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p9/400/700', likes: 52000, comments: 1100, shares: 380, saves: 2100, sound: 'Foodie vibes - Ramesh', createdAt: '2d', views: 110000, duration: '1:20' },
  { id: 'p10', user: users[9], caption: 'Comedy sketch: When Nepali parents find out about your grades ??', hashtags: ['comedy', 'nepali', 'humor', 'relatable'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p10/400/700', likes: 145000, comments: 3200, shares: 1200, saves: 5400, sound: 'Comedy sting - Comedy JN', createdAt: '3d', views: 560000, duration: '0:24' },
  { id: 'p11', user: users[10], caption: 'Nepali folk song cover ?? Your requests are welcome!', hashtags: ['music', 'folk', 'cover', 'nepalisong'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p11/400/700', likes: 38000, comments: 890, shares: 340, saves: 1600, sound: 'Folk melody - Melody Nepal', createdAt: '4d', views: 120000, duration: '3:10' },
  { id: 'p12', user: users[11], caption: 'Newari cuisine feast ?? Yomari, bara, and chatamari!', hashtags: ['food', 'newari', 'cuisine', 'nepalifood'], videoUrl: '/assets/demo.mp4', thumbnail: 'https://picsum.photos/seed/p12/400/700', likes: 31000, comments: 650, shares: 280, saves: 1200, sound: 'Kitchen sounds - Foodie Nepal', createdAt: '5d', views: 95000, duration: '0:45' },
]

export const suggestedUsers: User[] = [
  users[3], users[4], users[5], users[6], users[7], users[8], users[9], users[10], users[11],
]

export const trendingHashtags = [
  { tag: '#Nepal', count: '124K posts', desc: 'Discover Nepal' },
  { tag: '#Kathmandu', count: '45K posts', desc: 'Capital city moments' },
  { tag: '#NepalTravel', count: '32K posts', desc: 'Travel & tourism' },
  { tag: '#NepaliMusic', count: '28K posts', desc: 'Local music' },
  { tag: '#NepalComedy', count: '19K posts', desc: 'Funny content' },
  { tag: '#FoodNepal', count: '15K posts', desc: 'Nepali food' },
  { tag: '#TechNepal', count: '12K posts', desc: 'Technology' },
  { tag: '#Pokhara', count: '11K posts', desc: 'Lake city' },
  { tag: '#NepalDance', count: '9K posts', desc: 'Dance & culture' },
  { tag: '#Himalaya', count: '8K posts', desc: 'Mountain adventures' },
]

export const notifications = [
  { id: 'n1', type: 'like', text: 'Aarav liked your video', time: '2m', avatar: users[0].avatar },
  { id: 'n2', type: 'follow', text: 'Sita started following you', time: '1h', avatar: users[1].avatar },
  { id: 'n3', type: 'gift', text: 'You received a Diamond worth 500 coins', time: '3h', avatar: users[2].avatar },
  { id: 'n4', type: 'comment', text: 'Priya commented on your post', time: '5h', avatar: users[3].avatar },
  { id: 'n5', type: 'mention', text: 'Rohan mentioned you in a comment', time: '8h', avatar: users[4].avatar },
  { id: 'n6', type: 'follow', text: 'Kriti started following you', time: '1d', avatar: users[7].avatar },
  { id: 'n7', type: 'like', text: 'Comedy Junction liked your video', time: '2d', avatar: users[9].avatar },
  { id: 'n8', type: 'gift', text: 'You received a Crown worth 200 coins', time: '3d', avatar: users[10].avatar },
]

export const conversations = [
  { id: 'c1', user: users[0], last: 'Hey! Loved your latest video ??', time: '2m', unread: 2 },
  { id: 'c2', user: users[1], last: 'Thanks for the gift ??', time: '1h', unread: 0 },
  { id: 'c3', user: users[3], last: 'When are you posting next?', time: '5h', unread: 1 },
  { id: 'c4', user: users[4], last: 'Great tech review!', time: '1d', unread: 0 },
  { id: 'c5', user: users[7], last: 'Collab idea for Pokhara shoot', time: '2d', unread: 0 },
]

export const messages = [
  { id: 'm1', from: 'them', text: 'Hey! Loved your latest video ??', time: '2m' },
  { id: 'm2', from: 'me', text: 'Thank you! ??', time: '1m' },
  { id: 'm3', from: 'them', text: 'When are you posting next?', time: '5h' },
  { id: 'm4', from: 'me', text: 'This weekend hopefully!', time: '4h' },
]

export const coinPackages = [
  { id: 'cp1', coins: 100, price: 100, bonus: 0 },
  { id: 'cp2', coins: 500, price: 450, bonus: 50 },
  { id: 'cp3', coins: 1000, price: 850, bonus: 150 },
  { id: 'cp4', coins: 5000, price: 4000, bonus: 1000 },
  { id: 'cp5', coins: 10000, price: 7500, bonus: 2500 },
]

export const gifts = [
  { id: 'g1', name: 'Rose', emoji: '??', price: 10 },
  { id: 'g2', name: 'Heart', emoji: '??', price: 50 },
  { id: 'g3', name: 'Crown', emoji: '??', price: 200 },
  { id: 'g4', name: 'Diamond', emoji: '??', price: 500 },
  { id: 'g5', name: 'Fire', emoji: '??', price: 1000 },
  { id: 'g6', name: 'Galaxy', emoji: '??', price: 5000 },
]

export const transactions = [
  { id: 't1', type: 'purchase', amount: 500, coins: 500, status: 'completed', date: '2026-10-28' },
  { id: 't2', type: 'gift', amount: -50, coins: -50, status: 'completed', date: '2026-10-29' },
  { id: 't3', type: 'payout', amount: 2000, coins: 0, status: 'pending', date: '2026-10-29' },
  { id: 't4', type: 'purchase', amount: 1000, coins: 1150, status: 'completed', date: '2026-10-27' },
  { id: 't5', type: 'gift', amount: -200, coins: -200, status: 'completed', date: '2026-10-26' },
]

export const earnings = { total: 12500, available: 8500, pending: 4000, gifts: 320 }

