import { useState } from 'react'
import { record, remove, setSetting } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Icon } from '../../ui/icons'
import { Button, NumberField, Ring, TextField } from '../../ui/kit'
import { useToast } from '../../ui/toast'
import { nextTarget } from './overload'
import { customEventId, type ProgramExercise } from './program'
import { lastSessionBefore, personalRecords, type SetEvent } from './stats'

export function ExerciseCard({ ex, session, day, onLogged }: { ex: ProgramExercise; session: string; day: string; onLogged: () => void }) {
  const log = useLog()
  const toast = useToast()
  const swaps = log.setting<Record<string, string>>('training.swaps', {})
  const name = swaps[ex.id] || ex.name
  const allSets = log.of('training.set')
  const today = allSets.filter((s) => s.day === day && s.payload.exercise === ex.id)
  const last = lastSessionBefore(allSets, ex.id, day)
  const advice = nextTarget(ex, last)
  const lastToday = today.at(-1)

  const [weight, setWeight] = useState<number | ''>(lastToday?.payload.weight ?? advice.weight ?? last.at(-1)?.payload.weight ?? '')
  const [reps, setReps] = useState<number | ''>(lastToday?.payload.reps ?? advice.reps ?? ex.reps?.[0] ?? '')
  const [swapping, setSwapping] = useState(false)
  const [swapName, setSwapName] = useState(swaps[ex.id] ?? '')
  const done = today.length >= ex.sets

  if (!ex.sets) {
    return (
      <div className="flex gap-3 rounded-[20px] bg-[#1c1c1e]/60 px-4 py-3">
        <Icon name={ex.phase === 'Warm-up' ? 'flame' : 'wave'} size={18} className="mt-0.5 shrink-0 text-amber" />
        <div>
        <div className="text-[13px] font-semibold text-amber">{ex.phase}</div>
        <div className="text-sm text-bone/90">{ex.name}</div>
        {ex.notes && <div className="mt-0.5 text-xs text-smoke">{ex.notes}</div>}
        </div>
      </div>
    )
  }

  const logSet = async () => {
    if (reps === '' || Number(reps) <= 0) return
    const ev = await record('training.set', { session, exercise: ex.id, name, weight: Number(weight) || 0, reps: Number(reps) }, { day })
    const prs = personalRecords([...allSets, ev as SetEvent])
    const isPr = prs.some((p) => p.id === ev.id)
    toast(isPr ? `New record! +35 XP` : '+5 XP', 'xp')
    onLogged()
  }

  const saveSwap = async () => {
    const next = { ...swaps }
    if (swapName.trim()) next[ex.id] = swapName.trim()
    else delete next[ex.id]
    await setSetting('training.swaps', next)
    setSwapping(false)
  }

  return (
    <article className="panel animate-rise rounded-[26px] p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold">
            <span className={ex.phase === 'Compound' ? 'text-crimson' : ex.phase === 'Core' ? 'text-amber' : 'text-[#64d2ff]'}>{ex.phase}</span>
            <span className="text-smoke"> · {ex.target}</span>
          </div>
          <h3 className="mt-0.5 text-[17px] leading-snug font-semibold text-bone">{name}</h3>
          <div className="text-[15px] text-smoke">
            {ex.sets} × {ex.reps?.[0] === ex.reps?.[1] ? ex.reps?.[0] : `${ex.reps?.[0]}–${ex.reps?.[1]}`}
            {ex.perSide ? ' per side' : ''}
            {ex.rest ? ` · rest ${ex.rest}` : ''}
          </div>
        </div>
        <Ring value={today.length} max={ex.sets} size={46} stroke={4} tone={done ? 'moss' : 'ember'}>
          {done ? <Icon name="check" size={18} className="text-moss" /> : <span className="text-xs font-extrabold tabular-nums">{today.length}/{ex.sets}</span>}
        </Ring>
      </div>

      {ex.notes && <p className="mt-1 text-[13px] text-smoke">{ex.notes}</p>}
      {advice.text && (
        <p className="mt-2.5 flex items-start gap-2 rounded-[14px] bg-flame/12 px-3 py-2 text-[13px] text-flame">
          <Icon name="spark" size={14} className="mt-px shrink-0" />
          {advice.text}
        </p>
      )}

      {today.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {today.map((s, i) => (
            <li key={s.id} className="flex items-center gap-1.5 rounded-full bg-[#2c2c2e] py-0.5 pr-0.5 pl-1 text-[13px]">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[#30d158] text-[11px] font-bold text-black">{i + 1}</span>
              <span className="font-bold tabular-nums">
                {s.payload.weight}
                <span className="font-normal text-smoke"> kg × </span>
                {s.payload.reps}
              </span>
              <button type="button" aria-label="Delete set" className="grid h-7 w-7 place-items-center rounded-full text-smoke active:bg-crimson/30" onClick={() => remove(s.id)}>
                <Icon name="close" size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        <NumberField label="kg" value={weight} onChange={setWeight} step={2.5} />
        <NumberField label="Reps" value={reps} onChange={setReps} />
        <Button onClick={logSet} disabled={reps === ''} className="h-12 px-4" icon="check" aria-label="Log set">
          Log
        </Button>
      </div>

      <div className="mt-2 flex items-center justify-between">
        {last.length > 0 ? (
          <span className="text-xs text-smoke">
            Last time: {last.map((s) => `${s.payload.weight}×${s.payload.reps}`).join(', ')}
          </span>
        ) : (
          <span />
        )}
        {customEventId(ex) ? (
          <button type="button" className="flex min-h-11 items-center gap-1 px-1 text-xs text-smoke active:text-crimson" onClick={() => remove(customEventId(ex)!)}>
            <Icon name="trash" size={14} /> Remove
          </button>
        ) : (
          <button type="button" className="flex min-h-11 items-center gap-1 px-1 text-xs text-smoke active:text-bone" onClick={() => setSwapping((v) => !v)}>
            <Icon name="swap" size={14} /> Swap machine
          </button>
        )}
      </div>
      {swapping && (
        <div className="mt-2 space-y-2 rounded-[16px] bg-[#2c2c2e] p-3">
          <p className="text-xs text-smoke">Same muscle and set scheme, different machine. Leave empty to restore "{ex.name}".</p>
          <TextField label="Use instead" value={swapName} onChange={setSwapName} placeholder={ex.name} />
          <Button variant="ghost" onClick={saveSwap} className="w-full">
            Save swap
          </Button>
        </div>
      )}
    </article>
  )
}
