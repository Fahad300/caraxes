import { useState } from 'react'
import { dayKey, weekday } from '../../core/dates'
import { record, remove } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Button, Card, NumberField } from '../../ui/kit'
import { useToast } from '../../ui/toast'
import { dailyWeights } from '../body/stats'
import { programDay } from '../training/program'
import { checkinOn, ENERGY, morningStreak } from './stats'

export function StartDayCard() {
  const log = useLog()
  const toast = useToast()
  const today = dayKey()
  const done = checkinOn(log, today)
  const weights = dailyWeights(log)
  const weighedToday = weights.at(-1)?.day === today
  const [kg, setKg] = useState<number | ''>(weights.at(-1)?.kg ?? '')
  const [sleep, setSleep] = useState<number | ''>(7)
  const [energy, setEnergy] = useState<number>(3)
  const plan = programDay(weekday(today))

  if (done) {
    return (
      <Card title="Day started" right={<span className="text-sm text-smoke">🔥 {morningStreak(log, today)} {morningStreak(log, today) === 1 ? "morning" : "mornings"}</span>}>
        <p className="text-sm text-smoke">
          {done.payload.sleepHours !== undefined && <>Slept {done.payload.sleepHours} h · </>}
          Energy {ENERGY[(done.payload.energy ?? 3) - 1]} · {plan ? `${plan.name} day` : 'rest day'}
        </p>
        <button className="mt-1 min-h-11 text-xs text-smoke" onClick={() => remove(done.id)}>
          Redo check-in
        </button>
      </Card>
    )
  }

  const start = async () => {
    if (!weighedToday && kg !== '' && kg > 0) await record('body.weight', { kg: Number(kg) })
    await record('day.checkin', { sleepHours: sleep === '' ? undefined : Number(sleep), energy })
    toast('Day started! +20 XP', 'xp')
  }

  return (
    <Card title="Start my day" className="border-ember/50" right={<span className="text-sm text-smoke">🔥 {morningStreak(log, today)}</span>}>
      <p className="mb-3 text-sm text-smoke">{plan ? `Today is ${plan.name}: ${plan.focus.toLowerCase()}.` : 'Rest day. Recover, eat well, maybe a swim.'}</p>
      <div className="grid grid-cols-2 gap-2">
        {!weighedToday && <NumberField label="Weight kg" value={kg} onChange={setKg} step={0.1} />}
        <NumberField label="Sleep hours" value={sleep} onChange={setSleep} step={0.5} />
      </div>
      <div className="mt-3">
        <span className="mb-1 block text-xs uppercase tracking-wider text-smoke">Energy</span>
        <div className="grid grid-cols-5 gap-1.5">
          {ENERGY.map((e, i) => (
            <button
              key={e}
              type="button"
              aria-label={`Energy ${i + 1} of 5`}
              onClick={() => setEnergy(i + 1)}
              className={`min-h-11 rounded-xl text-2xl ${energy === i + 1 ? 'bg-ember/25 ring-2 ring-ember' : 'bg-cinder'}`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>
      <Button className="mt-3 w-full py-3 text-lg" onClick={start}>
        Start my day
      </Button>
    </Card>
  )
}
