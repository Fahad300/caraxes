import { useState } from 'react'
import { addDays, dayKey, formatDay } from '../../core/dates'
import { record, remove, setSetting } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Icon } from '../../ui/icons'
import { Button, Card, CountUp, Empty, IconButton, NumberField, Page, Ring, TextField } from '../../ui/kit'
import { useToast } from '../../ui/toast'
import type { MealPayload } from './events'
import { favourites, proteinStreak, targets } from './targets'

export function DietPage() {
  const log = useLog()
  const toast = useToast()
  const today = dayKey()
  const [day, setDay] = useState(today)
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState<number | ''>('')
  const [protein, setProtein] = useState<number | ''>('')
  const [editTargets, setEditTargets] = useState(false)
  const t = targets(log)
  const [tk, setTk] = useState<number | ''>(t.kcal)
  const [tp, setTp] = useState<number | ''>(t.protein)

  const meals = log.of('diet.meal').filter((m) => m.day === day)
  const tot = meals.reduce((a, m) => ({ kcal: a.kcal + m.payload.kcal, protein: a.protein + m.payload.protein }), { kcal: 0, protein: 0 })
  const favs = favourites(log)

  const add = async (meal: MealPayload) => {
    const before = tot.protein
    await record('diet.meal', meal, { day })
    const hitNow = before < t.protein && before + meal.protein >= t.protein
    toast(hitNow ? 'Protein target hit! +55 XP' : '+5 XP', 'xp')
  }

  const submit = async () => {
    if (!name.trim() || kcal === '') return
    await add({ name: name.trim(), kcal: Number(kcal), protein: Number(protein) || 0 })
    setName('')
    setKcal('')
    setProtein('')
  }

  const saveFav = async () => {
    if (!name.trim() || kcal === '') return
    const meal = { name: name.trim(), kcal: Number(kcal), protein: Number(protein) || 0 }
    await setSetting('diet.favourites', [...favs.filter((f) => f.name !== meal.name), meal])
    toast('Saved to favourites')
  }

  return (
    <Page
      title="Eat"
      subtitle={
        <span className="flex items-center gap-1">
          <Icon name="flame" size={14} className="text-ember" /> {proteinStreak(log, today)} day protein flame
        </span>
      }
    >
      <div className="flex items-center justify-between">
        <IconButton icon="chevronLeft" label="Previous day" onClick={() => setDay(addDays(day, -1))} />
        <span className="font-display text-lg font-semibold tracking-wider">{day === today ? 'Today' : formatDay(day)}</span>
        {day < today ? <IconButton icon="chevronRight" label="Next day" onClick={() => setDay(addDays(day, 1))} /> : <span className="w-11" />}
      </div>

      <Card title="Fuel" icon="flame" right={<button className="min-h-11 px-1 text-xs font-semibold tracking-wider text-smoke uppercase" onClick={() => setEditTargets((v) => !v)}>Targets</button>}>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: 'Protein', value: tot.protein, max: t.protein, unit: 'g', tone: tot.protein >= t.protein ? ('moss' as const) : ('gold' as const) },
            { label: 'Calories', value: tot.kcal, max: t.kcal, unit: 'kcal', tone: 'ember' as const },
          ].map((r) => (
            <div key={r.label} className="flex flex-col items-center">
              <Ring value={r.value} max={r.max} size={132} stroke={10} tone={r.tone}>
                <div>
                  <div className="text-3xl leading-none font-extrabold">
                    <CountUp value={r.value} />
                  </div>
                  <div className="mt-1 text-[11px] text-smoke">
                    of {r.max} {r.unit}
                  </div>
                </div>
              </Ring>
              <div className="mt-2 text-[10px] font-bold tracking-[0.14em] text-smoke uppercase">
                {r.label}
                {r.label === 'Calories' && r.value <= r.max ? ` · ${r.max - r.value} left` : ''}
                {r.label === 'Protein' && r.value < r.max ? ` · ${r.max - r.value} g to go` : ''}
              </div>
            </div>
          ))}
        </div>
        {editTargets && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <NumberField label="kcal target" value={tk} onChange={setTk} step={50} />
            <NumberField label="Protein g" value={tp} onChange={setTp} step={5} />
            <Button
              variant="ghost"
              className="col-span-2"
              onClick={async () => {
                if (tk !== '' && tk !== t.kcal) await setSetting('diet.kcalTarget', tk)
                if (tp !== '' && tp !== t.protein) await setSetting('diet.proteinTarget', tp)
                setEditTargets(false)
              }}
            >
              Save targets
            </Button>
          </div>
        )}
      </Card>

      <Card title="Add a meal" icon="feast">
        {favs.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {favs.map((f) => (
              <button key={f.name} onClick={() => add(f)} className="flex min-h-11 items-center gap-1.5 rounded-full border border-amber/30 bg-amber/10 px-3.5 text-sm font-semibold text-amber active:scale-95">
                <Icon name="plus" size={14} /> {f.name} <span className="text-amber/60">{f.protein}g</span>
              </button>
            ))}
          </div>
        )}
        <div className="space-y-2">
          <TextField label="Meal" value={name} onChange={setName} placeholder="Chicken rice bowl" />
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="kcal" value={kcal} onChange={setKcal} step={50} />
            <NumberField label="Protein g" value={protein} onChange={setProtein} step={5} />
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Button onClick={submit} icon="check" disabled={!name.trim() || kcal === ''}>
              Log meal
            </Button>
            <Button variant="ghost" onClick={saveFav} disabled={!name.trim() || kcal === ''} aria-label="Save as favourite" className="px-4">
              <Icon name="star" size={18} />
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Logged" icon="list">
        {meals.length === 0 ? (
          <Empty>No meals logged {day === today ? 'yet today' : 'this day'}.</Empty>
        ) : (
          <ul className="divide-y divide-white/5">
            {meals.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <div>
                  <div className="font-semibold">{m.payload.name}</div>
                  <div className="text-xs text-smoke">
                    {new Date(m.ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {m.payload.kcal} kcal · <span className="text-amber">{m.payload.protein} g protein</span>
                  </div>
                </div>
                <IconButton icon="close" label={`Delete ${m.payload.name}`} onClick={() => remove(m.id)} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      {favs.length > 0 && (
        <Card title="Favourites" icon="star">
          <ul className="divide-y divide-white/5">
            {favs.map((f) => (
              <li key={f.name} className="flex items-center justify-between py-2 text-sm">
                <span>
                  {f.name} <span className="text-smoke">· {f.kcal} kcal · {f.protein} g</span>
                </span>
                <IconButton icon="close" label={`Remove ${f.name}`} onClick={() => setSetting('diet.favourites', favs.filter((x) => x.name !== f.name))} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  )
}
