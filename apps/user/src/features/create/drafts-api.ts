export type VisibilityOption = 'public' | 'followers_only' | 'private'

export interface ServerDraftMedia {
  mediaId: string
  objectKey: string
  mediaType: string
  mimeType: string
  size: number
  displayOrder: number
  uploadStatus: 'pending' | 'uploaded' | 'failed'
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed'
  width: number | null
  height: number | null
  durationSeconds: number | null
  thumbnailUrl: string | null
  url: string | null
  error: string | null
}

export interface ServerDraft {
  postId: string
  caption: string | null
  visibility: VisibilityOption
  status: string
  mediaCount: number
  updatedAt: string
  media: ServerDraftMedia[]
}

export interface DraftMediaStatus {
  postId: string
  allUploaded: boolean
  allProcessed: boolean
  media: ServerDraftMedia[]
}

interface ApiEnvelope<T> {
  success: boolean
  message: string
  data: T
}

interface DraftMetadata {
  caption: string | null
  visibility: VisibilityOption
}

interface PublishResult {
  postId: string
  status: string
  publishedAt: string | null
  mediaCount: number
}

export async function getServerDrafts(): Promise<ServerDraft[]> {
  const { api } = await import('../../services/api')
  const response = await api.get<ApiEnvelope<ServerDraft[]>>('/users/me/drafts')
  return response.data
}

export async function getDraftMediaStatus(postId: string): Promise<DraftMediaStatus> {
  const { api } = await import('../../services/api')
  const response = await api.get<ApiEnvelope<DraftMediaStatus>>(
    `/posts/${encodeURIComponent(postId)}/media/status`,
  )
  return response.data
}

export async function updateServerDraft(
  postId: string,
  metadata: DraftMetadata,
): Promise<ServerDraft> {
  const { api } = await import('../../services/api')
  const response = await api.patch<ApiEnvelope<ServerDraft>>(
    `/posts/${encodeURIComponent(postId)}/draft`,
    metadata,
  )
  return response.data
}

export async function publishServerDraft(
  postId: string,
  metadata: DraftMetadata,
): Promise<PublishResult> {
  const { api } = await import('../../services/api')
  const response = await api.post<ApiEnvelope<PublishResult>>(
    `/posts/${encodeURIComponent(postId)}/publish`,
    metadata,
  )
  return response.data
}

export async function deleteServerDraft(postId: string): Promise<{ success: boolean }> {
  const { api } = await import('../../services/api')
  const response = await api.delete<ApiEnvelope<{ success: boolean }>>(
    `/posts/${encodeURIComponent(postId)}/draft`,
  )
  return response.data
}

export function canPublishServerDraft(
  status: DraftMediaStatus | null,
  draft: ServerDraft,
): boolean {
  if (!status || draft.status !== 'draft' || status.media.length === 0) return false

  const { media } = status
  const hasFailedMedia = media.some(
    item => item.uploadStatus === 'failed' || item.processingStatus === 'failed',
  )
  const allUploaded = status.allUploaded && media.every(item => item.uploadStatus === 'uploaded')
  const allProcessed = status.allProcessed && media.every(item => item.processingStatus === 'completed')
  const hasCompletedVideo = media.some(
    item => item.mediaType === 'video'
      && item.uploadStatus === 'uploaded'
      && item.processingStatus === 'completed',
  )

  return !hasFailedMedia && allUploaded && allProcessed && hasCompletedVideo
}
