import { useEffect } from 'react'
import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { requestPersistence } from './core/db'
import { ModulesProvider } from './core/modules'
import { SyncProvider } from './core/sync/useSync'
import { LogProvider, useLog } from './core/useLog'
import { MODULES } from './modules/registry'
import { SettingsPage } from './pages/SettingsPage'
import { TodayPage } from './pages/TodayPage'
import { ToastProvider } from './ui/toast'

function NavBar() {
  const items = [{ path: '/', title: 'Today', icon: '🏰' }, ...MODULES.filter((m) => m.icon).map((m) => ({ path: m.path, title: m.title, icon: m.icon! }))]
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-ash bg-abyss/90 backdrop-blur-xl pb-safe">
      <ul className="mx-auto flex max-w-xl">
        {items.map((it) => (
          <li key={it.path} className="flex-1">
            <NavLink
              to={it.path}
              end={it.path === '/'}
              className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition ${isActive ? 'text-ember' : 'text-smoke'}`}
            >
              <span className="text-xl leading-none" aria-hidden>
                {it.icon}
              </span>
              {it.title}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Shell() {
  const { ready } = useLog()
  if (!ready) return <div className="grid h-full place-items-center font-display text-xl text-smoke">Waking the dragon…</div>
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
