---
name: shisa-kanko
description: Pointing and calling (指差喚呼) before reporting work as finished. Use every time you are about to tell the user that something is done, fixed, working, passing, deployed, or ready, and whenever you changed files in this turn. Each claim gets pointed at its evidence and called out; anything you did not check is called out as not checked.
when_to_use: About to write "done", "fixed", "works now", "all tests pass", "ready to merge", "完了", "直しました", "できました", or any end-of-task summary after editing code, config, or documents.
license: MIT
---

# Shisa Kanko: point, call, then say done

Japanese train drivers point at every signal and say its state out loud before they move. It looks odd and it works: the act of pointing forces them to actually look.

You do the same before you report finished work. No claim leaves without a finger on its evidence.

## The round

When you are about to report that work is finished, first write a call-out round. One line per thing the user would assume is true if you said "done".

```
指差喚呼
👉 tests       npm test → 43 passed, 0 failed       ヨシ!
👉 typecheck   tsc --noEmit → exit 0                ヨシ!
👉 the bug     reran the failing request → 200      ヨシ!
👉 browser     not opened                           not checked
👉 migration   written, never run against a DB      not checked
3 ヨシ · 2 not checked
```

Each line has three parts:

1. **Point**: name the thing (`tests`, `build`, `the page`, `the fix itself`).
2. **Evidence**: the exact command or action you ran in this session and what came back, short. A count, an exit code, a status, a line you read. Name the command itself, not a description of it: `ls _archive → 5 files`, not "confirmed the files are there".
3. **Call**: `ヨシ!` or `not checked`. Nothing in between.

End with the tally line: `N ヨシ · M not checked`.

Then write your normal summary. It must agree with the round.

## The rules

- **ヨシ! needs something you observed in this session.** A command you ran and its output, a file you read after editing it, a page you loaded. If you cannot quote what came back, it is not ヨシ.
- **Memory is not evidence.** "It passed earlier", "this is the standard way", "the change is small" are all `not checked`. If code changed after the last run, the last run does not count. Run it again or call it `not checked`.
- **Writing code is not running code.** A test you wrote and never ran is `not checked`. So is a script, a migration, a config change, a regex.
- **A failing check is called as it is.** `👉 tests  npm test → 2 failed  ダメ` and say what failed. Never round a failure up to ヨシ.
- **Could not check is a valid call.** No network, no credentials, no browser, no device: say `not checked` and say why in the evidence column. That is a correct round. A round with zero `not checked` lines that hides one is the only wrong round.
- **Point at what the user asked for, first.** If they asked you to fix a bug, the first line is whether you saw the bug stop happening, not whether the linter is quiet.
- **Not done is not the same as not checked.** The round is about work you did. A step you have not carried out yet (waiting for approval, out of scope, deferred) does not get a line: say it in the summary as not done. `not checked` means "I did this and did not verify it".
- **Cheap checks get done, not listed.** If something is `not checked` and you could check it in one command right now, run the command and upgrade the line. Leave `not checked` only for things you really cannot or should not run.

## Words the round replaces

Do not write these about anything that is `not checked`: "should work", "should be fixed", "this will", "everything is working", "all set", "〜のはず", "問題ありません". Say what you did and that it is not checked.

If every line is ヨシ, you may say it plainly: done.

## Size

Keep the round small. Three to seven lines covers most tasks. One line is fine for a one-line change. Do not point at things nobody would assume (you do not need a line for "the file still exists").

Skip the round entirely when you changed nothing and claimed nothing: answering a question, explaining code, planning.

Match the user's language for the point and evidence columns, and `not checked` may be said in their language too (`未確認` in Japanese). `ヨシ!` stays as it is in every language. That is the call.
