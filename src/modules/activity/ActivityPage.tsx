import { useEffect, useState } from 'react'
import { getLocal, setLocal } from '../../core/db'
import { dayKey, formatDay } from '../../core/dates'
import { record, remove } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Button, Card, Empty, NumberField, Page } from '../../ui/kit'
import { useToast } from '../../ui/toast'
import { Elapsed } from '../training/SessionClock'
import { activityXp, kind, KINDS } from './kinds'

interface Running {
  kind: string
  startedAt: string
}
const RUNNING_KEY = 'activity.running'

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

export function ActivityPage() {
  const log = useLog()
  const toast = useToast()
  const [picked, setPicked] = useState('padel')
  // A running timer belongs to this device only, so it lives in local storage, not the log.
  const [running, setRunning] = useState<Running | null>(null)
  const [manual, setManual] = useState(false)
  const [startTime, setStartTime] = useState(() => new Date(Date.now() - 3600000).toTimeString().slice(0, 5))
  const [minutes, setMinutes] = useState<number | ''>(60)

  useEffect(() => {
    void getLocal<Running | null>(RUNNING_KEY).then((r) => r && setRunning(r))
  }, [])

  const save = async (k: string, startedAt: string, durationMin: number) => {
    await record('activity.session', { kind: k, startedAt, durationMin }, { at: new Date(startedAt) })
    toast(`${kind(k).name} saved! +${activityXp(k, durationMin)} XP`, 'xp')
  }

  const start = async () => {
    const r = { kind: picked, startedAt: new Date().toISOString() }
    await setLocal(RUNNING_KEY, r)
    setRunning(r)
  }

  const stop = async () => {
    if (!running) return
    const mins = Math.max(1, Math.round((Date.now() - Date.parse(running.startedAt)) / 60000))
    await save(running.kind, running.startedAt, mins)
    await setLocal(RUNNING_KEY, null)
    setRunning(null)
  }

  const cancel = async () => {
    await setLocal(RUNNING_KEY, null)
    setRunning(null)
  }

  const saveManual = async () => {
    if (minutes === '' || minutes <= 0) return
    const [h, m] = startTime.split(':').map(Number)
    const d = new Date()
    d.setHours(h, m, 0, 0)
    await save(picked, d.toISOString(), Number(minutes))
    setManual(false)
  }

  const sessions = log.of('activity.session')
  const recent = [...sessions].reverse().slice(0, 15)
  const week = sessions.filter((s) => s.day > dayKey(new Date(Date.now() - 7 * 86400000)))
  const cardioMin = week.filter((s) => kind(s.payload.kind).cardio).reduce((n, s) => n + s.payload.durationMin, 0)

  return (
    <Page title="Play" subtitle={`${cardioMin} min of cardio sport in the last 7 days`}>
      {running ? (
        <Card title={`${kind(running.kind).icon} ${kind(running.kind).name}`} className="border-ember/50">
          <p className="text-sm text-smoke">Started {timeOf(running.startedAt)}</p>
          <div className="my-3 text-center font-display text-5xl font-semibold">
            <Elapsed since={running.startedAt} />
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="quiet" onClick={cancel}>
              Discard
            </Button>
            <Button className="py-3 text-lg" onClick={stop}>
              Stop and save
            </Button>
          </div>
        </Card>
      ) : (
        <Card title="What are you playing?">
          <div className="grid grid-cols-4 gap-2">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setPicked(k.id)}
                className={`flex min-h-16 flex-col items-center justify-center rounded-xl text-xs font-semibold ${
                  picked === k.id ? 'bg-ember/20 text-bone ring-2 ring-ember' : 'bg-cinder text-smoke'
                }`}
              >
                <span className="text-2xl" aria-hidden>
                  {k.icon}
                </span>
                {k.name}
              </button>
            ))}
          </div>
          {!kind(picked).cardio && <p className="mt-2 text-xs text-gold/80">Social game: fun, but it doesn't count as cardio.</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button className="py-3" onClick={start}>
              Start timer
            </Button>
            <Button variant="ghost" onClick={() => setManual((v) => !v)}>
              Log past
            </Button>
          </div>
          {manual && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-xs uppercase tracking-wider text-smoke">Started at</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="h-11 w-full rounded-xl border border-ash bg-cinder px-3 text-bone outline-none"
                />
              </label>
              <NumberField label="Minutes" value={minutes} onChange={setMinutes} step={5} />
              <Button className="col-span-2" onClick={saveManual}>
                Save {kind(picked).name}
              </Button>
            </div>
          )}
        </Card>
      )}

      <Card title="Recent">
        {recent.length === 0 ? (
          <Empty>No activities yet. Padel, a swim or a walk all count.</Empty>
        ) : (
          <ul className="divide-y divide-ash">
            {recent.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                <span>
                  {kind(s.payload.kind).icon} <b>{kind(s.payload.kind).name}</b>
                  <span className="text-smoke">
                    {' '}
                    · {formatDay(s.day, { weekday: 'short', day: 'numeric' })} {timeOf(s.payload.startedAt)} · {s.payload.durationMin} min
                  </span>
                </span>
                <button aria-label="Delete activity" className="h-11 w-11 rounded-full text-smoke active:bg-blood/30" onClick={() => remove(s.id)}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  )
}
