'use strict';

const fs = require('node:fs');

const DEFAULT_TAIL_BYTES = 50 * 1024;

function readTail(filePath, maxBytes = DEFAULT_TAIL_BYTES) {
  const stat = fs.statSync(filePath);
  const start = Math.max(0, stat.size - maxBytes);
  const length = stat.size - start;
  if (length === 0) return '';
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    fs.readSync(fd, buf, 0, length, start);
    return buf.toString('utf8');
  } finally {
    fs.closeSync(fd);
  }
}

function parseLines(text, startedMidLine) {
  const lines = text.split('\n');
  if (startedMidLine && lines.length > 0) {
    lines.shift();
  }
  const entries = [];
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      entries.push(JSON.parse(trimmed));
    } catch {
      // skip corrupt line
    }
  }
  return entries;
}

function isSyntheticToolResultUser(entry) {
  const content = entry?.message?.content;
  if (!Array.isArray(content) || content.length === 0) return false;
  return content.every((block) => block && block.type === 'tool_result');
}

const FINAL_STOP_REASONS = new Set(['end_turn', 'stop_sequence', 'max_tokens']);

function isFinalAssistant(entry) {
  if (!entry || entry.type !== 'assistant' || !entry.timestamp || !entry.message) {
    return false;
  }
  const sr = entry.message.stop_reason;
  // Missing stop_reason is treated as final to remain backward-compatible
  // with older or stripped transcripts that don't include the field.
  if (sr == null) return true;
  return FINAL_STOP_REASONS.has(sr);
}

function findLastRealUserIdx(entries) {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (!e || e.type !== 'user' || !e.timestamp) continue;
    if (isSyntheticToolResultUser(e)) continue;
    return i;
  }
  return -1;
}

function findLastFinalAssistantIdx(entries) {
  for (let i = entries.length - 1; i >= 0; i--) {
    if (isFinalAssistant(entries[i])) return i;
  }
  return -1;
}

function extractLastTurn(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return null;

  const lastUserIdx = findLastRealUserIdx(entries);
  const lastAssistantIdx = findLastFinalAssistantIdx(entries);

  if (lastUserIdx > lastAssistantIdx) {
    return {
      state: 'running',
      user_at: entries[lastUserIdx].timestamp,
      completed_at: null,
      elapsed_ms: null,
      tokens: null,
    };
  }

  if (lastAssistantIdx === -1) {
    const hasPendingActivity = entries.some((e) =>
      e && e.type === 'assistant' && e.timestamp && e.message && !isFinalAssistant(e),
    );
    if (hasPendingActivity) {
      return {
        state: 'running',
        user_at: null,
        completed_at: null,
        elapsed_ms: null,
        tokens: null,
      };
    }
    return null;
  }

  const lastAssistant = entries[lastAssistantIdx];

  let pairedUser = null;
  for (let i = lastAssistantIdx - 1; i >= 0; i--) {
    const e = entries[i];
    if (!e || e.type !== 'user' || !e.timestamp) continue;
    if (isSyntheticToolResultUser(e)) continue;
    pairedUser = e;
    break;
  }

  const completedAt = lastAssistant.timestamp;
  const userAt = pairedUser ? pairedUser.timestamp : null;

  let elapsedMs = null;
  if (userAt) {
    const diff = new Date(completedAt).getTime() - new Date(userAt).getTime();
    if (Number.isFinite(diff) && diff >= 0) elapsedMs = diff;
  }

  const usage = lastAssistant.message && lastAssistant.message.usage;
  const tokens = usage
    ? { input: usage.input_tokens || 0, output: usage.output_tokens || 0 }
    : null;

  return {
    state: 'complete',
    completed_at: completedAt,
    user_at: userAt,
    elapsed_ms: elapsedMs,
    tokens,
  };
}

module.exports = { readTail, parseLines, extractLastTurn, DEFAULT_TAIL_BYTES };
