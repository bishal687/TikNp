# TikNP NestJS Backend Setup

## Overview

TikNP backend is a NestJS + TypeScript application serving a React/Vite frontend. It provides REST APIs for the TikNP social platform with PostgreSQL database and optional Redis caching.

## Prerequisites

- Node.js v22+ (v24 recommended)
- npm
- PostgreSQL 15+
- Redis (optional, for caching/queues)

## Project Structure

```
TikNP/
├── frontend/          (existing React/Vite app - do not modify)
├── backend/
│   ├── src/
│   │   ├── main.ts                 # Application entry point
│   │   ├── app.module.ts           # Root module
│   │   ├── config/                 # Configuration modules
│   │   ├── auth/                   # Authentication (JWT)
│   │   ├── users/                  # User entities & blocks
│   │   ├── follows/                # Follow relationships
│   │   ├── posts/                  & Post & media entities
│   │   ├── feed/                   # Following feed
│   │   └── database/migrations/    # Database migrations
│   ├── test/
│   │   └── unit/run-tests.js       # Unit tests
│   ├── package.json
│   ├── tsconfig.json
│   ├── nest-cli.json
│   └── .env.example
├── docs/
└── ...
```

## Installation

### 1. Navigate to the backend directory

```bash
cd TikNP/backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your local settings:

```dotenv
NODE_ENV=development
PORT=3001
API_PREFIX=api/v1

DATABASE_URL=postgresql://postgres:password@localhost:5432/tiknp

REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

JWT_ACCESS_SECRET=your-super-secret-jwt-access-key-change-in-production
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_SECRET=your-super-secret-jwt-refresh-key-change-in-production
JWT_REFRESH_EXPIRES_IN=7d

CORS_ORIGINS=http://localhost:5173

STORAGE_ENDPOINT=http://localhost:9000
STORAGE_BUCKET=tiknp
STORAGE_ACCESS_KEY=minioadmin
STORAGE_SECRET_KEY=minioadmin
STORAGE_REGION=us-east-1
```

**Never commit actual secrets.** The `.env` file is in `.gitignore`.

### 4. Set up PostgreSQL

Create the database:

```sql
CREATE DATABASE tiknp;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
```

The `pgcrypto` extension is required for `gen_random_uuid()` used in entity defaults.

### 5. Run migrations

```bash
npm run build
npx typeorm migration:run -d ./dist/app.module.js
```

Or use the NestJS CLI:

```bash
npx typeorm migration:run
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run build` | Compile TypeScript to JavaScript |
| `npm start` | Start the development server |
| `npm run start:dev` | Start with watch mode |
| `npm run start:prod` | Start production server (requires build) |
| `npm test` | Run unit tests |
| `npm run lint` | Run linter |

## Starting the Backend

### Development

```bash
npm run start:dev
```

The backend will be available at `http://localhost:3001/api/v1`.

### Production

```bash
npm run build
npm run start:prod
```

## Health Check

```bash
curl http://localhost:3001/api/v1/health
```

Returns application, database, and Redis status.

## API Endpoints (Following Page)

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/feed/following` | Get posts from followed users | Required |
| POST | `/api/v1/users/:userId/follow` | Follow a user | Required |
| DELETE | `/api/v1/users/:userId/follow` | Unfollow a user | Required |
| GET | `/api/v1/users/:userId/follow-status` | Check follow status | Required |

## Frontend Integration

The React/Vite frontend at `http://localhost:5173` can call the backend at `http://localhost:3001/api/v1`. CORS is configured for `http://localhost:5173` by default.

## Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| NODE_ENV | No | development | Application environment |
| PORT | No | 3001 | Server port |
| API_PREFIX | No | api/v1 | API route prefix |
| DATABASE_URL | Yes | - | PostgreSQL connection string |
| REDIS_HOST | No | localhost | Redis host |
| REDIS_PORT | No | 6379 | Redis port |
| JWT_ACCESS_SECRET | Yes | - | JWT signing secret |
| JWT_ACCESS_EXPIRES_IN | No | 15m | Access token expiration |
| CORS_ORIGINS | No | http://localhost:5173 | Allowed CORS origins |
