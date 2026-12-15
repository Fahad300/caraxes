import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Icon } from './icons'

interface Toast {
  id: number
  text: string
  tone: 'xp' | 'info' | 'error'
}

const Ctx = createContext<(text: string, tone?: Toast['tone']) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const push = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-2), { id, text, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 pt-safe" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-pop flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-semibold shadow-2xl ${
              t.tone === 'xp' ? 'btn-fire text-white' : t.tone === 'error' ? 'bg-blood text-white' : 'glass text-bone'
            }`}
          >
            {t.tone === 'xp' && <Icon name="flame" size={16} />}
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
