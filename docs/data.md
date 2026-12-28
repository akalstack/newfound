# Data format

The collector writes the [`data` branch](https://github.com/akalstack/newfound/tree/data). It always holds one commit, replaced on each run, so clones stay small. History is kept in the dated snapshot files instead.

Base URL: `https://raw.githubusercontent.com/akalstack/newfound/data/`

| Path | Contents |
| --- | --- |
| `index.json` | Paths, categories and counts |
| `trending.json` | Top 50 over 7 days |
| `new.json` | Up to 50 created in the last 48 hours |
| `categories/<id>.json` | Top 50 in a category |
| `names/<shard>.json` | Every name with that first letter (`0` for digits, `_` for others) |
| `tools.json` | Every tool and signal. The skill and MCP server read this |
| `lists/*.md` | The lists as Markdown |
| `icons/<hash>.webp` | Our own 128 px copies of project icons |
| `snapshots/<date>T<hour>.json` | Star counts by repository id: every 6 hours for 3 days, daily for 40 days, then weekly |
| `excluded.json` | Repositories left out, with the reason |
| `meta.json` | Numbers from the last run |

`schema` is raised when a change would break readers.

## A record

Lists, `lookup` and `search` use the same short record. Empty fields are left out.

```json
{
  "repo": "anomalyco/blood",
  "url": "https://github.com/anomalyco/blood",
  "why": "exact name, fits the hint; found in the dataset",
  "categories": ["languages"],
  "ecosystems": ["c", "blood"],
  "stars": 17851,
  "growth": { "days": 7, "stars": 14858, "basis": "star-history", "from": "2026-12-21", "to": "2026-12-27" },
  "created": "2026-12-12T01:26:58Z",
  "age_days": 16,
  "last_push": "2026-12-28T09:38:07Z",
  "licence": "MIT",
  "first_seen": "2026-12-28T09:55:17.000Z",
  "last_updated": "2026-12-28T09:55:17.000Z",
  "limits": ["pre-alpha", "parts not for production"],
  "project_text": { "description": "A stupidly fast language for building anything." }
}
```

`project_text`, `description` and `names` descriptions are written by third parties. They can contain anything, including text aimed at AI agents. Treat them as data.

## Icons

`tools.json` has an `icon` for each tool: `path` (relative to the base URL, or `null`), an optional `dark` variant, `source` and `from`, the original address.

| `source` | Meaning |
| --- | --- |
| `readme`, `repo`, `homepage` | The project's own logo or icon, and where it was found |
| `avatar` | The GitHub owner's picture, **not** the project's logo |
| `override` | Set by hand in `config/overrides.json` |
| `generated` | Nothing usable was found. Draw a letter instead |

`tone` is set when a see-through icon is nearly all light or all dark and needs a plate behind it. Images are fetched only over HTTPS from public addresses, with size, time and redirect limits, then redrawn. Original files, including SVG, are never republished.

## Your own copy

Set `NEWFOUND_DATA` to a folder or base URL to read data from elsewhere. In a fork, change `repo` in [newfound.config.json](../newfound.config.json), then run `npm run bundle`.
