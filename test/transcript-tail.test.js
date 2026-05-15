const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { readTail, parseLines, extractLastTurn } = require('../src/transcript-tail');

const fixturesDir = path.join(__dirname, 'fixtures');

function loadFixture(name) {
  const text = fs.readFileSync(path.join(fixturesDir, name), 'utf8');
  return parseLines(text, false);
}

test('readTail: reads entire small file', () => {
  const text = readTail(path.join(fixturesDir, 'normal.jsonl'));
  assert.match(text, /14:32:07\.123Z/);
});

test('readTail: respects maxBytes for large files', () => {
  const tmp = path.join(os.tmpdir(), `tail-test-${Date.now()}.jsonl`);
  fs.writeFileSync(tmp, 'A'.repeat(100 * 1024));
  try {
    const text = readTail(tmp, 1024);
    assert.equal(text.length, 1024);
  } finally {
    fs.unlinkSync(tmp);
  }
});

test('readTail: missing file throws', () => {
  assert.throws(() => readTail('/nonexistent/path/file.jsonl'));
});

test('parseLines: parses valid lines', () => {
  const text = '{"a":1}\n{"b":2}\n';
  const entries = parseLines(text, false);
  assert.deepEqual(entries, [{ a: 1 }, { b: 2 }]);
});

test('parseLines: skips corrupt lines', () => {
  const text = '{"a":1}\nnot json\n{"b":2}\n';
  const entries = parseLines(text, false);
  assert.deepEqual(entries, [{ a: 1 }, { b: 2 }]);
});

test('parseLines: skips empty lines', () => {
  const text = '{"a":1}\n\n\n{"b":2}\n';
  const entries = parseLines(text, false);
  assert.deepEqual(entries, [{ a: 1 }, { b: 2 }]);
});

test('parseLines: drops first line when startedMidLine', () => {
  const text = 'partial":1}\n{"b":2}\n';
  const entries = parseLines(text, true);
  assert.deepEqual(entries, [{ b: 2 }]);
});

test('extractLastTurn: normal case extracts assistant + paired user (complete)', () => {
  const entries = loadFixture('normal.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'complete');
  assert.equal(turn.completed_at, '2026-05-11T14:32:07.123Z');
  assert.equal(turn.user_at, '2026-05-11T14:32:04.700Z');
  assert.equal(turn.elapsed_ms, 2423);
  assert.deepEqual(turn.tokens, { input: 11234, output: 987 });
});

test('extractLastTurn: multi-turn picks the last assistant (complete)', () => {
  const entries = loadFixture('multi-turn.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'complete');
  assert.equal(turn.completed_at, '2026-05-11T14:32:07.123Z');
  assert.equal(turn.user_at, '2026-05-11T14:32:04.700Z');
});

test('extractLastTurn: tool_use turn skips synthetic tool_result user (complete)', () => {
  const entries = loadFixture('tool-use-turn.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'complete');
  assert.equal(turn.completed_at, '2026-05-11T14:30:05.500Z');
  assert.equal(turn.user_at, '2026-05-11T14:30:00.000Z');
  assert.equal(turn.elapsed_ms, 5500);
});

test('extractLastTurn: explicit end_turn stop_reason is complete', () => {
  const entries = loadFixture('complete-end-turn.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'complete');
  assert.equal(turn.completed_at, '2026-05-11T16:00:02.500Z');
  assert.equal(turn.elapsed_ms, 2500);
  assert.deepEqual(turn.tokens, { input: 100, output: 50 });
});

test('extractLastTurn: user prompt without response → running', () => {
  const entries = loadFixture('no-assistant.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'running');
  assert.equal(turn.user_at, '2026-05-11T14:32:04.700Z');
  assert.equal(turn.completed_at, null);
  assert.equal(turn.tokens, null);
});

test('extractLastTurn: only user message → running', () => {
  const entries = loadFixture('running-user-pending.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'running');
  assert.equal(turn.user_at, '2026-05-11T16:00:00.000Z');
});

test('extractLastTurn: assistant with stop_reason=tool_use → running', () => {
  const entries = loadFixture('running-tool-use.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'running');
  assert.equal(turn.user_at, '2026-05-11T16:00:00.000Z');
});

test('extractLastTurn: ends with synthetic tool_result user → running, pairs to real user', () => {
  const entries = loadFixture('running-tool-result.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'running');
  assert.equal(turn.user_at, '2026-05-11T16:00:00.000Z');
});

test('extractLastTurn: corrupt lines do not break extraction (complete)', () => {
  const entries = loadFixture('corrupt.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'complete');
  assert.equal(turn.completed_at, '2026-05-11T14:32:07.123Z');
  assert.deepEqual(turn.tokens, { input: 100, output: 50 });
});

test('extractLastTurn: no usage field returns null tokens but valid timestamps (complete)', () => {
  const entries = loadFixture('no-usage.jsonl');
  const turn = extractLastTurn(entries);
  assert.equal(turn.state, 'complete');
  assert.equal(turn.completed_at, '2026-05-11T14:32:07.123Z');
  assert.equal(turn.tokens, null);
  assert.equal(turn.elapsed_ms, 2423);
});

test('extractLastTurn: empty entries returns null', () => {
  assert.equal(extractLastTurn([]), null);
});
