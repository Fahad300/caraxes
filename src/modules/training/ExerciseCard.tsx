import { useState } from 'react'
import { record, remove, setSetting } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Button, NumberField, TextField } from '../../ui/kit'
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
      <div className="rounded-xl border border-dashed border-ash px-3 py-2.5">
        <div className="text-[11px] uppercase tracking-wider text-smoke">{ex.phase}</div>
        <div className="text-sm text-bone/90">{ex.name}</div>
        {ex.notes && <div className="mt-0.5 text-xs text-smoke">{ex.notes}</div>}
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
    <article className={`rounded-2xl border p-3.5 transition ${done ? 'border-moss/40 bg-moss/5' : 'border-ash bg-cinder/60'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-smoke">
            {ex.phase} · {ex.target}
          </div>
          <h3 className="font-semibold text-bone">{name}</h3>
          <div className="text-sm text-smoke">
            {ex.sets} × {ex.reps?.[0] === ex.reps?.[1] ? ex.reps?.[0] : `${ex.reps?.[0]}–${ex.reps?.[1]}`}
            {ex.perSide ? ' per side' : ''}
            {ex.rest ? ` · rest ${ex.rest}` : ''}
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${done ? 'bg-moss/20 text-moss' : 'bg-ash text-smoke'}`}>
          {today.length}/{ex.sets}
        </span>
      </div>

      {ex.notes && <p className="mt-1 text-xs text-gold/80">{ex.notes}</p>}
      {advice.text && <p className="mt-2 rounded-lg bg-ember/10 px-2.5 py-1.5 text-xs text-flame">{advice.text}</p>}

      {today.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {today.map((s, i) => (
            <li key={s.id} className="flex items-center gap-1 rounded-full bg-ash/70 py-0.5 pl-2.5 pr-1 text-xs">
              <span className="text-smoke">{i + 1}.</span>
              <span className="font-semibold">
                {s.payload.weight} kg × {s.payload.reps}
              </span>
              <button type="button" aria-label="Delete set" className="h-6 w-6 rounded-full text-smoke active:bg-blood/30" onClick={() => remove(s.id)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        <NumberField label="kg" value={weight} onChange={setWeight} step={2.5} />
        <NumberField label="Reps" value={reps} onChange={setReps} />
        <Button onClick={logSet} disabled={reps === ''} className="h-11">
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
          <button type="button" className="min-h-11 px-1 text-xs text-smoke active:text-blood" onClick={() => remove(customEventId(ex)!)}>
            Remove exercise
          </button>
        ) : (
          <button type="button" className="min-h-11 px-1 text-xs text-smoke active:text-bone" onClick={() => setSwapping((v) => !v)}>
            Swap machine
          </button>
        )}
      </div>
      {swapping && (
        <div className="mt-2 space-y-2 rounded-xl bg-abyss/60 p-3">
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
