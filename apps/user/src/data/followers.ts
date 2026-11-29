import { users, me } from './demo'

export type Follower = {
  id: string
  name: string
  username: string
  avatar: string
  verified?: boolean
  bio: string
  following: boolean
  followsYou: boolean
  requested?: boolean
  mutualCount?: number
  isPrivate?: boolean
}

const extras: Omit<Follower, 'following' | 'followsYou' | 'requested' | 'mutualCount'>[] = [
  { id: 'u4', name: 'Priya Joshi', username: 'priya', avatar: 'https://i.pravatar.cc/100?img=9', bio: 'Music & sessions', verified: true },
  { id: 'u5', name: 'Rohan Shrestha', username: 'rohan', avatar: 'https://i.pravatar.cc/100?img=11', bio: 'Photography & mountains', verified: true },
  { id: 'u6', name: 'Anisha Gurung', username: 'anisha', avatar: 'https://i.pravatar.cc/100?img=16', bio: 'Music & dance', verified: false },
  { id: 'u7', name: 'Suman Adhikari', username: 'suman', avatar: 'https://i.pravatar.cc/100?img=20', bio: 'Tech enthusiast', verified: false },
  { id: 'u8', name: 'Kriti Thapa', username: 'kriti', avatar: 'https://i.pravatar.cc/100?img=24', bio: 'Lifestyle creator', verified: true },
  { id: 'u9', name: 'Ramesh Adhikari', username: 'ramesh', avatar: 'https://i.pravatar.cc/100?img=28', bio: 'Travel & adventure vlogger', verified: false },
  { id: 'u10', name: 'Comedy Junction', username: 'comedyjn', avatar: 'https://i.pravatar.cc/100?img=14', bio: 'Nepali comedy & entertainment', verified: true },
  { id: 'u11', name: 'Melody Nepal', username: 'melody', avatar: 'https://i.pravatar.cc/100?img=25', bio: 'Singing & music covers', verified: true },
  { id: 'u12', name: 'Foodie Nepal', username: 'foodie', avatar: 'https://i.pravatar.cc/100?img=33', bio: 'Nepali food & street food tours', verified: false },
]

const demoFollowers: Follower[] = [
  { id: users[0].id, name: users[0].name, username: users[0].username, avatar: users[0].avatar, verified: users[0].verified, bio: users[0].bio, following: true, followsYou: true, mutualCount: 12 },
  { id: users[1].id, name: users[1].name, username: users[1].username, avatar: users[1].avatar, verified: users[1].verified, bio: users[1].bio, following: true, followsYou: true, mutualCount: 8 },
  { id: users[2].id, name: users[2].name, username: users[2].username, avatar: users[2].avatar, verified: users[2].verified, bio: users[2].bio, following: false, followsYou: true, mutualCount: 3 },
  ...extras.map((u, i) => ({ ...u, following: i % 2 === 0, followsYou: i % 3 !== 0, mutualCount: i % 4 === 0 ? 5 : undefined })),
]

const followersByUser: Record<string, Follower[]> = {
  me: demoFollowers,
  '1': [
    { id: me.id, name: me.name, username: me.username, avatar: me.avatar, bio: me.bio, following: true, followsYou: true, mutualCount: 4 },
    { id: users[1].id, name: users[1].name, username: users[1].username, avatar: users[1].avatar, verified: users[1].verified, bio: users[1].bio, following: false, followsYou: true, mutualCount: 2 },
    { id: users[2].id, name: users[2].name, username: users[2].username, avatar: users[2].avatar, verified: users[2].verified, bio: users[2].bio, following: true, followsYou: false },
    { id: 'u4', name: 'Priya Joshi', username: 'priya', avatar: 'https://i.pravatar.cc/100?img=9', bio: 'Music & sessions', verified: true, following: false, followsYou: false },
    { id: 'u5', name: 'Rohan Shrestha', username: 'rohan', avatar: 'https://i.pravatar.cc/100?img=11', bio: 'Photography & mountains', verified: true, following: true, followsYou: true, mutualCount: 6 },
    { id: 'u10', name: 'Comedy Junction', username: 'comedyjn', avatar: 'https://i.pravatar.cc/100?img=14', bio: 'Nepali comedy & entertainment', verified: true, following: true, followsYou: true, mutualCount: 5 },
  ],
  '2': [
    { id: me.id, name: me.name, username: me.username, avatar: me.avatar, bio: me.bio, following: false, followsYou: true },
    { id: users[0].id, name: users[0].name, username: users[0].username, avatar: users[0].avatar, verified: users[0].verified, bio: users[0].bio, following: true, followsYou: true, mutualCount: 9 },
    { id: 'u6', name: 'Anisha Gurung', username: 'anisha', avatar: 'https://i.pravatar.cc/100?img=16', bio: 'Music & dance', following: true, followsYou: false },
    { id: 'u7', name: 'Suman Adhikari', username: 'suman', avatar: 'https://i.pravatar.cc/100?img=20', bio: 'Tech enthusiast', following: false, followsYou: false },
    { id: 'u11', name: 'Melody Nepal', username: 'melody', avatar: 'https://i.pravatar.cc/100?img=25', bio: 'Singing & music covers', verified: true, following: false, followsYou: true, mutualCount: 3 },
  ],
  '3': [
    { id: me.id, name: me.name, username: me.username, avatar: me.avatar, bio: me.bio, following: true, followsYou: false },
    { id: users[0].id, name: users[0].name, username: users[0].username, avatar: users[0].avatar, verified: users[0].verified, bio: users[0].bio, following: false, followsYou: true },
    { id: 'u8', name: 'Kriti Thapa', username: 'kriti', avatar: 'https://i.pravatar.cc/100?img=24', bio: 'Lifestyle creator', verified: true, following: true, followsYou: true, mutualCount: 1 },
    { id: 'u12', name: 'Foodie Nepal', username: 'foodie', avatar: 'https://i.pravatar.cc/100?img=33', bio: 'Nepali food & street food tours', following: true, followsYou: false },
  ],
}

export function getFollowersFor(userId?: string): Follower[] {
  const key = !userId || userId === 'me' ? 'me' : userId
  const list = followersByUser[key]
  if (list) return list.map(f => ({ ...f }))
  return demoFollowers.map(f => ({ ...f }))
}

export function getTargetUser(userId?: string) {
  if (!userId || userId === 'me') return { id: 'me', name: me.name, username: me.username, avatar: me.avatar, verified: me.verified, followers: me.followers }
  const u = users.find(x => x.id === userId)
  if (u) return { id: u.id, name: u.name, username: u.username, avatar: u.avatar, verified: u.verified, followers: u.followers }
  return { id: userId, name: 'User', username: userId, avatar: 'https://i.pravatar.cc/100?img=3', followers: 0 }
}

export const CURRENT_USER_ID = 'me'
