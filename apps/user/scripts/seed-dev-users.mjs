// Idempotent dev seed — ensures demo users exist (register-or-login).
// Targets the Docker backend (http://localhost:3001/api/v1) by default.
// Safe for local dev only; never point at production.
// Usage: node scripts/seed-dev-users.mjs [baseUrl]
const BASE = process.argv[2] ?? 'http://localhost:3001/api/v1';
const USERS = [
  // Matches the credentials pre-filled on the login screen.
  { email: 'aarav@avyra.np', password: 'avyra123', fullName: 'Aarav Shrestha', username: 'aarav_ktm' },
  { email: 'alice@avyra.dev', password: 'DevPass123!', fullName: 'Alice Dev', username: 'alice_dev' },
  { email: 'bob@avyra.dev', password: 'DevPass123!', fullName: 'Bob Dev', username: 'bob_dev' },
  { email: 'carol@avyra.dev', password: 'DevPass123!', fullName: 'Carol Dev', username: 'carol_dev' },
];

async function api(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

// Backend wraps payloads in { success, data }; tolerate the legacy mock shape too.
const userId = (json) => json?.data?.user?.id ?? json?.user?.id;
const hasToken = (json) => Boolean(json?.data?.access_token ?? json?.token);

for (const u of USERS) {
  const login = await api('/auth/login', { method: 'POST', body: { identifier: u.email, password: u.password } });
  if (login.status === 200 || login.status === 201) {
    console.log(`exists  ${u.email} (id ${userId(login.json)})`);
    continue;
  }
  const reg = await api('/auth/register', { method: 'POST', body: u });
  if ((reg.status === 200 || reg.status === 201) && hasToken(reg.json)) {
    console.log(`created ${u.email} (id ${userId(reg.json)})`);
  } else {
    console.log(`FAILED ${u.email}: ${JSON.stringify(reg.json)}`);
  }
}
console.log('Seed complete.');
