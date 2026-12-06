# Frontend (User App)

## Stack
- React + Vite + TypeScript
- Tailwind/CSS

## Setup
```bash
npm install
npm run dev --workspace=apps/user
```

## Environment
- `VITE_API_URL` (backend API base)
- `VITE_WS_URL` (websocket base)

## Structure
- `src/screens` - screen-level pages
- `src/components` - reusable UI
- `src/services` - API clients
- `src/context` - global state
- `src/i18n` - localization

## Build
```bash
npm run build --workspace=apps/user
```
