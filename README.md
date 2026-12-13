# Paper review workbench

Paper review workbench is an agent skill for going through an AI agent's edits to a long document one at a time. I wrote it for my own papers. You see the document on the left and the agent's proposed edits as numbered cards on the right. For each card you press Approve or Reject and can add a comment. You can also select any sentence and leave a note. The agent reads your decisions and writes the next version.

The skill is in the open [Agent Skills](https://agentskills.io) format, so you can use it with Claude Code, Claude.ai, OpenAI Codex, Gemini CLI, Cursor, GitHub Copilot and other agents that read `SKILL.md` files.

Each version is a JSON file. For every review round the agent adds a new file and leaves the app files as they are.

## What you can do in the app

- Approve or reject each proposed edit, with a comment if you like.
- Select any text in the document and add a note to it.
- Turn on Live Preview to read the document with your approved edits in place.
- Switch between versions and between documents in the left sidebar.
- Compare the old and new text of a card side by side or as a word diff.
- Filter cards by status and by type (wording, reframing, content questions, your own requests).
- Export your decisions as markdown.
- Use night mode or day mode.

The app saves every click to `review_state.json` and `review_feedback.md` in the document's folder.

Keyboard shortcuts are `[` for the sidebar, `G` for tracked changes, `P` for Live Preview, `D` for the card compare mode and `N` for night mode.

## What you need

You need Node.js 18 or later. The app has no npm packages. The page loads Tailwind CSS and two Google fonts from their CDNs, so the browser needs internet access.

## Install the skill

With the [skills CLI](https://github.com/vercel-labs/skills) you can install it into any supported agent:

```
npx skills add cosmin-novac/paper-review-workbench
```

To install it by hand, copy the `paper-review-workbench` folder into your agent's skills folder. For Claude Code, copy the folder into `~/.claude/skills/` (for all projects) or into `.claude/skills/` in your project.

Claude.ai or the Claude desktop app: zip the `paper-review-workbench` folder and upload it under Settings, Capabilities, Skills.

## Start a review

Ask your agent something like "set up the review workbench for my thesis chapter in `chapter3.docx`". The agent copies the app to a folder you choose and writes version 1 of your document with its proposed edits.

Start the app:

```
cd <your workbench folder>
node server.js
```

On Windows you can double-click `start.bat`. Then open http://localhost:3456.

When you're done with a round, tell the agent "write the next version". The agent reads your decisions, applies the approved edits, keeps the original text where you rejected an edit, turns your comments into new cards and saves version 2.

To try the app without a document of your own, copy `paper-review-workbench/examples/demo-paper` into `app/papers/`.

## Files in this repository

```
paper-review-workbench/
  SKILL.md                       instructions for the agent
  app/index.html                 the page
  app/server.js                  local server on port 3456
  app/start.bat, app/start.sh    start scripts
  reference/snapshot-format.md   format of a version file
  examples/demo-paper/           a demo document with two versions
```

Your documents go in `app/papers/<name>/`. Git ignores that folder and your review files, because `.gitignore` lists them.

## What the app sends over the network

The server listens on 127.0.0.1 only and writes files only inside its own folder. The page sends no data anywhere. The browser only downloads Tailwind CSS and the fonts.

## Licence

The code is under the MIT licence, see `LICENSE`.
