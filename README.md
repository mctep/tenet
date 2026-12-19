# tenet

**Live demo: [mctep.github.io/tenet](https://mctep.github.io/tenet/)**

This is a prototype of an app for managing a project's requirements. Agents write the code from them.

Requirements come from intents: what a person asks for while talking to an agent. The app groups
requirements by module and links each requirement to the code that implements it.

The prototype shows an example project: *kardz*, an online shop that sells prepaid game cards. The shop and its
card brands are made up, **all data is synthetic**, and there is no backend and no LLM behind it.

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

## Run

```bash
npm install
npm run dev
```

`npm run build` · `npm run lint`

State lives in memory: reload to start over.
