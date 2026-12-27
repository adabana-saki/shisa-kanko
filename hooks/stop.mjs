#!/usr/bin/env node
// Stop hook: if this turn edited files (or claims the work is finished) and the
// final message has no pointing-and-calling round, send the agent back to do one.
// Exit 2 + stderr = keep going. Anything unexpected = exit 0, never get in the way.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);

// A round is there if the message makes at least one call.
export function hasRound(text) {
  return /ヨシ|ﾖｼ|not checked|未確認|ダメ/i.test(text || '');
}

// Completion claims, for sessions where the transcript cannot be read.
const CLAIMS = [
  /\b(all )?(done|finished|completed?|fixed|resolved|implemented|shipped|deployed)\b/i,
  /\b(works|working) (now|correctly|as expected|fine)\b/i,
  /\b(tests?|checks?|build|ci) (all )?(pass|passes|passing|passed|is green|are green)\b/i,
  /\bready (to|for) (merge|review|ship|use|deploy)\b/i,
  /\bshould (now )?(work|be fixed|pass)\b/i,
  /完了|直しました|修正しました|実装しました|できました|終わりました|対応しました|動くはず|問題ありません/,
];
export function claimsDone(text) {
  return CLAIMS.some((re) => re.test(text || ''));
}

// Walk the transcript backwards to the last thing the user typed.
// true = this turn edited a file, false = it did not, null = cannot tell.
export function editedThisTurn(jsonl) {
  if (typeof jsonl !== 'string' || !jsonl.trim()) return null;
  const lines = jsonl.split('\n').filter(Boolean);
  let understood = false;
  for (let i = lines.length - 1; i >= 0; i--) {
    let row;
    try { row = JSON.parse(lines[i]); } catch { continue; }
    const msg = row && row.message;
    const role = (msg && msg.role) || row.type;
    const content = msg && msg.content;
    if (role === 'assistant' && Array.isArray(content)) {
      understood = true;
      if (content.some((b) => b && b.type === 'tool_use' && EDIT_TOOLS.has(b.name))) return true;
    } else if (role === 'user') {
      const typed = typeof content === 'string'
        ? content.trim() !== ''
        : Array.isArray(content) && content.some((b) => b && b.type === 'text') &&
          !content.some((b) => b && b.type === 'tool_result');
      if (typed && !row.isMeta) return understood ? false : null;
    }
  }
  return understood ? false : null;
}

export function decide(input, transcript) {
  if (!input || typeof input !== 'object') return { block: false };
  if (process.env.SHISA_KANKO === 'off') return { block: false };
  if (input.stop_hook_active) return { block: false }; // already sent back once
  const text = typeof input.last_assistant_message === 'string' ? input.last_assistant_message : '';
  if (hasRound(text)) return { block: false };
  const edited = editedThisTurn(transcript);
  if (edited === true) return { block: true, why: 'you edited files in this turn' };
  if (edited === null && claimsDone(text)) return { block: true, why: 'you are reporting work as finished' };
  return { block: false };
}

export const MESSAGE = (why) => `指差喚呼 (shisa kanko): ${why}, and nothing has been pointed at and called out yet.

Before you stop, write a pointing-and-calling round, one line per thing the user would assume is true:

指差喚呼
👉 <thing>   <the command you ran in this session → what came back>   ヨシ!
👉 <thing>   <why it was not run>                                      not checked
N ヨシ · M not checked

ヨシ! only for what you observed in this session. Wrote it but never ran it = not checked. A failed check is called ダメ. If a not-checked line can be checked with one command, run it now. Then give your summary, and make it agree with the round.`;

function main() {
  let input;
  try { input = JSON.parse(readFileSync(0, 'utf8')); } catch { process.exit(0); }
  let transcript = null;
  try { if (input.transcript_path) transcript = readFileSync(input.transcript_path, 'utf8'); } catch {}
  const d = decide(input, transcript);
  if (!d.block) process.exit(0);
  process.stderr.write(MESSAGE(d.why) + '\n');
  process.exit(2);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main();
