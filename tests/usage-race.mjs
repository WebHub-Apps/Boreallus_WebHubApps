// Optional: node tests/usage-race.mjs from the repo root as a non-root user.
// Requires initdb, pg_ctl and psql on PATH. No existing server or credentials.
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import { createServer } from 'node:net';
import { setTimeout as wait } from 'node:timers/promises';
import { promisify } from 'node:util';

// Use a private Unix socket. Sandboxes that forbid Unix sockets get a
// loopback-only listener with a fresh password. Never inherit PG settings.
const socketAllowed = await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.on('error', error => error.code === 'EPERM' ? resolve(false) : reject(error));
  probe.listen('/tmp/boreallis-probe-' + randomBytes(12).toString('hex'), () => probe.close(() => resolve(true)));
});
const directory = mkdtempSync('/tmp/boreallis-');
const data = directory + '/data';
const host = socketAllowed ? directory : '127.0.0.1';
const listen = socketAllowed ? '' : host;
const env = { PATH: process.env.PATH, LC_ALL: 'C', PGPORT: String(randomInt(49152, 65535)), PGPASSWORD: randomBytes(32).toString('hex') };
const args = ['-X', '-v', 'ON_ERROR_STOP=1', '-qAt', '-h', host, '-U', 'postgres', '-d', 'postgres'];
const run = promisify(execFile);
const psql = async (...params) => (await run('psql', [...args, ...params], { env, timeout: 30000 })).stdout.trim();
const sql = statement => psql('-c', statement);
const rpc = call => sql('set role service_role; select public.' + call);
const control = (...params) => execFileSync('pg_ctl', ['-D', data, '-w', ...params], { env });

const sessions = 24;
let waves = 0;
const calls = make => Array.from({ length: sessions }, (_, i) => make(i));
const count = (values, target) => values.filter(v => v === target).length;
const reserve = org => `reserve_reply('${org}')`;
const finish = (token, answered = true) => `finish_reply('${token}', ${answered})`;
const cap = (org, limit) => `update_usage('${org}', new_cap => ${limit})`;
const enroll = (org, join = true) => `update_usage('${org}', new_beta => ${join})`;
const month = "to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM')";
const previous = "to_char((clock_timestamp() at time zone 'UTC') - interval '1 month', 'YYYY-MM')";
const meter = (org, period = month) => sql(`
  select reply_count, reply_cap, (select count(*) from private.reply_holds h
    where h.organization_id = u.organization_id and h.period_month = u.period_month)
  from public.usage u where organization_id = '${org}' and period_month = ${period}`);

// Hold an exclusive advisory lock until all workers are visibly queued on it.
// Releasing it lets all 24 shared locks (and therefore the RPCs) run together.
async function waitForLocks(granted, expected) {
  for (let i = 0; i < 150; i++) {
    const found = await sql(`select count(*) from pg_locks
      where locktype = 'advisory' and objid = 835319 and granted = ${granted}`);
    if (Number(found) === expected) return;
    await wait(25);
  }
  throw new Error('Postgres sessions did not reach the starting line');
}

async function race(statements, expectedConflict) {
  assert.equal(statements.length, sessions);
  const gate = spawn('psql', args, { env, stdio: ['pipe', 'ignore', 'inherit'] });
  let workers;
  try {
    gate.stdin.write('select pg_advisory_lock(835319);\n');
    await waitForLocks(true, 1);
    workers = statements.map(call => sql(`select pg_advisory_xact_lock_shared(835319);
      set role service_role; select public.${call}`).catch(error =>
      expectedConflict && error.stderr?.includes(expectedConflict) ? 'conflict' : error));
    await waitForLocks(false, sessions);
  } finally {
    gate.stdin.end();
  }
  const results = await Promise.all(workers);
  for (const result of results) if (result instanceof Error) throw result;
  waves++;
  return results;
}

function reservations(results) {
  return results.filter(v => v.startsWith('{')).map(v => JSON.parse(v))
    .filter(r => r.status === 'reserved').map(r => r.reservation_id);
}

async function compete(org, available) {
  const results = await race(calls(() => reserve(org)));
  const tokens = reservations(results);
  assert.equal(tokens.length, available);
  assert.equal(new Set(tokens).size, available);
  const blocked = results.map(v => JSON.parse(v)).filter(r => r.status === 'message_only' && r.cap_reached === true);
  assert.equal(blocked.length, sessions - available);
  return tokens;
}

async function test() {
  assert.equal(await sql('show data_directory'), data);
  assert.equal(await sql('show listen_addresses'), listen);
  console.log('PostgreSQL', await sql('show server_version'), socketAllowed ? '| private local socket' : '| isolated loopback');
  console.log((await psql('-f', 'tests/rls-milestone-8.sql')).split('\n').at(-1));
  const check = await psql('-f', 'docs/M8-DB-VERIFY.sql');
  assert.match(check, /^t(\|t)+$/);
  console.log('Local M8-DB-VERIFY.sql:', check);

  const fixtures = await sql(`insert into public.organizations(name)
    select 'Local fixture ' || i from generate_series(1, 32) t(i) returning id`);
  const [first, second, rollover, contested, ...businesses] = fixtures.split('\n');
  await sql(`insert into public.usage (organization_id, period_month, reply_count, reply_cap)
    values ('${first}', ${previous}, 2, 2), ('${rollover}', ${previous}, 1, 2)`);
  const [a, b] = await compete(first, 2);
  assert.equal(await meter(first), '0|2|2');
  assert.equal(await meter(first, previous), '2|2|0');
  await assert.rejects(rpc(cap(first, 1)), /Cap below used or reserved replies/);
  assert.equal(await rpc(finish(b, false)), 't');
  assert.equal(await rpc(finish(b)), 'f');
  const [replacement] = await compete(first, 1);
  const completions = await race(calls(i => finish(i % 2 ? a : replacement)));
  assert.equal(count(completions, 't'), 2);
  assert.equal(count(completions, 'f'), 22);
  await compete(first, 0);
  assert.equal(await meter(first), '2|2|0');
  console.log('Inherited cap 2: 2 reserved, 22 blocked. One release freed one slot. At 2/2 all 24 blocked.');

  await rpc(cap(second, 1));
  const stale = JSON.parse(await rpc(reserve(second))).reservation_id;
  await sql(`update private.reply_holds set expires_at = clock_timestamp() - interval '1 second' where id = '${stale}'`);
  const [fresh] = await compete(second, 1);
  const mixed = await race(calls(i => finish(i % 2 ? stale : fresh)));
  assert.equal(count(mixed, 't'), 1);
  assert.equal(count(mixed, 'f'), 23);
  assert.equal(await meter(second), '1|1|0');
  assert.equal(await meter(first), '2|2|0');
  console.log('Second business, cap 1: 1 counted, 23 expired or replayed completions denied.');

  const old = await sql(`insert into private.reply_holds(organization_id, period_month)
    values ('${rollover}', ${previous}) returning id`);
  const overlap = await race(calls(i => i % 2 ? finish(old) : reserve(rollover)));
  assert.equal(count(overlap, 't'), 1);
  assert.equal(await meter(rollover, previous), '2|2|0');
  assert.equal(await meter(rollover), '0|2|2');
  console.log('UTC rollover: old token counted once in prior month, 2 holds in new month.');

  for (const org of businesses.slice(0, 4)) assert.equal(await rpc(enroll(org)), 't');
  const candidates = businesses.slice(4);
  const seats = await race(candidates.map(org => enroll(org)), 'All five beta slots are in use');
  assert.equal(count(seats, 't'), 1);
  assert.equal(count(seats, 'conflict'), 23);
  const winner = candidates[seats.indexOf('t')];
  const loser = candidates[seats.indexOf('conflict')];
  assert.equal(await rpc(enroll(winner)), 't');
  await assert.rejects(rpc(enroll(loser)), /All five beta slots are in use/);
  await rpc(enroll(winner, false));
  assert.equal(await rpc(enroll(loser)), 't');
  assert.equal(await sql('select count(*), count(distinct slot) from private.beta_slots'), '5|5');
  console.log('Fifth beta seat: 1 accepted, 23 rejected. Sixth denied. Vacated seat reused.');

  await rpc(cap(contested, 2));
  const edits = await race(calls(i => i % 2 ? reserve(contested) : cap(contested, 1)), 'Cap below used or reserved replies');
  const limit = count(edits, 't') === 12 ? 1 : 2;
  assert.equal(count(edits, 'conflict'), limit === 2 ? 12 : 0);
  assert.equal(await meter(contested), `0|${limit}|${limit}`);
  for (const token of reservations(edits)) assert.equal(await rpc(finish(token)), 't');
  assert.equal(await meter(contested), `${limit}|${limit}|0`);
  assert.equal(JSON.parse(await rpc(reserve(contested))).status, 'message_only');
  console.log('12 concurrent cap reductions and 12 reservations respected the final cap.');
}

let started = false;
function cleanup() {
  if (started) control('stop', '-m', 'fast');
  rmSync(directory, { recursive: true, force: true });
}
process.once('exit', cleanup);
process.once('SIGINT', () => process.exit(130));
process.once('SIGTERM', () => process.exit(143));
try {
  const password = directory + '/password';
  writeFileSync(password, env.PGPASSWORD + '\n', { mode: 0o600 });
  execFileSync('initdb', ['-D', data, '-U', 'postgres', '-A', 'scram-sha-256', '--pwfile', password,
    '--encoding=UTF8', '--no-locale', '--no-sync'], { env });
  control('start', '-l', directory + '/server.log', '-o', `-k '${socketAllowed ? directory : ''}' -c listen_addresses='${listen}' -c jit=off -p ${env.PGPORT}`);
  started = true;
  await test();
} finally {
  process.off('exit', cleanup);
  cleanup();
}
console.log(`PASS: ${waves} synchronized waves of ${sessions} independent psql sessions.`);
