# tenet

**Live demo: [mctep.github.io/tenet](https://mctep.github.io/tenet/)**

A prototype of a tool that shows a program **one level above its code**: modules, the requirements each
module promises, where those promises live in the code — and how a change moves them.

The premise: when agents write most of the code, the code stops being the best thing to read. What people
actually decide is intent — “trusted buyers get their codes right away”, “never above 12% markup”. If that
intent is kept as atomic requirements, linked to the words they came from and to the code that implements
them, you can understand a program and review a change by reading sentences, and drop to code only where it
matters.

React 19 · TypeScript · Chakra UI v3 · zustand · Vite. No backend, no LLM: **all data is synthetic** — a made-up
shop for prepaid game cards called *kardz* (card brands are invented too).

## How a change reaches main

Requirements first, code after. Nothing reaches main as code that nobody decided as a sentence. The app is laid
out like a repository on a code host, with three tabs:

- **Requirements** (`#/`) — main as it is: the requirements, which here play the part of the code you browse. Two
  views of the same thing: a **map** of modules and how they rely on each other, and a **list** of every
  requirement by module and section, with the one you pick open next to it (`#/?view=list`).
- **Inbox** (`#/inbox`) — what waits to change main. It plays the part issues play on a code host, but
  each request is already a requirement or a change to one.
- **Pull requests** (`#/pulls`) — open ones and merged ones. Each is made from picked requests.

1. **Inbox** — everything that waits: new requirements from agent sessions (under the whole intent they
   came from), changes to old ones, problems found in main's code (drift, rules an agent read from the code),
   and your own edits. Each is checked against main as it is today: conflicts, what it relies on, what relies
   on it. You pick what goes into the next pull request and resolve conflicts while they are still sentences.
   Unpicked requests keep waiting.
2. **Pull request** (`#/pr/PR-43`) — agents write code and tests for exactly what was picked, then run
   the checks: types, tests, every requirement has code, every requirement has a test, every changed line is
   explained by a requirement. You decide: merge, or change the requirements. Rewording or dropping one
   makes a new revision and the agents run again.
3. **Merge** — the requirements, with their provenance, become main.

## Zoom levels

The top bar shows where you are (`kardz › Risk`, `kardz › PR-43`); <kbd>Esc</kbd> zooms out one level.

1. **Requirements** (`#/`) — the whole program. The map shows six modules in dependency layers: each card has one
   cell per requirement, coloured by whether the code does it, and how much of the module's code some requirement
   explains. The list reads like a module's: requirements by section, the picked one on the right, and until you
   pick one, what is going on with main.
2. **Module** (`#/m/risk`) — what the module promises (requirements by section), who stands behind each
   requirement, the code that implements it, tests, relations to other modules. The *Code* tab reads the
   module's files through its requirements: every range is labelled, and lines no requirement explains are
   hatched.
   Opened from the map, it is a map too (`?view=map`): requirements framed by section, an arrow for each one that
   relies on another, and other modules on the sides — on the left those that rely on this one, on the right those
   it relies on.
3. **Module with a change applied** (`#/m/risk?on=next`, `?on=PR-43`) — the same module with the picked requests
   or an open PR on top: added and modified requirements in place, word-level diffs, conflicts with main;
   <kbd>n</kbd>/<kbd>p</kbd> walk through what changed, and the list shows **only changed** requirements until you
   ask for all.

The branch switch next to the tabs (`main` / `picked requests` / `PR-43`) works on Requirements and on modules.

## Demo (≈5 minutes)

1. **Requirements.** The map opens first. Click a module: its dependencies stay lit, with arrows to what it relies on.
   Arrow keys move between modules; <kbd>Enter</kbd> or a double-click opens one. Inside, the same map goes
   on one level down: requirements by section, with arrows to each other and to other modules.
   **List** has the same requirements to read one by one, with <kbd>↑</kbd>/<kbd>↓</kbd>.
2. **Inbox.** Two sessions wait: Maya's *instant delivery for returning buyers* and Jonas's
   *self-service refunds*, plus findings in main's code. Pick all of Maya's. RSK-6 relies on ACC-3, which an
   agent read from the code — confirm it in the same pull request. RSK-7 *“Orders from trusted buyers are never held”*
   contradicts RSK-4 on main, which landed two days ago. Resolve it in words (three options, each a diff).
   Under findings, settle PAY-3's drift: fix the code or reword. Leave Jonas's refunds for later.
3. Switch Requirements to **picked requests**: Risk shows `+3` and a green edge — the change makes Risk depend on
   Accounts. No code exists yet.
4. **Create pull request.** Agents write code, checks run one by one. Tests are green, but *every change is
   explained* fails: to make an end-to-end test pass, the agent let a code be revealed twice, which breaks
   FUL-5. Forbid it (revision 2: the agent fixes the status page instead) or make it a requirement.
5. **Change requirements**: reword RSK-7 or drop one; commit — revision 3, only that code is rewritten.
6. **Merge.** Back on Requirements, main has the new requirements with provenance; Jonas's refunds still wait.
7. <kbd>⌘K</kbd> anywhere — find a requirement, module, file or pull request by words, id or path.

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
“8 requirements in three sections, one untested, one unconfirmed, three added by this change” — in the same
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
changed line must belong to a requirement in the PR. In the demo tests are green and this check fails. Each
requirement carries its own diff, folded by default: open it where a check or a doubt points.

**Code nobody asked for is a decision, not a comment.** Two ways out, both a new revision: forbid it (the agent
finds another fix) or make it a requirement (the new wording is previewed). Either way the spec says what the
code does.

**Changing a requirement is a revision.** Reword or drop requirements in the PR, commit, and the agents rewrite
only the affected code. Dropping a requirement drops what relies on it, and it goes back to the queue. The
revision list says why each revision exists.

**Things that only warn are not enough.** Drift offers “the requirement is right — fix the code” or “the code
is right — reword”; an inferred rule offers “yes, intended”. Both, and any hand edit of a requirement, go to
the Inbox: main changes only through a PR.

## Data model

`src/domain/types.ts`. A `Module` has sections; a `Requirement` has `source` (stated / written / inferred — with the PR that described existing code),
`check` (verified / untested / drift), `code` (anchored line ranges), `tests` and `dependsOn` (any module).
A `Proposal` is a requirement change waiting to merge (added, modified, code fix, confirm), with its source and
whether it needs code. A `PullRequest` holds proposals and `Revision`s, each with what the agents generated:
hunks per requirement, tests, unexplained hunks and check results. The queue and merge logic is in
`src/domain/merge.ts`; the agents are a deterministic stand-in in `src/mocks/agent.ts`.

Code links are anchored by the text of the first line, not by line numbers, so the mock code can be edited
without breaking links.

## Run

```bash
npm install
npm run dev
```

`npm run build` · `npm run lint`

State lives in memory: reload to start the demo over.

## Structure

```
src/
  domain/     types, labels, pure logic (edges, explained code, preview, queue, pull requests, merge)
  mocks/      the kardz project: modules, source files, requirements, waiting sessions, the agents
  store/      zustand workspace (main, queue, pull requests), branch view
  theme/      Chakra system: tokens, semantic palettes (verified / untested / drift / inferred / conflict…)
  ui/         primitives, requirement cells, code excerpt, diffs
  layout/     top bar with breadcrumbs, repository tabs and branch switch, ⌘K
  features/   map (Requirements: list and map), module (requirements, detail, code), queue (Inbox, conflicts),
              pr (pull request list, checks, revisions)
```

## Not in this prototype

Agent sessions as a browsable history, requirement history over time, splitting and merging modules,
real agents, persistence. The model has room for each; the prototype goes deep on one path
instead of wide.
