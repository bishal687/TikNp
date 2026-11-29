import {
  CREATE_SESSION_VERSION,
  type CreateAssetKind,
  type CreatePersistenceStatus,
  type CreateRuntimeAssets,
  type CreateSessionData,
  type CreateSessionRecord,
  type CreateStoredCheckpoint,
} from './model.ts'

const DATABASE_NAME = 'tiknp-create-workflow'
const DATABASE_VERSION = 1
const SESSION_STORE = 'sessions'
const ASSET_STORE = 'assets'
export const ABANDONED_SESSION_RETENTION_MS = 7 * 24 * 60 * 60 * 1000

export interface CreateCheckpointSaveResult {
  ok: boolean
  mediaPersisted: boolean
  status: CreatePersistenceStatus
  warning: string | null
}

export interface CreateCheckpointStorage {
  save: (session: CreateSessionData, assets: CreateRuntimeAssets) => Promise<CreateCheckpointSaveResult>
  loadLatest: () => Promise<CreateStoredCheckpoint | null>
  discard: (sessionId: string) => Promise<void>
  cleanupAbandonedSessions: (retentionMs?: number) => Promise<number>
}

interface CreateStoredAssetRecord {
  id: string
  sessionId: string
  kind: CreateAssetKind
  blob: Blob
  name: string
  type: string
  lastModified: number
}

export interface CreateCheckpointRepository {
  putSession: (record: CreateSessionRecord) => Promise<void>
  listSessions: () => Promise<CreateSessionRecord[]>
  replaceAssets: (sessionId: string, assets: Array<{ kind: CreateAssetKind; file: File }>) => Promise<void>
  listAssets: (sessionId: string) => Promise<CreateStoredAssetRecord[]>
  deleteSession: (sessionId: string) => Promise<void>
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'))
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction was aborted.'))
  })
}

function openDatabase(factory: IDBFactory | null | undefined): Promise<IDBDatabase> {
  if (!factory) return Promise.reject(new Error('IndexedDB is not available in this browser.'))
  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(SESSION_STORE)) {
        database.createObjectStore(SESSION_STORE, { keyPath: 'id' })
      }
      if (!database.objectStoreNames.contains(ASSET_STORE)) {
        const assets = database.createObjectStore(ASSET_STORE, { keyPath: 'id' })
        assets.createIndex('sessionId', 'sessionId', { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Unable to open Create session storage.'))
    request.onblocked = () => reject(new Error('Create session storage is blocked by another tab.'))
  })
}

export class IndexedDbCreateCheckpointRepository implements CreateCheckpointRepository {
  private readonly factory: IDBFactory | null | undefined

  constructor(factory: IDBFactory | null | undefined) {
    this.factory = factory
  }

  async putSession(record: CreateSessionRecord): Promise<void> {
    const database = await openDatabase(this.factory)
    try {
      const transaction = database.transaction(SESSION_STORE, 'readwrite')
      const request = transaction.objectStore(SESSION_STORE).put(record)
      await Promise.all([requestResult(request), transactionDone(transaction)])
    } finally {
      database.close()
    }
  }

  async listSessions(): Promise<CreateSessionRecord[]> {
    const database = await openDatabase(this.factory)
    try {
      const transaction = database.transaction(SESSION_STORE, 'readonly')
      const records = await requestResult(transaction.objectStore(SESSION_STORE).getAll())
      await transactionDone(transaction)
      return (records as CreateSessionRecord[]).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    } finally {
      database.close()
    }
  }

  async replaceAssets(sessionId: string, assets: Array<{ kind: CreateAssetKind; file: File }>): Promise<void> {
    const database = await openDatabase(this.factory)
    try {
      const transaction = database.transaction(ASSET_STORE, 'readwrite')
      const store = transaction.objectStore(ASSET_STORE)
      const index = store.index('sessionId')
      await new Promise<void>((resolve, reject) => {
        const request = index.openCursor(IDBKeyRange.only(sessionId))
        request.onerror = () => reject(request.error ?? new Error('Unable to clear old Create media.'))
        request.onsuccess = () => {
          const cursor = request.result
          if (cursor) {
            cursor.delete()
            cursor.continue()
            return
          }
          for (const asset of assets) {
            const record: CreateStoredAssetRecord = {
              id: `${sessionId}:${asset.kind}`,
              sessionId,
              kind: asset.kind,
              blob: asset.file,
              name: asset.file.name,
              type: asset.file.type,
              lastModified: asset.file.lastModified,
            }
            store.put(record)
          }
          resolve()
        }
      })
      await transactionDone(transaction)
    } finally {
      database.close()
    }
  }

  async listAssets(sessionId: string): Promise<CreateStoredAssetRecord[]> {
    const database = await openDatabase(this.factory)
    try {
      const transaction = database.transaction(ASSET_STORE, 'readonly')
      const records = await requestResult(transaction.objectStore(ASSET_STORE).index('sessionId').getAll(sessionId))
      await transactionDone(transaction)
      return records as CreateStoredAssetRecord[]
    } finally {
      database.close()
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    const database = await openDatabase(this.factory)
    try {
      const transaction = database.transaction([SESSION_STORE, ASSET_STORE], 'readwrite')
      transaction.objectStore(SESSION_STORE).delete(sessionId)
      const store = transaction.objectStore(ASSET_STORE)
      await new Promise<void>((resolve, reject) => {
        const request = store.index('sessionId').openCursor(IDBKeyRange.only(sessionId))
        request.onerror = () => reject(request.error ?? new Error('Unable to clear Create media.'))
        request.onsuccess = () => {
          const cursor = request.result
          if (!cursor) {
            resolve()
            return
          }
          cursor.delete()
          cursor.continue()
        }
      })
      await transactionDone(transaction)
    } finally {
      database.close()
    }
  }
}

function isQuotaError(error: unknown): boolean {
  const name = (error as { name?: unknown } | null)?.name
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED'
}

function quotaWarning(context: 'session' | 'media'): string {
  return context === 'session'
    ? 'Browser storage quota was exceeded while saving this Create session. Keep this tab open; reloading may lose your progress.'
    : 'Your editing details were saved, but browser storage quota prevented the video or audio files from being retained. Reloading will require selecting the media again.'
}

function unavailableWarning(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  if (/not available|unsupported/i.test(message)) {
    return 'This browser cannot save Create sessions. Keep this tab open; reloading may lose your selected media.'
  }
  return 'Create session storage is unavailable. Keep this tab open; reloading may lose your selected media.'
}

function assetList(assets: CreateRuntimeAssets): Array<{ kind: CreateAssetKind; file: File }> {
  const entries: Array<{ kind: CreateAssetKind; file: File }> = []
  if (assets.sourceFile) entries.push({ kind: 'source', file: assets.sourceFile })
  if (assets.exportFile) entries.push({ kind: 'export', file: assets.exportFile })
  if (assets.coverFile) entries.push({ kind: 'cover', file: assets.coverFile })
  if (assets.localMusicFile) entries.push({ kind: 'local-audio', file: assets.localMusicFile })
  return entries
}

export class IndexedDbCreateCheckpointStorage implements CreateCheckpointStorage {
  private readonly repository: CreateCheckpointRepository

  constructor(repository: CreateCheckpointRepository) {
    this.repository = repository
  }

  async save(session: CreateSessionData, assets: CreateRuntimeAssets): Promise<CreateCheckpointSaveResult> {
    const files = assetList(assets)
    const baseRecord: CreateSessionRecord = {
      ...session,
      version: CREATE_SESSION_VERSION,
      mediaStatus: files.length > 0 ? 'missing' : 'none',
      mediaError: null,
    }

    try {
      await this.repository.putSession(baseRecord)
    } catch (error) {
      return {
        ok: false,
        mediaPersisted: false,
        status: 'unavailable',
        warning: isQuotaError(error) ? quotaWarning('session') : unavailableWarning(error),
      }
    }

    if (files.length === 0) {
      try {
        await this.repository.replaceAssets(session.id, [])
        return { ok: true, mediaPersisted: true, status: 'saved', warning: null }
      } catch (error) {
        return {
          ok: true,
          mediaPersisted: false,
          status: 'metadata-only',
          warning: isQuotaError(error) ? quotaWarning('media') : unavailableWarning(error),
        }
      }
    }

    try {
      await this.repository.replaceAssets(session.id, files)
      await this.repository.putSession({ ...baseRecord, mediaStatus: 'complete' })
      return { ok: true, mediaPersisted: true, status: 'saved', warning: null }
    } catch (error) {
      const warning = isQuotaError(error) ? quotaWarning('media') : unavailableWarning(error)
      try {
        await this.repository.replaceAssets(session.id, [])
        await this.repository.putSession({ ...baseRecord, mediaStatus: 'missing', mediaError: warning })
      } catch {
        // The in-memory session remains authoritative when storage cannot be updated.
      }
      return { ok: true, mediaPersisted: false, status: 'metadata-only', warning }
    }
  }

  async loadLatest(): Promise<CreateStoredCheckpoint | null> {
    const records = await this.repository.listSessions()
    const record = records[0]
    if (!record || record.version !== CREATE_SESSION_VERSION) return null
    try {
      const storedAssets = record.mediaStatus === 'missing' ? [] : await this.repository.listAssets(record.id)
      const assets: Partial<Record<CreateAssetKind, File>> = {}
      for (const asset of storedAssets) {
        assets[asset.kind] = new File([asset.blob], asset.name, {
          type: asset.type,
          lastModified: asset.lastModified,
        })
      }
      return { record, assets }
    } catch {
      return { record: { ...record, mediaStatus: 'missing', mediaError: 'Saved media could not be read.' }, assets: {} }
    }
  }

  async discard(sessionId: string): Promise<void> {
    await this.repository.deleteSession(sessionId)
  }

  async cleanupAbandonedSessions(retentionMs = ABANDONED_SESSION_RETENTION_MS): Promise<number> {
    const records = await this.repository.listSessions()
    if (records.length === 0) return 0
    const newestId = records[0].id
    const cutoff = Date.now() - retentionMs
    let removed = 0
    for (const record of records) {
      const timestamp = Date.parse(record.updatedAt)
      if (record.id !== newestId && Number.isFinite(timestamp) && timestamp < cutoff) {
        await this.repository.deleteSession(record.id)
        removed += 1
      }
    }
    return removed
  }
}

export function createIndexedDbCreateCheckpointStorage(
  factory: IDBFactory | null | undefined = globalThis.indexedDB,
): CreateCheckpointStorage {
  return new IndexedDbCreateCheckpointStorage(new IndexedDbCreateCheckpointRepository(factory))
}
