import { createContext, useContext, type ReactNode } from 'react'
import type { AppModule, RewardSource } from './module'

const Ctx = createContext<AppModule[]>([])

export function ModulesProvider({ modules, children }: { modules: AppModule[]; children: ReactNode }) {
  return <Ctx.Provider value={modules}>{children}</Ctx.Provider>
}

export const useModules = () => useContext(Ctx)

export function useRewardSources(): RewardSource[] {
  return useModules().flatMap((m) => (m.rewards ? [m.rewards] : []))
}
