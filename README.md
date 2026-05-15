# last-turn-stamp

Claude Code statusLine plugin. Shows the last assistant turn's **running** or **completed** state with timing and token usage on a single line.

```
⏱ running since 05-15 14:32:00
⏱ completed at 05-15 14:32:07 · 2.4s · 12.3k tok
```

All displayed values are **static** (no live counters). Claude Code's statusLine refresh cadence is irregular in practice, so "X seconds ago" / live elapsed displays would stall and mislead. Absolute timestamps + the `running` vs `completed` literal make state instantly obvious.

## Install

### Via Claude Code marketplace (recommended)

Add this repo to your marketplaces in `~/.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "last-turn-stamp": {
      "source": {
        "source": "github",
        "repo": "sbbae0318/last-turn-stamp"
      }
    }
  },
  "enabledPlugins": {
    "last-turn-stamp@last-turn-stamp": true
  },
  "statusLine": {
    "type": "command",
    "command": "node ${CLAUDE_PLUGIN_ROOT}/src/statusline.js"
  }
}
```

Restart Claude Code. The marketplace will auto-clone on next launch and the statusLine starts working.

### Manual (clone + configure)

```bash
git clone https://github.com/sbbae0318/last-turn-stamp.git ~/last-turn-stamp
```

Then patch `~/.claude/settings.json`:

```json
{
  "statusLine": {
    "type": "command",
    "command": "node /home/<you>/last-turn-stamp/src/statusline.js"
  }
}
```

## How it works

The statusLine script reads the active session transcript JSONL (provided by Claude Code as `transcript_path` in stdin), inspects the tail (last 50KB), and decides the state from transcript content alone — no clock heuristics:

| state | trigger | output |
|---|---|---|
| **complete** | last entry is a finalized assistant (`stop_reason ∈ {end_turn, stop_sequence, max_tokens}` or absent) | `⏱ completed at MM-DD HH:MM:SS · elapsed · tokens` |
| **running** | most recent real user prompt has no finalized assistant after it | `⏱ running since MM-DD HH:MM:SS` |
| **running (out-of-window)** | tool_use chain visible but original user prompt is past the 50KB tail | `⏱ running` |

Synthetic user entries (whose `message.content` is all `tool_result` blocks) are skipped when looking for the paired user prompt — so multi-tool turns still pair with the original prompt.

Different-year timestamps prepend the year: `⏱ completed at 2025-12-31 23:59:59 · ...`

## Format details

| field | rule | example |
|---|---|---|
| state | literal `running` / `completed` | — |
| absolute | same year → `MM-DD HH:MM:SS`<br>different year → `YYYY-MM-DD HH:MM:SS` | `05-15 14:32:07` |
| elapsed | `< 60s` → `X.Xs`<br>else → `Xm Ys` (complete state only) | `2.4s`, `1m 23s` |
| tokens | `input + output` (complete state only)<br>`< 1000` → `N tok`<br>else → `X.Xk tok` | `847 tok`, `12.3k tok` |

## Multi-session / Resume

Each Claude Code window has its own `transcript_path`, so windows show their own last turn independently — no shared state. Resumed sessions work naturally; the script is stateless and re-reads the transcript on every refresh.

## Error handling

The script never breaks the TUI. Any failure path (missing `transcript_path`, unreadable file, no parseable entries, JSON errors, etc.) returns empty stdout with exit 0. No `stderr` noise in production.

## Test

```bash
npm test
```

Zero external dependencies — uses Node's built-in `node:test`. Requires Node ≥ 18.

## Schema notes

Reads `~/.claude/projects/.../{session_id}.jsonl` entries with:
- `type === "assistant"` and `timestamp` for completion time
- `message.usage.{input_tokens, output_tokens}` for tokens
- `message.stop_reason` to distinguish finalized vs in-progress turns
- `type === "user"` entries (skipping ones whose `message.content` is an array of `tool_result` blocks) for the paired user prompt

If Claude Code changes this schema, the script falls back to silent empty output rather than breaking the TUI.
