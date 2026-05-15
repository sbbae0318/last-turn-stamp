#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const { readTail, parseLines, extractLastTurn, DEFAULT_TAIL_BYTES } = require('./transcript-tail');
const { line } = require('./format');

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', () => resolve(''));
  });
}

async function main() {
  let raw;
  try {
    raw = await readStdin();
  } catch {
    return;
  }
  if (!raw) return;

  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return;
  }

  const tpath = input && input.transcript_path;
  if (!tpath) return;

  let stat;
  try {
    stat = fs.statSync(tpath);
  } catch {
    return;
  }

  let text;
  try {
    text = readTail(tpath);
  } catch {
    return;
  }

  const startedMidLine = stat.size > DEFAULT_TAIL_BYTES;
  let entries;
  try {
    entries = parseLines(text, startedMidLine);
  } catch {
    return;
  }

  let turn;
  try {
    turn = extractLastTurn(entries);
  } catch {
    return;
  }
  if (!turn) return;

  let out;
  try {
    out = line(turn, new Date());
  } catch {
    return;
  }
  if (out) process.stdout.write(out);
}

main().catch(() => {});
