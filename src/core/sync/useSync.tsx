import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getLocal, setLocal } from '../db'
import { onRecord } from '../log'
import { SyncAuthError } from './adapter'
import { dexieStore } from './dexieStore'
import { runSync } from './engine'
import { GitHubAdapter, type GitHubTarget } from './github'

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'pending' | 'offline' | 'error'

interface SyncState {
  status: SyncStatus
  lastSync?: string
  error?: string
  target?: Omit<GitHubTarget, 'token'>
  syncNow(): Promise<void>
  connect(target: GitHubTarget): Promise<void>
  disconnect(): Promise<void>
}

const Ctx = createContext<SyncState | null>(null)
const TARGET_KEY = 'sync.github'

export function SyncProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<GitHubTarget | undefined>()
  const [status, setStatus] = useState<SyncStatus>('off')
  const [lastSync, setLastSync] = useState<string>()
  const [error, setError] = useState<string>()
  const running = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    void (async () => {
      const t = await getLocal<GitHubTarget>(TARGET_KEY)
      setLastSync(await getLocal<string>('sync.last'))
      if (t) {
        setTarget(t)
        setStatus('idle')
      }
    })()
  }, [])

  const syncNow = useCallback(async () => {
    if (!target || running.current) return
    if (!navigator.onLine) {
      setStatus('offline')
      return
    }
    running.current = true
    setStatus('syncing')
    try {
      await runSync(dexieStore, new GitHubAdapter(target))
      const now = new Date().toISOString()
      await setLocal('sync.last', now)
      setLastSync(now)
      setError(undefined)
      setStatus('idle')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setStatus(e instanceof SyncAuthError ? 'error' : navigator.onLine ? 'error' : 'offline')
    } finally {
      running.current = false
    }
  }, [target])

  // Sync on open, when coming back online or to the foreground, and shortly after each change.
  useEffect(() => {
    if (!target) return
    void syncNow()
    const later = () => {
      setStatus((s) => (s === 'syncing' ? s : 'pending'))
      clearTimeout(timer.current)
      timer.current = setTimeout(() => void syncNow(), 4000)
    }
    const off = onRecord(later)
    const onVisible = () => document.visibilityState === 'visible' && void syncNow()
    window.addEventListener('online', syncNow)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      off()
      clearTimeout(timer.current)
      window.removeEventListener('online', syncNow)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [target, syncNow])

  const connect = useCallback(async (t: GitHubTarget) => {
    await new GitHubAdapter(t).check()
    await setLocal(TARGET_KEY, t)
    await setLocal('sync.versions', {})
    setTarget(t)
    setStatus('idle')
  }, [])

  const disconnect = useCallback(async () => {
    await setLocal(TARGET_KEY, undefined)
    setTarget(undefined)
    setStatus('off')
  }, [])

  const value = useMemo<SyncState>(
    () => ({
      status,
      lastSync,
      error,
      target: target && { owner: target.owner, repo: target.repo, branch: target.branch, dir: target.dir },
      syncNow,
      connect,
      disconnect,
    }),
    [status, lastSync, error, target, syncNow, connect, disconnect],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSync(): SyncState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSync must be used inside SyncProvider')
  return v
}
