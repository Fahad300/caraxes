import { useEffect, useRef, useState } from 'react'
import { db, requestPersistence } from '../core/db'
import type { AppEvent, StoredEvent } from '../core/events'
import { mergeEvents, parseBucket, serializeBucket } from '../core/sync/merge'
import { useSync } from '../core/sync/useSync'
import { useLog } from '../core/useLog'
import { Button, Card, Page, TextField } from '../ui/kit'
import { useToast } from '../ui/toast'

export function SettingsPage() {
  const sync = useSync()
  const log = useLog()
  const toast = useToast()
  const [owner, setOwner] = useState(sync.target?.owner ?? '')
  const [repo, setRepo] = useState(sync.target?.repo ?? 'caraxes-data')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [persisted, setPersisted] = useState<boolean>()
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted)
  }, [])

  const connect = async () => {
    setBusy(true)
    try {
      await sync.connect({ owner: owner.trim(), repo: repo.trim(), token: token.trim() })
      setToken('')
      toast('Sync connected')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not connect', 'error')
    } finally {
      setBusy(false)
    }
  }

  const exportJson = async () => {
    const all = await db.events.toArray()
    const blob = new Blob([serializeBucket('all', mergeEvents(all, []))], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `caraxes-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importJson = async (file: File) => {
    try {
      const events = parseBucket(await file.text())
      const existing = new Set(await db.events.toCollection().primaryKeys())
      const fresh = events.filter((e: AppEvent) => !existing.has(e.id))
      await db.events.bulkAdd(fresh.map((e) => ({ ...e, synced: 0 }) as StoredEvent))
      toast(`Imported ${fresh.length} entries`)
      if (fresh.length) void sync.syncNow()
    } catch {
      toast('That file is not a Caraxes backup', 'error')
    }
  }

  return (
    <Page title="Settings" subtitle={`${log.events.length.toLocaleString()} entries on this device`}>
      <Card title="Sync across devices" icon="sync">
        {sync.target ? (
          <div className="space-y-3">
            <p className="text-sm">
              Syncing with{' '}
              <b>
                {sync.target.owner}/{sync.target.repo}
              </b>
            </p>
            <p className="text-xs text-smoke">
              Status: {sync.status}
              {sync.lastSync && ` · last synced ${new Date(sync.lastSync).toLocaleString()}`}
            </p>
            {sync.error && <p className="rounded-2xl border border-crimson/30 bg-crimson/10 px-3 py-2 text-sm text-flame">{sync.error}</p>}
            <div className="grid grid-cols-2 gap-2">
              <Button icon="sync" onClick={() => sync.syncNow()}>Sync now</Button>
              <Button variant="danger" onClick={() => sync.disconnect()}>
                Disconnect
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-smoke">
              Your log is saved on this device. To share it between devices, connect a private GitHub repo. Do this once on each device with the same repo.
            </p>
            <ol className="list-decimal space-y-1 pl-5 text-xs text-smoke">
              <li>Create a private repo, for example caraxes-data.</li>
              <li>
                Create a fine-grained token (GitHub → Settings → Developer settings → Fine-grained tokens). Give it access to that repo only, with <b>Contents: Read and write</b>.
              </li>
              <li>Paste the details below.</li>
            </ol>
            <TextField label="GitHub username" value={owner} onChange={setOwner} placeholder="your-username" />
            <TextField label="Data repo" value={repo} onChange={setRepo} />
            <TextField label="Token" value={token} onChange={setToken} type="password" placeholder="github_pat_…" />
            <Button className="w-full" onClick={connect} disabled={busy || !owner || !repo || !token}>
              {busy ? 'Checking…' : 'Connect'}
            </Button>
            <p className="text-xs text-smoke">The token stays on this device and is only sent to GitHub.</p>
          </div>
        )}
      </Card>

      <Card title="Backup" icon="shield">
        <p className="mb-3 text-sm text-smoke">A full copy of your log as one file. Importing merges, it never overwrites.</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="ghost" icon="download" onClick={exportJson}>
            Export
          </Button>
          <Button variant="ghost" icon="upload" onClick={() => fileRef.current?.click()}>
            Import
          </Button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
      </Card>

      <Card title="Storage" icon="cloud">
        <p className="text-sm text-smoke">
          {persisted ? 'This device keeps Caraxes data permanently.' : 'The browser may clear data from sites you rarely open. Add Caraxes to your Home Screen and turn on sync to keep it safe.'}
        </p>
        {!persisted && (
          <Button variant="ghost" className="mt-3 w-full" onClick={async () => setPersisted(await requestPersistence())}>
            Ask to keep data
          </Button>
        )}
      </Card>

      <Card title="Install on iPhone" icon="phone">
        <p className="text-sm text-smoke">In Safari, tap Share, then Add to Home Screen. Caraxes opens full screen and works offline.</p>
      </Card>
    </Page>
  )
}
