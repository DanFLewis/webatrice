import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCreateUserSql, hashServatricePassword } from './create-user-sql.mjs';

test('hashServatricePassword matches Servatrice / judge-seed.sql regression vector', () => {
  const expected =
    'e2eJudgeSalt0001eR9xr14F8Fi7+K8J4Zi85Xh0GzNs0GBmW4paPsLgmgXzzSoIT1U9MrqkLt1YBQwIW0m6HYw5niKjU5Rg8zmhoA==';
  assert.equal(hashServatricePassword('e2eJudgeSalt0001', 'password123'), expected);
});

test('buildCreateUserSql escapes strings and maps role bitmasks', () => {
  const sql = buildCreateUserSql({
    username: "o'reilly",
    password: 'password123',
    role: 'judge',
    email: 'judge@example.com',
    salt: 'e2eJudgeSalt0001',
  });
  assert.match(sql, /INSERT INTO cockatrice_users/);
  assert.match(sql, /\(4, 'o''reilly',/);
  assert.match(sql, /'judge@example\.com'/);
  assert.match(sql, /e2eJudgeSalt0001eR9xr14F8Fi7\+K8J4Zi85Xh0GzNs0GBmW4paPsLgmgXzzSoIT1U9MrqkLt1YBQwIW0m6HYw5niKjU5Rg8zmhoA==/);
});

test('buildCreateUserSql rejects empty usernames, short passwords, and invalid roles', () => {
  assert.throws(() => buildCreateUserSql({ username: '', password: 'password123' }), /username/i);
  assert.throws(() => buildCreateUserSql({ username: 'alice', password: '123' }), /password/i);
  assert.throws(() => buildCreateUserSql({ username: 'alice', password: 'password123', role: 'wizard' }), /Invalid role/i);
});
