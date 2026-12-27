# 指差喚呼 shisa-kanko

**Your coding agent points at the evidence and calls it out before it says "done".**
What it did not check, it calls out as *not checked*.

[日本語](README.ja.md)

![Before: "Fixed! All tests should pass." with nothing run. After: a pointing-and-calling round with three ヨシ! and two not checked.](docs/demo.png)

A skill and a Stop hook for Claude Code. No dependencies, no API keys, nothing sent anywhere.

## Why

Japanese train drivers point at every signal and say its state out loud before they move. It is called *shisa kanko* (指差喚呼), pointing and calling. In a 1994 study by Japan's Railway Technical Research Institute, people doing a simple task made 2.38 mistakes per 100 actions, and 0.38 when they pointed and called. That is about 85% fewer. ([The Japan Times](https://www.japantimes.co.jp/news/2008/10/21/reference/jr-gestures/))

Coding agents have the same failure the railways had. They do not lie on purpose. They report from memory: "the tests pass" means "I expect the tests to pass". This makes the agent look before it speaks.

That study is about people. Nobody has measured this on agents yet, including me. Try it for a day and see what your agent admits.

## Install

In Claude Code:

```
/plugin marketplace add adabana-saki/shisa-kanko
/plugin install shisa-kanko@shisa-kanko
```

That gives you both parts:

| Part | What it does |
| --- | --- |
| **Skill** | Teaches the round: point, evidence, call. |
| **Stop hook** | If the agent edited files and tries to stop without a round, it is sent back once to do one. Needs Node 18+. |

Skill only, no hook:

```sh
git clone https://github.com/adabana-saki/shisa-kanko
cp -r shisa-kanko/skills/shisa-kanko ~/.claude/skills/
```

The skill is a plain `SKILL.md`, so it can go wherever your agent reads skills. The hook is Claude Code only.

## The round

```
指差喚呼
👉 tests       npm test → 43 passed, 0 failed       ヨシ!
👉 the bug     reran the failing request → 200      ヨシ!
👉 migration   written, never run against a DB      not checked
2 ヨシ · 1 not checked
```

Three calls exist. There is nothing in between.

| Call | Meaning |
| --- | --- |
| `ヨシ!` | "I ran it in this session and this is what came back." *Yoshi* is what the driver says: all clear. |
| `not checked` | "I did not run it." Wrote-but-never-ran is here. So is "it passed before I changed the code". |
| `ダメ` | "I ran it and it failed." |

Rules the skill enforces:

- **ヨシ! needs output you saw in this session.** Memory is not evidence.
- **Writing code is not running code.** An unrun test is `not checked`.
- **Could not check is a fine answer.** No browser, no credentials, no device: say so. Hiding it is the only wrong round.
- **Cheap checks get done, not listed.** If one command would settle it, the agent runs the command.
- **No "should work".** Not about anything that is `not checked`.

The full text is in [`skills/shisa-kanko/SKILL.md`](skills/shisa-kanko/SKILL.md). It is short. Read it before you install it; you should read any skill before you install it.

## The hook

[`hooks/stop.mjs`](hooks/stop.mjs) is under 100 lines. When the agent tries to end its turn:

1. If the final message already has a round, let it stop.
2. If the agent edited a file in this turn (`Edit`, `Write`, `NotebookEdit`), send it back with the format.
3. If it only ran shell commands and reports the work as finished ("created", "fixed", 「作成しました」), send it back too. A shell that was only used to look around is left alone.
4. If the transcript cannot be read, fall back to looking for a completion claim ("done", "fixed", "tests pass", 「修正しました」).
5. Otherwise let it stop. Questions and explanations are never touched.

It sends the agent back at most once per stop, and on any unexpected input it exits quietly. It reads the transcript file Claude Code already keeps on your disk and writes nothing.

Turn it off for a session:

```sh
SHISA_KANKO=off claude
```

## What it will not do

- It does not run your tests. It makes the agent say whether it did.
- It cannot stop an agent from writing ヨシ! next to something false. It makes that a specific, checkable sentence with a command in it, which is much easier to catch than "everything works".
- It adds a few lines to the end of each task.

## Development

```sh
npm test                    # hook logic, bad input, plugin files
claude plugin validate .    # manifest check
```

Issues and pull requests are welcome, especially transcripts where the hook fired when it should not have, or stayed quiet when it should have fired.

## License

MIT
