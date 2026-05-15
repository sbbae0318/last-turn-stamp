const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, '..', 'src', 'statusline.js');
const fixturesDir = path.join(__dirname, 'fixtures');

function run(stdinJson) {
  const result = spawnSync('node', [SCRIPT], {
    input: stdinJson,
    encoding: 'utf8',
    timeout: 5000,
  });
  return result;
}

test('statusline: normal transcript produces a formatted line', () => {
  const input = JSON.stringify({
    transcript_path: path.join(fixturesDir, 'normal.jsonl'),
  });
  const res = run(input);
  assert.equal(res.status, 0);
  assert.match(res.stdout, /^⏱ completed at /);
  // Time is local so it varies by timezone; just check for time-like format (HH:MM:SS)
  assert.match(res.stdout, /\d{2}:\d{2}:\d{2}/);
  assert.match(res.stdout, /2\.4s/);
  assert.match(res.stdout, /12\.2k tok|12\.3k tok/); // floating tolerance
});

test('statusline: missing transcript_path returns empty stdout', () => {
  const res = run('{}');
  assert.equal(res.status, 0);
  assert.equal(res.stdout, '');
});

test('statusline: nonexistent file returns empty stdout', () => {
  const input = JSON.stringify({ transcript_path: '/nonexistent/file.jsonl' });
  const res = run(input);
  assert.equal(res.status, 0);
  assert.equal(res.stdout, '');
});

test('statusline: invalid stdin JSON returns empty stdout', () => {
  const res = run('not json');
  assert.equal(res.status, 0);
  assert.equal(res.stdout, '');
});

test('statusline: empty stdin returns empty stdout', () => {
  const res = run('');
  assert.equal(res.status, 0);
  assert.equal(res.stdout, '');
});

test('statusline: user prompt without response shows running state', () => {
  const input = JSON.stringify({
    transcript_path: path.join(fixturesDir, 'no-assistant.jsonl'),
  });
  const res = run(input);
  assert.equal(res.status, 0);
  assert.match(res.stdout, /^⏱ running since /);
});

test('statusline: empty fixture (no entries at all) returns empty stdout', () => {
  const tmp = require('node:path').join(require('node:os').tmpdir(), `empty-${Date.now()}.jsonl`);
  require('node:fs').writeFileSync(tmp, '');
  try {
    const input = JSON.stringify({ transcript_path: tmp });
    const res = run(input);
    assert.equal(res.status, 0);
    assert.equal(res.stdout, '');
  } finally {
    require('node:fs').unlinkSync(tmp);
  }
});

test('statusline: completes in under 500ms for small transcript', () => {
  const input = JSON.stringify({
    transcript_path: path.join(fixturesDir, 'normal.jsonl'),
  });
  const t0 = Date.now();
  run(input);
  const ms = Date.now() - t0;
  assert.ok(ms < 500, `expected <500ms, got ${ms}ms`);
});
