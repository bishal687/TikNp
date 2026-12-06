# Backend (NestJS)

## Stack
- NestJS + TypeScript
- TypeORM + PostgreSQL
- Redis (optional)

## Setup
```bash
npm install
npm run start:dev --workspace=backend
```

## Environment
- `DATABASE_URL`
- `JWT_SECRET`
- `REDIS_URL` (optional)
- `MEDIA_STORAGE_*`

## Structure
- `src/modules` - feature modules
- `src/common` - shared utilities
- `src/database/migrations` - DB migrations

## Build
```bash
npm run build --workspace=backend
```
