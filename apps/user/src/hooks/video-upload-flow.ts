export interface VideoMetadata {
  duration: number | null
  width: number | null
  height: number | null
}

export interface VideoMediaPayload {
  fileName: string
  mimeType: string
  size: number
  mediaType: 'video'
  durationSeconds?: number
  width?: number
  height?: number
}

export type UploadIntent = 'publish' | 'draft'

export interface UploadStages {
  draftCreated: boolean
  videoUploaded: boolean
  videoProcessed: boolean
  coverUploaded: boolean
  coverConfirmed: boolean
  metadataUpdated: boolean
  published: boolean
}

export type UploadStage =
  | 'draft'
  | 'video'
  | 'processing'
  | 'cover'
  | 'metadata'
  | 'publish'

function isValidDuration(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function isValidDimension(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 4096
}

export function mergeVideoMetadata(
  preferred: Partial<VideoMetadata> | null | undefined,
  extracted: Partial<VideoMetadata> | null | undefined,
): VideoMetadata {
  return {
    duration: isValidDuration(preferred?.duration)
      ? preferred.duration
      : isValidDuration(extracted?.duration)
        ? extracted.duration
        : null,
    width: isValidDimension(preferred?.width)
      ? preferred.width
      : isValidDimension(extracted?.width)
        ? extracted.width
        : null,
    height: isValidDimension(preferred?.height)
      ? preferred.height
      : isValidDimension(extracted?.height)
        ? extracted.height
        : null,
  }
}

export function buildVideoMediaPayload(
  file: Pick<File, 'name' | 'type' | 'size'>,
  metadata: VideoMetadata,
): VideoMediaPayload {
  const normalized = mergeVideoMetadata(metadata, null)
  return {
    fileName: file.name,
    mimeType: file.type,
    size: file.size,
    mediaType: 'video',
    ...(normalized.duration !== null ? { durationSeconds: normalized.duration } : {}),
    ...(normalized.width !== null ? { width: normalized.width } : {}),
    ...(normalized.height !== null ? { height: normalized.height } : {}),
  }
}

export function createUploadStages(): UploadStages {
  return {
    draftCreated: false,
    videoUploaded: false,
    videoProcessed: false,
    coverUploaded: false,
    coverConfirmed: false,
    metadataUpdated: false,
    published: false,
  }
}

export function markUploadStageComplete(stages: UploadStages, stage: keyof UploadStages): UploadStages {
  if (stages[stage]) return stages
  return { ...stages, [stage]: true }
}

export function resetCoverUploadStages(stages: UploadStages): UploadStages {
  return {
    ...stages,
    coverUploaded: false,
    coverConfirmed: false,
    metadataUpdated: false,
    published: false,
  }
}

export function getNextUploadStage(
  stages: UploadStages,
  intent: UploadIntent,
  hasCover: boolean,
): UploadStage | null {
  if (!stages.draftCreated) return 'draft'
  if (!stages.videoUploaded) return 'video'
  if (!stages.videoProcessed) return 'processing'
  if (hasCover && (!stages.coverUploaded || !stages.coverConfirmed)) return 'cover'
  if (!stages.metadataUpdated) return 'metadata'
  if (intent === 'publish' && !stages.published) return 'publish'
  return null
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
}
