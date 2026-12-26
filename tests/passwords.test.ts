/** The extra password check: a common word with numbers added, or the person's own name, is refused. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guessableReason } from '../server/passwords.ts';

const person = { name: 'Ramesh Shrestha', username: 'ramesh_k', email: 'rk.shop@example.com' };

test('common words are refused whatever numbers or symbols surround them', () => {
  for (const password of ['Password123!', 'Nepal2025', 'Qwerty123', 'Abcd1234', '2025Kathmandu', 'Welcome@1', 'Aaaaaaa1', 'Nomad2026']) {
    assert.match(guessableReason(password, person) ?? '', /too easy/, password);
  }
});

test('the person\'s own name, username or email is refused', () => {
  for (const password of ['Ramesh123', 'Shrestha99', 'Ramesh_k1', 'Rkshop2026', 'RameshShrestha1']) {
    assert.match(guessableReason(password, person) ?? '', /name, username or email/, password);
  }
});

test('passwords of their own pass', () => {
  for (const password of ['MoonRiver42', 'Himal-Chiya-7', 'QaApiTest2026x', 'Tea4TwoInPatan', 'Ramesh7Mango']) {
    assert.equal(guessableReason(password, person), null, password);
  }
});
