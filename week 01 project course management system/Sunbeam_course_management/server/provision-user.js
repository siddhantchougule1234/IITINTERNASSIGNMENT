require('dotenv').config();
const readline = require('node:readline/promises');
const { stdin: input, stdout: output } = require('node:process');
const bcrypt = require('bcryptjs');
const db = require('./db');

async function main() {
  const rl = readline.createInterface({ input, output });
  try {
    const name = (await rl.question('Name: ')).trim();
    const email = (await rl.question('Email: ')).trim().toLowerCase();
    const role = (await rl.question('Role [admin/staff] (admin): ')).trim() || 'admin';
    const password = await rl.question('Password: ');
    if (!name || !email || password.length < 8 || !['admin', 'staff'].includes(role)) {
      throw new Error('Enter a name, valid email, admin or staff role, and a password of at least 8 characters.');
    }
    const hash = await bcrypt.hash(password, 12);
    await db.execute('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [name, email, hash, role]);
    console.log(`Created ${role} account for ${email}.`);
  } finally {
    rl.close();
    await db.end();
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
