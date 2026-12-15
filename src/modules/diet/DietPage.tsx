import { useState } from 'react'
import { addDays, dayKey, formatDay } from '../../core/dates'
import { record, remove, setSetting } from '../../core/log'
import { useLog } from '../../core/useLog'
import { Bar, Button, Card, Empty, NumberField, Page, TextField } from '../../ui/kit'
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
    <Page title="Eat" subtitle={`Protein flame 🔥 ${proteinStreak(log, today)}`}>
      <div className="flex items-center justify-between">
        <Button variant="quiet" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day">
          ←
        </Button>
        <span className="font-display text-lg">{day === today ? 'Today' : formatDay(day)}</span>
        <Button variant="quiet" onClick={() => setDay(addDays(day, 1))} disabled={day >= today} aria-label="Next day">
          →
        </Button>
      </div>

      <Card title="Totals" right={<button className="text-sm text-smoke" onClick={() => setEditTargets((v) => !v)}>Targets</button>}>
        <div className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span>Protein</span>
              <span className="text-smoke">
                <b className="text-bone">{tot.protein}</b> / {t.protein} g
              </span>
            </div>
            <Bar value={tot.protein} max={t.protein} tone={tot.protein >= t.protein ? 'moss' : 'gold'} />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span>Calories</span>
              <span className={tot.kcal > t.kcal ? 'text-blood' : 'text-smoke'}>
                <b className="text-bone">{tot.kcal}</b> / {t.kcal} kcal
              </span>
            </div>
            <Bar value={tot.kcal} max={t.kcal} tone="ember" />
          </div>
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

      <Card title="Add a meal">
        {favs.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {favs.map((f) => (
              <button key={f.name} onClick={() => add(f)} className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1.5 text-sm text-gold active:bg-gold/20">
                + {f.name} <span className="text-gold/60">{f.protein}g</span>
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
            <Button onClick={submit} disabled={!name.trim() || kcal === ''}>
              Log meal
            </Button>
            <Button variant="ghost" onClick={saveFav} disabled={!name.trim() || kcal === ''} aria-label="Save as favourite">
              ★
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Logged">
        {meals.length === 0 ? (
          <Empty>No meals logged {day === today ? 'yet today' : 'this day'}.</Empty>
        ) : (
          <ul className="divide-y divide-ash">
            {meals.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <div>
                  <div className="font-semibold">{m.payload.name}</div>
                  <div className="text-xs text-smoke">
                    {m.payload.kcal} kcal · {m.payload.protein} g protein
                  </div>
                </div>
                <button aria-label={`Delete ${m.payload.name}`} className="h-9 w-9 rounded-full text-smoke active:bg-blood/30" onClick={() => remove(m.id)}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {favs.length > 0 && (
        <Card title="Favourites">
          <ul className="divide-y divide-ash">
            {favs.map((f) => (
              <li key={f.name} className="flex items-center justify-between py-2 text-sm">
                <span>
                  {f.name} <span className="text-smoke">· {f.kcal} kcal · {f.protein} g</span>
                </span>
                <button className="text-smoke" aria-label={`Remove ${f.name}`} onClick={() => setSetting('diet.favourites', favs.filter((x) => x.name !== f.name))}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  )
}
