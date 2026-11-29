# Independent User and Admin Applications

## Architecture
- `apps/user`: TikNP user frontend (port 5173).
- `apps/admin`: TikNP admin frontend (port 5174).
- `packages/shared`: shared API transport and utilities.
- `backend`: unchanged NestJS backend (port 3001).

## Commands
- `npm run dev:user`
- `npm run dev:admin`
- `npm run dev`
- `npm run build:user`
- `npm run build:admin`
- `npm run build`
EOF