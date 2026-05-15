const test = require('node:test');
const assert = require('node:assert/strict');
const { relative } = require('../src/format');

test('relative: <30s returns "just now"', () => {
  const now = new Date('2026-05-11T10:00:00Z');
  const at = new Date('2026-05-11T09:59:31Z'); // 29s ago
  assert.equal(relative(at, now), 'just now');
});

test('relative: 30s returns "30s ago"', () => {
  const now = new Date('2026-05-11T10:00:30Z');
  const at = new Date('2026-05-11T10:00:00Z');
  assert.equal(relative(at, now), '30s ago');
});

test('relative: 59s returns "59s ago"', () => {
  const now = new Date('2026-05-11T10:00:59Z');
  const at = new Date('2026-05-11T10:00:00Z');
  assert.equal(relative(at, now), '59s ago');
});

test('relative: 60s returns "1m ago"', () => {
  const now = new Date('2026-05-11T10:01:00Z');
  const at = new Date('2026-05-11T10:00:00Z');
  assert.equal(relative(at, now), '1m ago');
});

test('relative: 5m returns "5m ago"', () => {
  const now = new Date('2026-05-11T10:05:00Z');
  const at = new Date('2026-05-11T10:00:00Z');
  assert.equal(relative(at, now), '5m ago');
});

test('relative: 59m returns "59m ago"', () => {
  const now = new Date('2026-05-11T10:59:00Z');
  const at = new Date('2026-05-11T10:00:00Z');
  assert.equal(relative(at, now), '59m ago');
});

test('relative: 60m returns "1h ago"', () => {
  const now = new Date('2026-05-11T11:00:00Z');
  const at = new Date('2026-05-11T10:00:00Z');
  assert.equal(relative(at, now), '1h ago');
});

test('relative: 23h returns "23h ago"', () => {
  const now = new Date('2026-05-12T09:00:00Z');
  const at = new Date('2026-05-11T10:00:00Z');
  assert.equal(relative(at, now), '23h ago');
});

test('relative: 24h returns "1d ago"', () => {
  const now = new Date('2026-05-12T10:00:00Z');
  const at = new Date('2026-05-11T10:00:00Z');
  assert.equal(relative(at, now), '1d ago');
});

test('relative: future timestamp returns null', () => {
  const now = new Date('2026-05-11T10:00:00Z');
  const at = new Date('2026-05-11T10:00:30Z'); // 30s in future
  assert.equal(relative(at, now), null);
});

const { absolute } = require('../src/format');

test('absolute: same year (today) returns "MM-DD HH:MM:SS"', () => {
  const now = new Date(2026, 4, 11, 14, 32, 7);
  const at  = new Date(2026, 4, 11, 14, 32, 7);
  assert.equal(absolute(at, now), '05-11 14:32:07');
});

test('absolute: same year (yesterday) returns "MM-DD HH:MM:SS" (no "Yesterday" prefix)', () => {
  const now = new Date(2026, 4, 11, 9, 0, 0);
  const at  = new Date(2026, 4, 10, 23, 14, 22);
  assert.equal(absolute(at, now), '05-10 23:14:22');
});

test('absolute: same year (older) returns "MM-DD HH:MM:SS"', () => {
  const now = new Date(2026, 4, 11, 9, 0, 0);
  const at  = new Date(2026, 4, 6, 11, 2, 0);
  assert.equal(absolute(at, now), '05-06 11:02:00');
});

test('absolute: different year returns "YYYY-MM-DD HH:MM:SS"', () => {
  const now = new Date(2026, 0, 15, 9, 0, 0);
  const at  = new Date(2025, 11, 31, 23, 59, 59);
  assert.equal(absolute(at, now), '2025-12-31 23:59:59');
});

test('absolute: pads single-digit components', () => {
  const now = new Date(2026, 0, 5, 9, 5, 3);
  const at  = new Date(2026, 0, 5, 9, 5, 3);
  assert.equal(absolute(at, now), '01-05 09:05:03');
});

const { elapsed, tokens } = require('../src/format');

test('elapsed: under 60s returns "X.Xs"', () => {
  assert.equal(elapsed(2423), '2.4s');
});

test('elapsed: exactly 60s returns "1m 0s"', () => {
  assert.equal(elapsed(60000), '1m 0s');
});

test('elapsed: 83s returns "1m 23s"', () => {
  assert.equal(elapsed(83000), '1m 23s');
});

test('elapsed: null returns null', () => {
  assert.equal(elapsed(null), null);
});

test('elapsed: negative returns null', () => {
  assert.equal(elapsed(-100), null);
});

test('tokens: total under 1000 returns "N tok"', () => {
  assert.equal(tokens(500, 347), '847 tok');
});

test('tokens: total 1000 returns "1.0k tok"', () => {
  assert.equal(tokens(1000, 0), '1.0k tok');
});

test('tokens: total 12345 returns "12.3k tok"', () => {
  assert.equal(tokens(11234, 1111), '12.3k tok');
});

test('tokens: both null returns null', () => {
  assert.equal(tokens(null, null), null);
});

test('tokens: zero total returns null', () => {
  assert.equal(tokens(0, 0), null);
});

test('tokens: missing input treats as 0', () => {
  assert.equal(tokens(null, 500), '500 tok');
});

const { line } = require('../src/format');

test('line: complete state returns "completed at {time} · elapsed · tokens"', () => {
  const now = new Date(2026, 4, 11, 14, 37, 0);
  const turn = {
    state: 'complete',
    completed_at: new Date(2026, 4, 11, 14, 32, 0).toISOString(),
    elapsed_ms: 2400,
    tokens: { input: 11000, output: 1300 },
  };
  assert.equal(line(turn, now), '⏱ completed at 05-11 14:32:00 · 2.4s · 12.3k tok');
});

test('line: complete missing tokens omits that segment', () => {
  const now = new Date(2026, 4, 11, 14, 37, 0);
  const turn = {
    state: 'complete',
    completed_at: new Date(2026, 4, 11, 14, 32, 0).toISOString(),
    elapsed_ms: 2400,
    tokens: null,
  };
  assert.equal(line(turn, now), '⏱ completed at 05-11 14:32:00 · 2.4s');
});

test('line: complete missing elapsed omits that segment', () => {
  const now = new Date(2026, 4, 11, 14, 37, 0);
  const turn = {
    state: 'complete',
    completed_at: new Date(2026, 4, 11, 14, 32, 0).toISOString(),
    elapsed_ms: null,
    tokens: { input: 100, output: 200 },
  };
  assert.equal(line(turn, now), '⏱ completed at 05-11 14:32:00 · 300 tok');
});

test('line: null turn returns empty string', () => {
  assert.equal(line(null, new Date()), '');
});

test('line: missing completed_at returns empty string', () => {
  assert.equal(line({}, new Date()), '');
});

test('line: running state shows "running since {start time}"', () => {
  const now = new Date(2026, 4, 11, 14, 32, 5);
  const turn = {
    state: 'running',
    user_at: new Date(2026, 4, 11, 14, 32, 0).toISOString(),
    completed_at: null,
    elapsed_ms: null,
    tokens: null,
  };
  assert.equal(line(turn, now), '⏱ running since 05-11 14:32:00');
});

test('line: running state output is stable regardless of now (statusLine refresh-safe)', () => {
  const turn = {
    state: 'running',
    user_at: new Date(2026, 4, 11, 14, 32, 0).toISOString(),
  };
  const t1 = line(turn, new Date(2026, 4, 11, 14, 32, 5));
  const t2 = line(turn, new Date(2026, 4, 11, 14, 33, 23));
  const t3 = line(turn, new Date(2026, 4, 11, 14, 45, 0));
  assert.equal(t1, '⏱ running since 05-11 14:32:00');
  assert.equal(t2, t1);
  assert.equal(t3, t1);
});

test('line: running state without user_at shows just "running"', () => {
  const turn = { state: 'running', user_at: null };
  assert.equal(line(turn, new Date()), '⏱ running');
});

test('line: running state ignores tokens even if present', () => {
  const now = new Date(2026, 4, 11, 14, 32, 5);
  const turn = {
    state: 'running',
    user_at: new Date(2026, 4, 11, 14, 32, 0).toISOString(),
    tokens: { input: 999, output: 999 },
  };
  assert.equal(line(turn, now), '⏱ running since 05-11 14:32:00');
});
