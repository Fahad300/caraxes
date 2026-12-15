import { useEffect } from 'react'
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { requestPersistence } from './core/db'
import { ModulesProvider } from './core/modules'
import { SyncProvider } from './core/sync/useSync'
import { LogProvider, useLog } from './core/useLog'
import { MODULES } from './modules/registry'
import { SettingsPage } from './pages/SettingsPage'
import { TodayPage } from './pages/TodayPage'
import { LevelUp } from './modules/rewards/LevelUp'
import { Emblem } from './ui/Emblem'
import { Icon, type IconName } from './ui/icons'
import { ToastProvider } from './ui/toast'

function NavBar() {
  const items: { path: string; title: string; icon: IconName }[] = [
    { path: '/', title: 'Today', icon: 'keep' },
    ...MODULES.filter((m) => m.icon).map((m) => ({ path: m.path, title: m.title, icon: m.icon! })),
  ]
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-4 pb-safe">
      <ul className="glass pointer-events-auto mx-auto mb-1 flex max-w-xl rounded-full p-1">
        {items.map((it) => (
          <li key={it.path} className="flex-1">
            <NavLink
              to={it.path}
              end={it.path === '/'}
              className={({ isActive }) =>
                `relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold transition duration-200 ${
                  isActive ? 'bg-white/12 text-crimson' : 'text-bone/85'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon name={it.icon} size={22} strokeWidth={isActive ? 2.4 : 1.9} />
                  <span>{it.title}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Shell() {
  const { ready } = useLog()
  if (!ready)
    return (
      <div className="grid h-full place-items-center">
        <div className="animate-pop text-center">
          <Emblem size={140} />
          <p className="mt-4 text-[15px] font-medium text-smoke">Waking the dragon…</p>
        </div>
      </div>
    )
  return (
    <>
      <Routes>
        <Route path="/" element={<TodayPage />} />
        {MODULES.map((m) => (
          <Route key={m.id} path={m.path} element={<m.Page />} />
        ))}
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <NavBar />
      <LevelUp />
    </>
  )
}

export default function App() {
  useEffect(() => {
    void requestPersistence()
  }, [])
  return (
    <HashRouter>
      <ModulesProvider modules={MODULES}>
        <LogProvider>
          <SyncProvider>
            <ToastProvider>
              <Shell />
            </ToastProvider>
          </SyncProvider>
        </LogProvider>
      </ModulesProvider>
    </HashRouter>
  )
}
