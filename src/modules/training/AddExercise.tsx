import { useState } from 'react'
import { newId } from '../../core/ids'
import { record } from '../../core/log'
import { Button, NumberField, TextField } from '../../ui/kit'
import { useToast } from '../../ui/toast'
import type { CustomExercisePayload } from './events'

const PHASES: CustomExercisePayload['phase'][] = ['Compound', 'Isolation', 'Core', 'Activation']

export function AddExercise({ session }: { session: string }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [phase, setPhase] = useState<CustomExercisePayload['phase']>('Isolation')
  const [sets, setSets] = useState<number | ''>(3)
  const [lo, setLo] = useState<number | ''>(10)
  const [hi, setHi] = useState<number | ''>(12)

  if (!open) {
    return (
      <Button variant="ghost" icon="plus" className="w-full border-dashed" onClick={() => setOpen(true)}>
        Add an exercise to this day
      </Button>
    )
  }

  const valid = name.trim() && Number(sets) > 0 && Number(lo) > 0 && Number(hi) >= Number(lo)
  const save = async () => {
    if (!valid) return
    await record('training.exerciseAdded', {
      session,
      exercise: `custom-${newId().split('-')[0]}`,
      name: name.trim(),
      phase,
      target: target.trim() || 'Custom',
      sets: Number(sets),
      reps: [Number(lo), Number(hi)],
    })
    toast(`${name.trim()} added`)
    setName('')
    setTarget('')
    setOpen(false)
  }

  return (
    <div className="panel panel-hot animate-rise space-y-3 rounded-[22px] p-4">
      <h3 className="font-display text-lg font-bold metal-text">New exercise</h3>
      <TextField label="Exercise" value={name} onChange={setName} placeholder="Cable lateral raise" />
      <TextField label="Target muscle" value={target} onChange={setTarget} placeholder="Side delts" />
      <div>
        <span className="mb-1 block text-xs uppercase tracking-wider text-smoke">Type</span>
        <div className="grid grid-cols-4 gap-1.5">
          {PHASES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPhase(p)}
              className={`min-h-11 rounded-2xl text-xs font-bold ${p === phase ? 'btn-fire text-white' : 'border border-white/8 bg-black/30 text-smoke'}`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <NumberField label="Sets" value={sets} onChange={setSets} min={1} />
        <NumberField label="Reps from" value={lo} onChange={setLo} min={1} />
        <NumberField label="Reps to" value={hi} onChange={setHi} min={1} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button onClick={save} disabled={!valid}>
          Add
        </Button>
      </div>
    </div>
  )
}
