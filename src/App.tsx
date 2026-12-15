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
    <nav className="fixed inset-x-0 bottom-0 z-30 px-3 pb-safe">
      <ul className="panel mx-auto mb-1 flex max-w-xl rounded-[26px] px-1 py-1">
        {items.map((it) => (
          <li key={it.path} className="flex-1">
            <NavLink
              to={it.path}
              end={it.path === '/'}
              className={({ isActive }) =>
                `relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-[20px] py-1.5 text-[10px] font-bold tracking-wide transition ${
                  isActive ? 'text-bone' : 'text-smoke'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-0 rounded-[20px] bg-gradient-to-b from-crimson/35 to-blood/10 shadow-[inset_0_1px_0_rgb(255_140_120/0.25)]" />}
                  <Icon name={it.icon} size={22} className={`relative ${isActive ? 'text-flame drop-shadow-[0_0_6px_rgb(255_90_54/0.8)]' : ''}`} />
                  <span className="relative">{it.title}</span>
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
          <p className="mt-4 font-display text-sm tracking-[0.3em] text-smoke uppercase">Waking the dragon</p>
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
