import { useEffect, useState } from 'react'
import { getLocal, setLocal } from '../../core/db'
import { dayKey, formatDay } from '../../core/dates'
import { record, remove } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Embers } from '../../ui/Embers'
import { Icon } from '../../ui/icons'
import { Button, Card, Empty, IconButton, NumberField, Page } from '../../ui/kit'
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
        <section className="panel panel-hot animate-rise relative overflow-hidden rounded-[26px] p-5 text-center">
          <Embers count={16} />
          <div className="relative mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-b from-crimson/40 to-blood/10 text-flame ring-1 ring-crimson/50">
            <Icon name={kind(running.kind).icon} size={30} />
          </div>
          <h2 className="relative mt-2 font-display text-xl font-bold metal-text">{kind(running.kind).name}</h2>
          <p className="relative text-xs text-smoke">Started {timeOf(running.startedAt)}</p>
          <div className="relative my-4 text-6xl font-extrabold tracking-tight">
            <Elapsed since={running.startedAt} />
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button variant="quiet" onClick={cancel}>
              Discard
            </Button>
            <Button className="text-lg" icon="stop" onClick={stop}>
              Stop and save
            </Button>
          </div>
        </section>
      ) : (
        <Card title="What are you playing?" icon="racket">
          <div className="grid grid-cols-4 gap-2">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setPicked(k.id)}
                className={`flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-[11px] font-bold transition ${
                  picked === k.id ? 'bg-gradient-to-b from-crimson/35 to-blood/10 text-bone ring-1 ring-ember' : 'bg-black/30 text-smoke'
                }`}
              >
                <Icon name={k.icon} size={24} className={picked === k.id ? 'text-flame' : ''} />
                {k.name}
              </button>
            ))}
          </div>
          {!kind(picked).cardio && <p className="mt-2 text-xs text-gold/80">Social game: fun, but it doesn't count as cardio.</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button icon="play" onClick={start}>
              Start
            </Button>
            <Button variant="ghost" icon="timer" onClick={() => setManual((v) => !v)}>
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
                  className="h-12 w-full rounded-2xl border border-white/8 bg-black/35 px-4 text-bone outline-none"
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

      <Card title="Recent" icon="list">
        {recent.length === 0 ? (
          <Empty>No activities yet. Padel, a swim or a walk all count.</Empty>
        ) : (
          <ul className="divide-y divide-white/5">
            {recent.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/35 text-flame ring-1 ring-white/8">
                  <Icon name={kind(s.payload.kind).icon} size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <b>{kind(s.payload.kind).name}</b>
                  <span className="block text-xs text-smoke">
                    {formatDay(s.day, { weekday: 'short', day: 'numeric', month: 'short' })} · {timeOf(s.payload.startedAt)}
                  </span>
                </span>
                <span className="font-extrabold tabular-nums">{s.payload.durationMin}<span className="text-xs font-normal text-smoke"> min</span></span>
                <IconButton icon="close" label="Delete activity" onClick={() => remove(s.id)} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  )
}
