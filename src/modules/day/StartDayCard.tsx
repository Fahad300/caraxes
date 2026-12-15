import { useState } from 'react'
import { dayKey, weekday } from '../../core/dates'
import { record, remove } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Icon } from '../../ui/icons'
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
      <Card title="Day started" icon="sunrise" right={<span className="flex items-center gap-1 text-sm text-smoke"><Icon name="flame" size={14} className="text-ember" />{morningStreak(log, today)}</span>}>
        <p className="text-sm text-smoke">
          {done.payload.sleepHours !== undefined && <>Slept {done.payload.sleepHours} h · </>}
          Energy: {ENERGY[(done.payload.energy ?? 3) - 1].toLowerCase()} · {plan ? `${plan.name} day` : 'rest day'}
        </p>
        <button className="mt-1 min-h-11 text-xs text-smoke underline-offset-4 active:underline" onClick={() => remove(done.id)}>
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
    <Card title="Start my day" icon="sunrise" hot right={<span className="flex items-center gap-1 text-sm text-smoke"><Icon name="flame" size={14} className="text-ember" />{morningStreak(log, today)}</span>}>
      <p className="mb-3 text-sm text-smoke">{plan ? `Today is ${plan.name}: ${plan.focus.toLowerCase()}.` : 'Rest day. Recover, eat well, maybe a swim.'}</p>
      <div className="grid grid-cols-2 gap-2">
        {!weighedToday && <NumberField label="Weight kg" value={kg} onChange={setKg} step={0.1} />}
        <NumberField label="Sleep hours" value={sleep} onChange={setSleep} step={0.5} />
      </div>
      <div className="mt-3">
        <span className="mb-1.5 block px-1 text-[13px] text-smoke">Energy</span>
        <div className="grid grid-cols-5 gap-1.5">
          {ENERGY.map((e, i) => (
            <button
              key={e}
              type="button"
              aria-label={`Energy: ${e}`}
              aria-pressed={energy === i + 1}
              onClick={() => setEnergy(i + 1)}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-[14px] text-[11px] font-medium transition ${
                energy >= i + 1 ? 'bg-flame/15 text-flame' : 'bg-[#2c2c2e] text-smoke'
              } ${energy === i + 1 ? 'ring-2 ring-flame' : ''}`}
            >
              <Icon name="bolt" size={18} fill={energy >= i + 1 ? 'currentColor' : 'none'} />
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
