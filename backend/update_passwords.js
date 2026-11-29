const bcrypt = require('bcryptjs');
const { Client } = require('pg');

async function main() {
  const hash = await bcrypt.hash('TestPass123!', 12);
  console.log('Generated hash:', hash);
  
  const client = new Client({
    host: 'postgres',
    port: 5432,
    user: 'tiknp',
    password: 'tiknp_password',
    database: 'tiknp'
  });
  
  await client.connect();
  
  await client.query('UPDATE users SET password = $1 WHERE username IN ($2, $3)', [hash, 'stage22creator1', 'stage22viewer1']);
  console.log('Passwords updated');
  
  const result = await client.query('SELECT username, password FROM users WHERE username IN ($1, $2)', ['stage22creator1', 'stage22viewer1']);
  console.log('Results:', result.rows);
  
  await client.end();
}

main().catch(console.error);