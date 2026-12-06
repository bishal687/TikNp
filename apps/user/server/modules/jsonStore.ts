import fs from 'node:fs';
import path from 'node:path';

// Shared JSON snapshot persistence for the in-memory service modules.
// Each module registers { name, dump, restore }; a debounced flush writes
// server/data/<name>.json atomically after mutating requests.

export interface PersistedStore {
  name: string;
  dump: () => unknown;
  restore: (data: unknown) => boolean;
}

const DATA_DIR = path.resolve(
  process.env.MODULES_DATA_DIR || path.join(process.cwd(), 'server', 'data')
);
const stores = new Map<string, PersistedStore>();
let timer: NodeJS.Timeout | null = null;

export function registerStore(store: PersistedStore) {
  stores.set(store.name, store);
  const file = path.join(DATA_DIR, `${store.name}.json`);
  try {
    if (fs.existsSync(file)) {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      store.restore(data);
    }
  } catch {
    /* corrupt/missing snapshot — start fresh */
  }
}

export function persistStoreNow(name: string) {
  const store = stores.get(name);
  if (!store) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const file = path.join(DATA_DIR, `${store.name}.json`);
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store.dump()));
    fs.renameSync(tmp, file);
  } catch {
    /* best-effort */
  }
}

export function schedulePersistAll() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    for (const name of stores.keys()) persistStoreNow(name);
  }, 400);
}

export function flushPersistAll() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  for (const name of stores.keys()) persistStoreNow(name);
}

process.on('exit', flushPersistAll);
process.on('SIGINT', () => {
  flushPersistAll();
  process.exit(0);
});
process.on('SIGTERM', () => {
  flushPersistAll();
  process.exit(0);
});
