#!/usr/bin/env node
/* Starts/stops a project-local MySQL 8 instance for development on DB_PORT.
   Data lives in mysql-data/ (git-ignored); it never touches the system MySQL service. */
require('dotenv').config({ quiet: true });
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const dataDir = process.env.LOCAL_MYSQL_DIR ? path.resolve(process.env.LOCAL_MYSQL_DIR) : path.join(ROOT, 'mysql-data');
const port = Number(process.env.DB_PORT || 3307);
const user = process.env.DB_USER || 'root';
const password = process.env.DB_PASSWORD || '';

function findBinary(name) {
  const explicit = name === 'mysqld' ? process.env.MYSQLD_PATH : process.env.MYSQLADMIN_PATH;
  const candidates = [];
  if (explicit) candidates.push(explicit);
  if (process.env.MYSQL_HOME) candidates.push(path.join(process.env.MYSQL_HOME, 'bin', name + '.exe'));
  candidates.push(
    `C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\${name}.exe`,
    `/usr/sbin/${name}`,
    `/usr/local/mysql/bin/${name}`
  );
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return name;
}

const mysqld = findBinary('mysqld');
const mysqladmin = findBinary('mysqladmin');
const mysql = findBinary('mysql');

function isListening() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port });
    const done = (value) => {
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(500);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function waitForPort(ms) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await isListening()) return true;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
}

function basedirArgs() {
  if (!mysqld.toLowerCase().endsWith('.exe')) return [];
  return [`--basedir=${path.resolve(path.dirname(mysqld), '..')}`];
}

function sqlQuote(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function setRootPassword() {
  if (!password) return;
  const result = spawnSync(
    mysql,
    [
      '-h',
      '127.0.0.1',
      '-P',
      String(port),
      '-u',
      'root',
      '-e',
      `ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY '${sqlQuote(password)}';`
    ],
    { stdio: 'inherit' }
  );
  if (result.status !== 0) throw new Error('Could not set the local MySQL root password.');
}

async function start() {
  if (await isListening()) {
    console.log(`Local MySQL is already running on 127.0.0.1:${port}.`);
    return;
  }
  const firstRun = !fs.existsSync(path.join(dataDir, 'mysql'));
  if (firstRun) {
    fs.mkdirSync(dataDir, { recursive: true });
    console.log(`Initializing local MySQL data directory at ${dataDir}...`);
    const init = spawnSync(mysqld, ['--initialize-insecure', `--datadir=${dataDir}`, ...basedirArgs()], {
      stdio: 'inherit'
    });
    if (init.status !== 0) throw new Error('mysqld --initialize-insecure failed.');
  }

  const child = spawn(
    mysqld,
    [
      `--datadir=${dataDir}`,
      `--port=${port}`,
      '--bind-address=127.0.0.1',
      '--mysqlx=0',
      `--log-error=${path.join(dataDir, 'error.log')}`
    ],
    { detached: true, stdio: 'ignore', windowsHide: true }
  );
  child.unref();

  if (!(await waitForPort(30000))) {
    throw new Error(`Local MySQL did not start. Check ${path.join(dataDir, 'error.log')}.`);
  }
  if (firstRun) setRootPassword();
  console.log(`Local MySQL is running on 127.0.0.1:${port} (database: ${process.env.DB_NAME}).`);
}

function stop() {
  if (!fs.existsSync(dataDir)) {
    console.log('No local MySQL data directory found.');
    return;
  }
  const result = spawnSync(mysqladmin, ['-h', '127.0.0.1', '-P', String(port), '-u', user, 'shutdown'], {
    env: { ...process.env, MYSQL_PWD: password },
    stdio: 'inherit'
  });
  if (result.status !== 0) throw new Error('Could not stop the local MySQL instance.');
  console.log('Local MySQL stopped.');
}

async function status() {
  const running = await isListening();
  console.log(running ? `Local MySQL is running on 127.0.0.1:${port}.` : 'Local MySQL is not running.');
  process.exitCode = running ? 0 : 1;
}

async function main() {
  const command = (process.argv[2] || 'start').toLowerCase();
  if (command === 'start') await start();
  else if (command === 'stop') stop();
  else if (command === 'status') await status();
  else {
    console.error('Usage: node scripts/dev-db.js <start|stop|status>');
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
