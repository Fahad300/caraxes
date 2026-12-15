import type { AppEvent } from '../events'

/**
 * Where synced events live. The log is split into monthly buckets
 * ("2026-12") so each remote file stays small.
 *
 * GitHub is the first adapter. Another backend (a folder, WebDAV, a hosted
 * database) only needs to implement this interface.
 */
export interface SyncAdapter {
  /** Bucket name → opaque version string (changes whenever the bucket does). */
  list(): Promise<Map<string, string>>
  read(bucket: string): Promise<{ events: AppEvent[]; version: string }>
  /**
   * Write a bucket. `version` is what read() returned, or undefined for a new
   * bucket. Throws SyncConflict if the remote changed in between.
   */
  write(bucket: string, events: AppEvent[], version: string | undefined): Promise<string>
}

export class SyncConflict extends Error {
  constructor(bucket: string) {
    super(`Remote bucket ${bucket} changed during sync`)
    this.name = 'SyncConflict'
  }
}

export class SyncAuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SyncAuthError'
  }
}
