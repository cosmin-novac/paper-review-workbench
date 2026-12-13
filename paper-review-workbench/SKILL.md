---
name: paper-review-workbench
description: Set up and use a local review workbench where the user approves, rejects or comments on each edit Claude proposes to a paper, thesis chapter or other long document. Use when the user wants to review Claude's edits one by one, asks for a new version of a document under review, or says the review workbench, review round or proposed edits.
---

# Paper review workbench

The workbench is a small local web app. The document is in the middle pane. Every edit Claude proposes is a numbered card on the right, and the same edit is highlighted in the text. The user approves or rejects each card, writes a comment on it, or selects any text and adds a note. Decisions are saved to disk, so Claude can read them and write the next version.

Files in this skill:

- `app/index.html`, `app/server.js`: the app. Never edit them during a review round.
- `app/start.bat` (Windows) and `app/start.sh` (macOS, Linux): start the server.
- `reference/snapshot-format.md`: the exact JSON format of a version. Read it before writing a snapshot.
- `examples/demo-paper/`: a two-version demo document.

## Set up

1. Ask the user where the workbench should live, then copy the whole `app/` folder there. Keep it outside any folder that gets published.
2. Check that Node.js 18 or later is installed (`node --version`). The app has no npm dependencies.
3. To show the user how it works, copy `examples/demo-paper/` to `app/papers/demo-paper/`.
4. The user runs `start.bat` or `sh start.sh` and opens http://localhost:3456. Set `PORT` to use another port.

Each document gets its own folder:

```
app/papers/<document-id>/
  paper.json            {"title": "..."}  (optional)
  snapshots/v1.json     one file per version
  snapshots/v2.json
  review_state.json     written by the app
  review_feedback.md    written by the app
```

`<document-id>` may contain only letters, digits, `-` and `_`. The app lists every folder under `papers/` in its left sidebar. The refresh button there picks up new versions without a restart.

## Write a version

1. Read the document. For a later version, start from the previous snapshot and the user's decisions (see below).
2. Convert the text to HTML. Wrap each section in `<section id="sec-..." data-section-name="...">` so the section menu and note labels work.
3. Write each proposed edit as an entry in `diffs` and put a placeholder where it goes in the text. `reference/snapshot-format.md` lists the fields and the placeholder forms.
4. Save it as `snapshots/vN.json` with the next free N. Never overwrite an earlier snapshot.
5. Tell the user the new version is ready and how many edits it has.

Rules for edits:

- Number edits by version: version N uses ids `N00.1`, `N00.2` and so on. Ids must be unique across all versions of a document, because the review state of all versions is in one file.
- Keep each edit small: one sentence or one term. Split a large change into several cards so the user can accept part of it.
- Write the `rationale` in one or two plain sentences that say why the edit helps the reader.
- When one wording change has to happen in several places (a renamed term or section number), use one edit with `places`, so the user decides once.
- Use `catKey` to group cards: `wording`, `reframing`, `pushback` (content questions or points a reviewer would raise), and `purple` for edits that come from the user's own comments or margin notes.
- Do not change text outside the placeholders. Everything Claude changes has to be a card.

## Read the user's decisions

After the user reviews a version, read `review_state.json` in the document folder:

- `statuses[id]` is `approved`, `rejected` or `pending`.
- `comments[id]` is the user's comment on a card. A comment can contain their own rewrite.
- `customNotes` is a list of notes on selected text: `quote`, `section`, `text`.

`review_feedback.md` has the same content as readable markdown. The user can also press Export to copy it.

## Write the next version

1. Start from the previous `manuscriptHtml`.
2. Approved edit: replace the placeholder with `proposed` (or each place's `proposed`, or the `html` block).
3. Rejected edit: replace the placeholder with `original`. If it was a new block with no original, drop it.
4. Pending edit with no comment: carry it over unchanged, with the same id, in the new snapshot.
5. Comment or note: make a new `purple` edit that does what the user asked. Put their words in `userNote` and set `category` to `Your comment on <id>` or `Your note`. If the comment asks a question, answer it in `rationale` and only propose text if the user asked for a change.
6. Add any new edits of Claude's own, numbered for this version.
7. Set `label` to something like `V3 (your V2 decisions applied)`.

Never write to `review_state.json` or `review_feedback.md`. They hold the user's work.
