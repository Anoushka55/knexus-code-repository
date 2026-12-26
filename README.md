# KNexus code repository

This repository holds the code for each KNexus agent in one place, so a reader can
find and read it easily. Each agent has its own folder at the top level.

## Agents

| Folder | Agent | What is inside |
|---|---|---|
| [`datacenter/`](datacenter/) | Datacenter / EAiQ | Next.js 15 web app (EAi screens and command centre), data centre ontology, and an earlier code snapshot |
| [`ai-operations/`](ai-operations/) | AI Operations (AIOps) | AI Operations Control Tower: React and TypeScript console for service assurance, correlation, prediction, digital twin and agentic playbooks, with 24 CSV data sheets |
| [`antipiracy/`](antipiracy/) | Anti-Piracy | S. Chand Anti-Piracy Command Center: Next.js 15 and TypeScript app for discovery, case workflow, evidence, legal approval, notices, enforcement and reappearance monitoring |

## How to read this repository

1. Open the folder of the agent you want.
2. Read its `README.md`. It gives a short guide and says which file to read first.
3. Start with the vendor pack's `00-READ-ME-FIRST.md` where one is available. It
   describes what works, what does not, and the rules for changes.

## Adding another agent

Add a new top-level folder with the agent name. Put the code, its documents and a
short `README.md` in it, then add a row to the table above.
