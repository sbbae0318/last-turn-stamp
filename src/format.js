'use strict';

function relative(completedAt, now) {
  const diffMs = now.getTime() - completedAt.getTime();
  if (diffMs < 0) return null;
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 30) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function pad(n) {
  return n < 10 ? `0${n}` : String(n);
}

function absolute(at, now) {
  const hms = `${pad(at.getHours())}:${pad(at.getMinutes())}:${pad(at.getSeconds())}`;
  const md = `${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
  if (at.getFullYear() === now.getFullYear()) {
    return `${md} ${hms}`;
  }
  return `${at.getFullYear()}-${md} ${hms}`;
}

function elapsed(ms) {
  if (ms == null || ms < 0) return null;
  const seconds = ms / 1000;
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}m ${s}s`;
}

function tokens(input, output) {
  const total = (input || 0) + (output || 0);
  if (total <= 0) return null;
  if (total < 1000) return `${total} tok`;
  return `${(total / 1000).toFixed(1)}k tok`;
}

function line(turn, now) {
  if (!turn) return '';

  if (turn.state === 'running') {
    let head = 'running';
    if (turn.user_at) {
      const userAt = new Date(turn.user_at);
      if (!isNaN(userAt.getTime())) {
        const a = absolute(userAt, now);
        if (a) head = `running since ${a}`;
      }
    }
    return `⏱ ${head}`;
  }

  if (!turn.completed_at) return '';
  const completed = new Date(turn.completed_at);
  if (isNaN(completed.getTime())) return '';

  const a = absolute(completed, now);
  const head = a ? `completed at ${a}` : 'completed';
  const parts = [head];
  const e = elapsed(turn.elapsed_ms);
  if (e) parts.push(e);
  if (turn.tokens) {
    const t = tokens(turn.tokens.input, turn.tokens.output);
    if (t) parts.push(t);
  }
  return `⏱ ${parts.join(' · ')}`;
}

module.exports = { relative, absolute, elapsed, tokens, line };
