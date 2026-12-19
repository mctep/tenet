# tenet

**Live demo: [mctep.github.io/tenet](https://mctep.github.io/tenet/)**

A prototype of a tool that shows a program **one level above its code**: modules, the requirements each
module promises, where those promises live in the code — and how a change moves them.

The premise: when agents write most of the code, the code stops being the best thing to read. What people
actually decide is intent — “trusted buyers get their codes right away”, “never above 12% markup”. If that
intent is kept as atomic requirements, linked to the words they came from and to the code that implements
them, you can understand a program and review a change by reading sentences, and drop to code only where it
matters.

There is no backend and no LLM: **all data is synthetic** — a made-up shop for prepaid game cards called *kardz*
(card brands are invented too).

## The idea: GitHub, but for requirements

The app works much like GitHub, except that you browse, pick and review requirements instead of code.

- **Requirements** is the *Code* tab: what is merged into main and runs in production.
- **Inbox** is what comes in: new requirements and changes to old ones, taken from intents — what people asked
  agents for, in their own words. Problems found in main's code and your own edits land here too.
- **Pull requests** are what was picked from the inbox to be merged. Agents write the code for it and run the
  checks; a person reads the requirements and merges, or changes them and gets a new revision.

So a change goes **intent → inbox → pull request → main**, and it is a sentence before it is code. Contradictions
with main are found and settled in the inbox, before any code is written.

## Modules and features

Every requirement belongs to a feature, and every feature to a module:

```
kardz
├─ Risk
│  ├─ Scoring     RSK-1, RSK-2
│  ├─ Holds       RSK-3, RSK-4
│  └─ Blocking    RSK-5
├─ Payments
│  ├─ Authorization
│  └─ Refunds
└─ …
```

That makes a tree to find your way around by, from the whole program down to one sentence and the code behind it.
Each level can be seen in two ways:

- **Map** — what relies on what. Modules with lines between them; inside a module, requirements grouped by
  feature, with arrows to each other and to other modules.
- **List** — the same requirements to read one by one: who asked for it, in which words, and where it is in the code.

The same tree shows a change before it is merged: switch from `main` to a pull request, and its requirements
appear in place, marked as added, changed or in conflict.

## Decisions, and why

**Every requirement answers two separate questions.** *Who stands behind it?* — a person said it (the exact
quote is kept), a person wrote it, or an agent inferred it and nobody confirmed it. *Does the code do it?* —
verified by a test, no test, or drifted. These are independent: a requirement can be verified by tests and
still be something nobody decided. Mixing them into one status hides the most dangerous case. In the UI the
source is a glyph (solid = a person, dashed = a guess), the check is colour.

**Inferred is a description, not a promise.** Main only changes through a merged PR, yet it holds requirements
nobody confirmed. They came from code that was there before any requirement: an agent read main and wrote down
what it does (PR-12, *Describe what main already does*). No behaviour changed, so that merge only accepted that
the words match the code. Each keeps a mark saying so and sits in the queue until a person says “intended” or
rewords it. A rule an agent adds while writing a PR is different: merging the PR confirms it.

**Colour is reserved for what needs attention.** Verified requirements are a calm dark green; drift, missing
tests, unconfirmed and changed requirements are the only bright things on the map. On a project of hundreds
of requirements the map should read as “mostly fine, look here”.

**Module dependencies are derived, not drawn.** An edge exists because a requirement in one module relies on a
requirement in another; the module's map shows both. A box-and-arrow diagram that someone draws goes
stale on the first refactor; one derived from requirements can't. It also makes a change's
architectural footprint visible: a new green edge means the change created a dependency.

**A cell per requirement, not a number per module.** A count says “8 requirements”; a row of cells says
“8 requirements in three features, one untested, one unconfirmed, three added by this change” — in the same
space, and every cell is hoverable and clickable. Density is the point of a professional tool.

**“Code explained” instead of test coverage.** The share of meaningful lines (no imports, blank lines or
brackets) that some requirement links to. Test coverage tells you the code runs; this tells you someone
decided it should exist. Hatched lines in the code view are where intent is missing.

**Requirements are decided before code exists.** The queue is reviewed as sentences: a wrong sentence is cheap
to fix, a wrong diff is not. Agents write code only for what a person picked, so the PR never carries code for
a requirement someone would reject.

**A pick brings what it relies on.** Picking “trusted buyers see an Instant delivery label” brings “what a
trusted buyer is” with it, locked and labelled with why. A PR can't carry a requirement without its
foundations.

**Conflicts are about meaning, and are caught before any code.** Each requirement is fine alone; together they
can't hold. If agents implemented both, two if-statements would decide by their order and tests for each would
pass. The conflict card shows both sides with who said them and when, a concrete case where they collide, and
three resolutions, each a change of sentence shown as a diff. Siding with the new requirement changes the one
on main — that becomes part of the PR too.

**The human reviews requirements; machines check code.** The PR's checks include one tests can't do: every
changed line must belong to a requirement in the PR. In the example project tests are green and this check fails. Each
requirement carries its own diff, folded by default: open it where a check or a doubt points.

**Code nobody asked for is a decision, not a comment.** Two ways out, both a new revision: forbid it (the agent
finds another fix) or make it a requirement (the new wording is previewed). Either way the spec says what the
code does.

**Changing a requirement is a revision.** Reword or drop requirements in the PR, commit, and the agents rewrite
only the affected code. Dropping a requirement drops what relies on it, and it goes back to the queue. The
revision list says why each revision exists.

**Things that only warn are not enough.** Drift offers “the requirement is right — fix the code” or “the code
is right — reword”; an inferred rule offers “yes, intended”; a requirement with no test offers “write a test”. If
that test fails, it found a drift nobody knew about, and the PR asks which side is right. All of them, and any
hand edit of a requirement, go to the Inbox: main changes only through a PR.

## Run

```bash
npm install
npm run dev
```

`npm run build` · `npm run lint`

State lives in memory: reload to start over.
