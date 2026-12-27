import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasRound, claimsDone, editedThisTurn, decide } from '../hooks/stop.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const row = (role, content, extra = {}) => JSON.stringify({ type: role, message: { role, content }, ...extra });
const use = (name) => ({ type: 'tool_use', id: 'x', name, input: {} });
const result = [{ type: 'tool_result', tool_use_id: 'x', content: 'ok' }];
const turn = (...rows) => rows.join('\n') + '\n';

const EDITED = turn(row('user', 'fix the bug'), row('assistant', [use('Edit')]), row('user', result), row('assistant', [{ type: 'text', text: 'Fixed.' }]));
const READ_ONLY = turn(row('user', 'what does this do'), row('assistant', [use('Read')]), row('user', result), row('assistant', [{ type: 'text', text: 'It parses.' }]));
const SHELL = (last) => turn(row('user', 'make the file'), row('assistant', [use('Bash')]), row('user', result), row('assistant', [{ type: 'text', text: last }]));
const OLD_EDIT = turn(row('user', 'fix it'), row('assistant', [use('Write')]), row('user', result), row('assistant', [{ type: 'text', text: 'ヨシ!' }]), row('user', 'thanks, what is a monad'), row('assistant', [{ type: 'text', text: 'A monoid…' }]));

test('a round is recognised by its calls', () => {
  assert.ok(hasRound('👉 tests  npm test → 4 passed  ヨシ!'));
  assert.ok(hasRound('👉 browser  not opened  not checked'));
  assert.ok(hasRound('👉 tests  2 failed  ダメ'));
  assert.ok(!hasRound('All done, tests pass.'));
  assert.ok(!hasRound(''));
  assert.ok(!hasRound(undefined));
});

test('completion claims in English and Japanese', () => {
  for (const s of ['Done!', 'The bug is fixed.', 'All tests pass.', 'It works now.', 'This should work.', 'Ready to merge.', '修正しました。', '実装が完了しました', 'hook-test.txt を作成しました。', "I've added the flag.", 'Created the file.', 'Removed the old build.']) assert.ok(claimsDone(s), s);
  for (const s of ['Here is how the parser works.', 'Which file do you mean?', '', 'I have not run it yet.', 'This repo was created in 2019 and updated last week.', 'The parser is installed globally.', '設定済みのプロジェクトは3つあります。']) assert.ok(!claimsDone(s), s);
});

test('edits are found only in the current turn', () => {
  assert.equal(editedThisTurn(EDITED), 'edit');
  assert.equal(editedThisTurn(SHELL('x')), 'shell');
  assert.equal(editedThisTurn(READ_ONLY), false);
  assert.equal(editedThisTurn(OLD_EDIT), false);
  assert.equal(editedThisTurn(''), null);
  assert.equal(editedThisTurn(null), null);
  assert.equal(editedThisTurn('not json\n{broken'), null);
  assert.equal(editedThisTurn(turn(row('user', 'hi'))), null);
});

test('decisions', () => {
  assert.equal(decide({ last_assistant_message: 'Fixed.' }, EDITED).block, true);
  assert.equal(decide({ last_assistant_message: '👉 tests  ran  ヨシ!\n1 ヨシ · 0 not checked' }, EDITED).block, false);
  assert.equal(decide({ last_assistant_message: 'Fixed.', stop_hook_active: true }, EDITED).block, false);
  assert.equal(decide({ last_assistant_message: 'It parses.' }, READ_ONLY).block, false);
  const made = 'C:\\Projects\\_archive\\hook-test.txt を作成しました。中身は「a」の1文字だけです。';
  assert.equal(decide({ last_assistant_message: made }, SHELL(made)).block, true, 'file made through the shell, reported as done');
  assert.equal(decide({ last_assistant_message: 'There are 23 READMEs. Which one?' }, SHELL('q')).block, false, 'shell used only to look');
  assert.equal(decide({ last_assistant_message: 'Created the file.' }, SHELL('c')).block, true);
  assert.equal(decide({ last_assistant_message: 'All done.' }, READ_ONLY).block, false, 'no edits, transcript readable: leave chat alone');
  assert.equal(decide({ last_assistant_message: 'All done, tests pass.' }, null).block, true, 'no transcript: fall back to the claim');
  assert.equal(decide({ last_assistant_message: 'Which file?' }, null).block, false);
  assert.equal(decide(null, EDITED).block, false);
  assert.equal(decide({}, null).block, false);
});

const run = (stdin, env = {}) => spawnSync('node', [join(root, 'hooks/stop.mjs')], { input: stdin, encoding: 'utf8', env: { ...process.env, ...env } });

test('the script: exit 2 with instructions, exit 0 otherwise, never crashes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sk-'));
  const t = join(dir, 't.jsonl');
  writeFileSync(t, EDITED);
  let r = run(JSON.stringify({ hook_event_name: 'Stop', transcript_path: t, last_assistant_message: 'Fixed.' }));
  assert.equal(r.status, 2);
  assert.match(r.stderr, /ヨシ/);
  assert.match(r.stderr, /not checked/);
  r = run(JSON.stringify({ transcript_path: t, last_assistant_message: 'Fixed.' }), { SHISA_KANKO: 'off' });
  assert.equal(r.status, 0);
  r = run(JSON.stringify({ transcript_path: t, last_assistant_message: '👉 fix  reran → 200  ヨシ!' }));
  assert.equal(r.status, 0);
  for (const bad of ['', 'not json', '[]', 'null', '{"transcript_path":"/nope/x.jsonl"}', '{"last_assistant_message":42}']) {
    r = run(bad);
    assert.equal(r.status, 0, JSON.stringify(bad));
    assert.equal(r.stderr, '');
  }
});

test('the plugin files are consistent', () => {
  const plugin = JSON.parse(readFileSync(join(root, '.claude-plugin/plugin.json'), 'utf8'));
  const market = JSON.parse(readFileSync(join(root, '.claude-plugin/marketplace.json'), 'utf8'));
  const hooks = JSON.parse(readFileSync(join(root, 'hooks/hooks.json'), 'utf8'));
  const skill = readFileSync(join(root, 'skills/shisa-kanko/SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(market.plugins[0].name, plugin.name);
  assert.ok(skill.startsWith('---\nname: shisa-kanko\n'));
  const fm = skill.split('---')[1];
  const d = /description: (.*)/.exec(fm)[1] + /when_to_use: (.*)/.exec(fm)[1];
  assert.ok(d.length < 1536, 'listing text fits');
  assert.ok(skill.split('\n').length < 500);
  assert.ok(hooks.hooks.Stop[0].hooks[0].args[0].endsWith('hooks/stop.mjs'));
});
