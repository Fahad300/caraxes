import { useState } from 'react'
import { dayKey, formatDay } from '../../core/dates'
import { record, remove, setSetting } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Button, Card, Empty, NumberField, Page, Stat } from '../../ui/kit'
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
        <Stat label="Now" value={latest ? `${latest.kg}` : '—'} hint="kg" />
        <Stat label="Start" value={start ?? '—'} hint="kg" />
        <Stat label="Change" value={lost === undefined ? '—' : lost > 0 ? `−${lost}` : `+${-lost}`} hint="kg" />
      </div>

      <Card title="Weigh in">
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <NumberField label="kg" value={kg} onChange={setKg} step={0.1} />
          <Button onClick={save} className="h-11">
            {loggedToday ? 'Update' : 'Save'}
          </Button>
        </div>
      </Card>

      {weights.length >= 2 && (
        <Card title="Trend">
          <WeightChart points={weights} />
        </Card>
      )}

      <Card title="History">
        {weights.length === 0 ? (
          <Empty>No weigh-ins yet.</Empty>
        ) : (
          <ul className="divide-y divide-ash">
            {[...weights].reverse().slice(0, 30).map((w) => (
              <li key={w.id} className="flex items-center justify-between py-2 text-sm">
                <span className="text-smoke">{formatDay(w.day)}</span>
                <span className="flex items-center gap-2">
                  <b>{w.kg} kg</b>
                  <button className="h-8 w-8 rounded-full text-smoke active:bg-blood/30" aria-label="Delete weigh-in" onClick={() => remove(w.id)}>
                    ×
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Starting weight">
        <p className="mb-2 text-sm text-smoke">Weight-loss achievements count from here. Leave as is to use your first weigh-in.</p>
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <NumberField label="kg" value={startInput} onChange={setStartInput} step={0.5} />
          <Button variant="ghost" className="h-11" onClick={() => startInput !== '' && setSetting('body.startWeight', startInput)}>
            Set
          </Button>
        </div>
      </Card>
    </Page>
  )
}
