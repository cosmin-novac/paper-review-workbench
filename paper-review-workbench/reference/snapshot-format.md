# Snapshot format

A snapshot is one version of a document: `papers/<document-id>/snapshots/vN.json`.

```json
{
  "version": "v2",
  "label": "V2 (your V1 decisions applied)",
  "manuscriptHtml": "<header>...</header><section id=\"sec-intro\" data-section-name=\"Introduction\">...</section>",
  "diffs": [ ... ]
}
```

- `version`: the file name without `.json`. The app sorts versions by it.
- `label`: the text on the version button in the sidebar.
- `manuscriptHtml`: the whole document as HTML, with placeholders for the edits. The app takes the document title from the first `<h1>` unless `paper.json` has a `title`.
- `diffs`: the proposed edits, in the order the cards appear.

## Placeholders in `manuscriptHtml`

| Placeholder | Use |
|---|---|
| `{{DIFF:300.4}}` | An edit inside running text. The app shows `original` until the user approves and turns on Live Preview. |
| `{{DIFF:300.4}}` on its own line, with `html` set | A new or replaced block, such as a paragraph or a table. |
| `{{DIFF:300.4:0}}`, `{{DIFF:300.4:1}}` | Place 0, place 1 and so on of an edit with `places`. |

Ids may contain only digits and dots.

## Fields of an edit

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique across all versions of the document, for example `300.4`. |
| `section` | yes | Section name shown on the card. |
| `category` | yes | Label on the card, for example `Wording` or `Your comment on 200.3`. |
| `catKey` | yes | Filter group: `wording`, `reframing`, `pushback` or `purple`. |
| `original` | yes | Current text, plain. Empty string for new text. |
| `proposed` | yes | New text, plain. |
| `rationale` | yes | One or two sentences on why. |
| `userNote` | no | The user's own words that led to this edit. Shown on the card. |
| `places` | no | List of `{"original", "proposed"}` for an edit that changes several places. `original` and `proposed` then summarise all places, joined with ` … `. |
| `html` | no | HTML of a new block. Makes the placeholder a block. |
| `htmlOriginal` | no | HTML of the block that `html` replaces. Shown when the user rejects the edit. |

## Tracked changes from an earlier draft

To show what changed against an earlier draft (for example the version a co-author sent), wrap text in `<span class="git-del">removed</span>` and `<span class="git-ins">added</span>` inside `manuscriptHtml`. The user sees the marks when they press Git Diff or G.

## Example

See `examples/demo-paper/snapshots/v1.json` for an inline edit, an edit with two places, a new paragraph, and a reframing. `v2.json` shows the next version after the user approved, rejected and commented.
