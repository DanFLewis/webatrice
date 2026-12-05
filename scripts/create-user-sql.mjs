#!/usr/bin/env node
/**
 * Generate a Servatrice SQL INSERT statement to provision a user account on a
 * private / invite-only server (`[authentication] regonly=true`, `[registration] enabled=false`).
 *
 * Uses Servatrice's exact password hash format:
 *   `salt (16 alphanumeric chars) + base64(SHA-512^1000(salt + password))`
 *
 * Usage:
 *   node scripts/create-user-sql.mjs --username alice --password "correct horse battery staple" [--role player|judge|mod|admin] [--email alice@example.com] [--realname "Alice"]
 */
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const HASH_ROUNDS = 1000;
const SALT_LENGTH = 16;
const SALT_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export const ROLE_BITMASK = {
  player: 0,
  admin: 1,
  mod: 2,
  judge: 4,
};

export function generateSalt(randomBytes = crypto.randomBytes) {
  const bytes = randomBytes(SALT_LENGTH);
  let salt = '';
  for (let i = 0; i < SALT_LENGTH; i++) {
    salt += SALT_ALPHABET.charAt(bytes[i] % SALT_ALPHABET.length);
  }
  return salt;
}

export function hashServatricePassword(salt, password) {
  let buf = Buffer.from(salt + password, 'utf8');
  for (let i = 0; i < HASH_ROUNDS; i++) {
    buf = crypto.createHash('sha512').update(buf).digest();
  }
  return salt + buf.toString('base64');
}

function sqlString(value) {
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

export function buildCreateUserSql({
  username,
  password,
  role = 'player',
  email = '',
  realname = '',
  country = '',
  tablePrefix = 'cockatrice',
  salt = generateSalt(),
}) {
  if (!username || !username.trim()) {
    throw new Error('username is required');
  }
  if (!password || password.length < 6) {
    throw new Error('password must be at least 6 characters');
  }
  if (!(role in ROLE_BITMASK)) {
    throw new Error(`Invalid role "${role}". Expected one of: ${Object.keys(ROLE_BITMASK).join(', ')}`);
  }
  if (!/^[A-Za-z0-9_]+$/.test(tablePrefix)) {
    throw new Error(`Invalid table prefix "${tablePrefix}"`);
  }

  const adminBits = ROLE_BITMASK[role];
  const passwordHash = hashServatricePassword(salt, password);
  const table = `${tablePrefix}_users`;

  return [
    `INSERT INTO ${table}`,
    '  (admin, name, realname, password_sha512, email, country, avatar_bmp,',
    '   registrationDate, active, clientid, adminnotes, privlevel, privlevelStartDate, privlevelEndDate)',
    'VALUES',
    `  (${adminBits}, ${sqlString(username.trim())}, ${sqlString(realname)}, ${sqlString(passwordHash)},`,
    `   ${sqlString(email)}, ${sqlString(country.toLowerCase())}, '', NOW(), 1, '', '', 'NONE', NOW(), NOW());`,
  ].join('\n');
}

function parseCliArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      continue;
    }
    const key = arg.slice(2);
    const val = argv[i + 1];
    if (val === undefined || val.startsWith('--')) {
      out[key] = true;
    } else {
      out[key] = val;
      i += 1;
    }
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help || !args.username || !args.password) {
    console.error(
      'Usage: node scripts/create-user-sql.mjs --username <name> --password <password> '
      + '[--role player|judge|mod|admin] [--email <email>] [--realname <name>] [--prefix cockatrice]',
    );
    process.exit(args.help ? 0 : 1);
  }
  try {
    const sql = buildCreateUserSql({
      username: String(args.username),
      password: String(args.password),
      role: args.role ? String(args.role) : 'player',
      email: args.email ? String(args.email) : '',
      realname: args.realname ? String(args.realname) : '',
      country: args.country ? String(args.country) : '',
      tablePrefix: args.prefix ? String(args.prefix) : 'cockatrice',
    });
    console.log(sql);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
