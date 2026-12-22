require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const mysql = require('mysql2/promise');
const escape = require('mysql2').escape;
const escapeId = require('mysql2').escapeId;

const root = path.resolve(__dirname, '..');
const stateDir = path.join(root, '.local-mysql');
const dataDir = path.join(stateDir, 'data');
const marker = path.join(stateDir, 'initialized');
const basedir = process.env.MYSQL_BASEDIR || 'C:\\Program Files\\MySQL\\MySQL Server 8.4';
const mysqld = path.join(basedir, 'bin', 'mysqld.exe');
const port = Number(process.env.DB_PORT || 3307);
const host = process.env.DB_HOST || '127.0.0.1';
const dbName = process.env.DB_NAME || 'sunbeam_course_management';
const appUser = process.env.DB_USER || 'course_app';
const appPassword = process.env.DB_PASSWORD;
const rootPassword = process.env.MYSQL_ROOT_PASSWORD;
const mysqlConfig = path.join(stateDir, 'my.ini');

function configValue(value) {
  return `"${String(value).replaceAll('\\', '/').replaceAll('"', '\\"')}"`;
}

function writeConfig() {
  const content = [
    '[mysqld]',
    `basedir=${configValue(basedir)}`,
    `datadir=${configValue(dataDir)}`,
    `port=${port}`,
    'bind-address=127.0.0.1',
    'mysqlx=0',
    'character-set-server=utf8mb4',
    'collation-server=utf8mb4_0900_ai_ci',
    `log-error=${configValue(path.join(stateDir, 'mysql.err'))}`,
    `pid-file=${configValue(path.join(stateDir, 'mysql.pid'))}`,
    '',
  ].join('\n');
  fs.writeFileSync(mysqlConfig, content, 'utf8');
}

function launchServer() {
  if (!fs.existsSync(mysqld)) throw new Error(`MySQL server binary not found at ${mysqld}. Set MYSQL_BASEDIR in .env if it is installed elsewhere.`);
  const child = spawn(mysqld, [`--defaults-file=${mysqlConfig}`], { detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => {});
  child.unref();
}

async function connectWithRetry(user, password, attempts = 30) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await mysql.createConnection({ host, port, user, password, connectTimeout: 1000, multipleStatements: true, allowPublicKeyRetrieval: true });
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error(`MySQL did not become ready on ${host}:${port}: ${lastError?.code || lastError?.message || 'connection timed out'}`);
}

async function start() {
  if (!fs.existsSync(marker)) throw new Error('Local MySQL is not initialized. Run npm run db:init first.');
  writeConfig();
  try {
    const connection = await mysql.createConnection({ host, port, user: appUser, password: appPassword, connectTimeout: 1000 });
    await connection.end();
    console.log(`Local MySQL is already running on ${host}:${port}.`);
    return;
  } catch {}
  launchServer();
  const connection = await connectWithRetry(appUser, appPassword);
  await connection.end();
  console.log(`Local MySQL is running on ${host}:${port}.`);
}

async function initialize() {
  if (!process.env.MYSQL_ROOT_PASSWORD || !appPassword) throw new Error('Set MYSQL_ROOT_PASSWORD and DB_PASSWORD in .env before initializing local MySQL.');
  if (fs.existsSync(marker)) return start();
  fs.mkdirSync(dataDir, { recursive: true });
  writeConfig();
  if (!fs.existsSync(path.join(dataDir, 'auto.cnf'))) {
    const initialized = spawnSync(mysqld, [`--defaults-file=${mysqlConfig}`, '--initialize-insecure'], { stdio: 'inherit', windowsHide: true });
    if (initialized.error) throw initialized.error;
    if (initialized.status !== 0) throw new Error(`MySQL initialization exited with code ${initialized.status}. Check .local-mysql/mysql.err.`);
  }

  let connection;
  try { connection = await mysql.createConnection({ host, port, user: 'root', password: '', connectTimeout: 1000, multipleStatements: true, allowPublicKeyRetrieval: true }); } catch {}
  if (!connection) {
    try { connection = await mysql.createConnection({ host, port, user: 'root', password: rootPassword, connectTimeout: 1000, multipleStatements: true, allowPublicKeyRetrieval: true }); } catch {}
  }
  if (!connection) {
    launchServer();
    connection = await connectWithRetry('root', '');
  }
  await connection.query(`CREATE DATABASE IF NOT EXISTS ${escapeId(dbName)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await connection.query(`CREATE USER IF NOT EXISTS ${escapeId(appUser)}@'%' IDENTIFIED BY ${escape(appPassword)}`);
  await connection.query(`ALTER USER ${escapeId(appUser)}@'%' IDENTIFIED BY ${escape(appPassword)}`);
  await connection.query(`GRANT ALL PRIVILEGES ON ${escapeId(dbName)}.* TO ${escapeId(appUser)}@'%'`);
  await connection.query(`ALTER USER 'root'@'localhost' IDENTIFIED BY ${escape(rootPassword)}`);
  await connection.end();

  connection = await connectWithRetry(appUser, appPassword);
  const schema = fs.readFileSync(path.join(root, 'database', 'schema.sql'), 'utf8');
  await connection.query(schema);
  await connection.end();
  fs.writeFileSync(marker, 'initialized\n', 'utf8');
  console.log(`Initialized project-local MySQL at ${host}:${port} and loaded the course schema.`);
}

const command = process.argv[2] || 'start';
(command === 'init' ? initialize() : command === 'start' ? start() : Promise.reject(new Error('Use init or start.')))
  .catch((error) => { console.error(error.message); process.exitCode = 1; });
