export interface MediaItem {
  id: string
  url: string
  type: 'video' | 'image'
  thumbnail?: string
  duration?: string
}

export interface PostSettings {
  visibility: string
  allowComments: boolean
  allowDownloads: boolean
  allowSharing: boolean
  allowRemix: boolean
}
