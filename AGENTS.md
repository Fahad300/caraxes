Caraxes is a React + TypeScript PWA built with Vite and Tailwind v4, stored on-device with Dexie and synced to a private GitHub repo. Read README.md for the architecture.

## Rules

- All writes go through `record()`, `remove()` or `setSetting()` in `src/core/log.ts`. Never edit or delete stored events; derive state from the log.
- `src/core` must not import from `src/modules`. Features talk to the core only through the `AppModule` contract and `EventMap` augmentation.
- New features are new modules, registered in `src/modules/registry.ts`.
- Event payload shapes are a sync format: add optional fields rather than renaming or removing them.
- Reward rules live in each module's `rewards.ts` and must be pure functions of the log.
- Mobile first: iPhone 15 Pro Max (430×932). Keep tap targets at least 44px and inputs at 16px.

## Commands

```bash
npm test          # vitest
npm run build     # tsc -b && vite build
npm run lint      # oxlint
```

Run tests and the build before declaring a change done.
