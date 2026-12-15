import { useState } from 'react'
import { dayKey, formatDay } from '../../core/dates'
import { record, remove, setSetting } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Button, Card, CountUp, Empty, IconButton, NumberField, Page, Stat } from '../../ui/kit'
import { MuscleMap } from '../training/MuscleMap'
import { useToast } from '../../ui/toast'
import { dailyWeights, startWeight } from './stats'
import { WeightChart } from './WeightChart'

export function BodyPage() {
  const log = useLog()
  const toast = useToast()
  const weights = dailyWeights(log)
  const latest = weights.at(-1)
  const start = startWeight(log)
  const [kg, setKg] = useState<number | ''>(latest?.kg ?? '')
  const [startInput, setStartInput] = useState<number | ''>(start ?? '')
  const today = dayKey()
  const loggedToday = latest?.day === today

  const save = async () => {
    if (kg === '' || kg <= 0) return
    await record('body.weight', { kg: Number(kg) })
    toast(loggedToday ? 'Weigh-in updated' : '+10 XP', 'xp')
  }

  const lost = start !== undefined && latest ? +(start - latest.kg).toFixed(1) : undefined

  return (
    <Page title="Body" subtitle="Weigh in the same way each time, ideally mornings.">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Now" icon="scale" value={latest ? <CountUp value={latest.kg} decimals={1} /> : '—'} hint="kg" />
        <Stat label="Start" icon="egg" value={start ?? '—'} hint="kg" />
        <Stat label="Change" icon="flame" value={<span className={lost && lost > 0 ? 'text-moss' : ''}>{lost === undefined ? '—' : lost > 0 ? `−${lost}` : `+${-lost}`}</span>} hint="kg" />
      </div>

      <Card title="Muscles this week" icon="figure">
        <MuscleMap />
      </Card>

      <Card title="Weigh in" icon="scale">
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <NumberField label="kg" value={kg} onChange={setKg} step={0.1} />
          <Button onClick={save} icon="check" className="h-12">
            {loggedToday ? 'Update' : 'Save'}
          </Button>
        </div>
      </Card>

      {weights.length >= 2 && (
        <Card title="Trend" icon="sync">
          <WeightChart points={weights} />
        </Card>
      )}

      <Card title="History" icon="list">
        {weights.length === 0 ? (
          <Empty>No weigh-ins yet.</Empty>
        ) : (
          <ul className="divide-y divide-white/5">
            {[...weights].reverse().slice(0, 30).map((w) => (
              <li key={w.id} className="flex items-center justify-between py-2 text-sm">
                <span className="text-smoke">{formatDay(w.day)}</span>
                <span className="flex items-center gap-2">
                  <b>{w.kg} kg</b>
                  <IconButton icon="close" label="Delete weigh-in" onClick={() => remove(w.id)} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Starting weight" icon="egg">
        <p className="mb-2 text-sm text-smoke">Weight-loss achievements count from here. Leave as is to use your first weigh-in.</p>
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <NumberField label="kg" value={startInput} onChange={setStartInput} step={0.5} />
          <Button variant="ghost" className="h-12" onClick={() => startInput !== '' && setSetting('body.startWeight', startInput)}>
            Set
          </Button>
        </div>
      </Card>
    </Page>
  )
}
