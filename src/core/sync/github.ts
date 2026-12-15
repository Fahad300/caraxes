import type { AppEvent } from '../events'
import { SyncAuthError, SyncConflict, type SyncAdapter } from './adapter'
import { parseBucket, serializeBucket } from './merge'

export interface GitHubTarget {
  owner: string
  repo: string
  token: string
  branch?: string
  /** Folder inside the repo. */
  dir?: string
}

const API = 'https://api.github.com'

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

function fromBase64(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ''))
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/**
 * Stores each month as events/YYYY-MM.json in a private GitHub repo, through
 * the REST contents API. Needs a fine-grained token with Contents read/write
 * on that one repo, and nothing else.
 */
export class GitHubAdapter implements SyncAdapter {
  private readonly t: Required<GitHubTarget>

  constructor(target: GitHubTarget) {
    this.t = { branch: 'main', dir: 'events', ...target }
  }

  private async call(path: string, init: RequestInit = {}): Promise<Response> {
    const res = await fetch(`${API}/repos/${this.t.owner}/${this.t.repo}/${path}`, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.t.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      cache: 'no-store',
    })
    if (res.status === 401 || res.status === 403) {
      throw new SyncAuthError('GitHub refused the token. Check it has Contents read and write on the data repo.')
    }
    return res
  }

  private file(bucket: string) {
    return `${this.t.dir}/${bucket}.json`
  }

  /** Confirms the repo is reachable with this token. */
  async check(): Promise<void> {
    const res = await fetch(`${API}/repos/${this.t.owner}/${this.t.repo}`, {
      headers: { Authorization: `Bearer ${this.t.token}`, Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    })
    if (res.status === 404) throw new SyncAuthError(`Can't see ${this.t.owner}/${this.t.repo}. Check the name and that the token covers it.`)
    if (!res.ok) throw new SyncAuthError(`GitHub said ${res.status}.`)
  }

  async list(): Promise<Map<string, string>> {
    const res = await this.call(`contents/${this.t.dir}?ref=${this.t.branch}`)
    const out = new Map<string, string>()
    if (res.status === 404) return out
    if (!res.ok) throw new Error(`List failed: ${res.status}`)
    const items = (await res.json()) as { name: string; sha: string; type: string }[]
    for (const it of items) {
      const m = /^(\d{4}-\d{2})\.json$/.exec(it.name)
      if (it.type === 'file' && m) out.set(m[1], it.sha)
    }
    return out
  }

  async read(bucket: string): Promise<{ events: AppEvent[]; version: string }> {
    const res = await this.call(`contents/${this.file(bucket)}?ref=${this.t.branch}`)
    if (!res.ok) throw new Error(`Read ${bucket} failed: ${res.status}`)
    const body = (await res.json()) as { content: string; sha: string }
    return { events: parseBucket(fromBase64(body.content)), version: body.sha }
  }

  async write(bucket: string, events: AppEvent[], version: string | undefined): Promise<string> {
    const res = await this.call(`contents/${this.file(bucket)}`, {
      method: 'PUT',
      body: JSON.stringify({
        message: `Log ${bucket}: ${events.length} entries`,
        content: toBase64(serializeBucket(bucket, events)),
        branch: this.t.branch,
        ...(version ? { sha: version } : {}),
      }),
    })
    if (res.status === 409 || res.status === 422) throw new SyncConflict(bucket)
    if (!res.ok) throw new Error(`Write ${bucket} failed: ${res.status}`)
    const body = (await res.json()) as { content: { sha: string } }
    return body.content.sha
  }
}
