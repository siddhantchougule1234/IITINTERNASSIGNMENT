require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

async function main() {
  const email = String(process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.INITIAL_ADMIN_PASSWORD || '');
  if (!email || password.length < 12) throw new Error('Set INITIAL_ADMIN_EMAIL and a 12-character INITIAL_ADMIN_PASSWORD in .env.');
  const [existing] = await db.execute("SELECT user_id FROM users WHERE role='admin' LIMIT 1");
  if (existing[0]) {
    console.log('An admin account already exists; no account was created.');
    return;
  }
  const hash = await bcrypt.hash(password, 12);
  await db.execute('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, \'admin\')', ['Course Administrator', email, hash]);
  console.log(`Created initial admin account for ${email}.`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => db.end());
