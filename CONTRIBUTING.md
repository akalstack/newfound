# Contributing

Most fixes are one line in a JSON file. No code needed.

| You want to | Edit |
| --- | --- |
| Watch a team that ships new tools | [config/watched-orgs.json](config/watched-orgs.json) |
| Add a word or topic to a category, or add a category | [config/categories.json](config/categories.json) |
| Add a language or framework | [config/ecosystems.json](config/ecosystems.json) |
| Make two words find the same tools | [config/synonyms.json](config/synonyms.json) |
| Correct one tool's category, or remove or restore a tool | [config/overrides.json](config/overrides.json) |
| Change which repositories are collected | [config/discovery.json](config/discovery.json) |

In `overrides.json`, keys are `owner/name` in lower case. `exclude` and `include` take a reason, `categories` takes a list of category ids:

```json
{
  "exclude": { "someone/thing": "a course, not a tool" },
  "categories": { "someone/app": ["documents"] }
}
```

If you maintain a tool, please say so in the pull request. Paid placement is not accepted.

## Working on the code

You need Node 22.23 or later.

```sh
npm ci
npm run data:pull     # copies the published data into ./data
NEWFOUND_DATA=data npm run cli -- lookup "blood language"
npm run check         # types, tests and bundles
```

`npm run collect` collects from GitHub into `./data`. It uses `GITHUB_TOKEN` or your `gh` login, and takes several minutes and a few thousand API requests the first time.

`npm run site` builds the website from `./data`, and `npm run site:preview` serves it at http://localhost:4173 with the same security headers as the real one. They allow no inline scripts or styles, so avoid `style` attributes and Astro `client:` directives. In the design, colour only means age: the four steps in `src/site/styles/global.css` go from full colour (today) to the colour of the page (older than a month), in light and dark, and nothing else is coloured. `npx shadcn add <name>` adds a component. Site packages stay in `devDependencies`.

Run `npm run bundle` after changing code or config, and commit `dist/` and `skills/`. They are committed so that people can install from the repository without a build, and CI checks that they match.

| Folder | What it does |
| --- | --- |
| `src/core` | Text rules, ranking, search and lookup, shared by everything |
| `src/collector` | GitHub to `data/` |
| `src/cli`, `src/mcp` | The skill's script and the MCP server |
| `src/site` | `data/` to a static website in `site-dist/`, with Astro, React, Tailwind and [shadcn](https://ui.shadcn.com) components. Browser code is in `src/site/client` |

Repository text is untrusted. Escape it with `escapeMarkdown` in Markdown and let JSX or Astro escape it in pages (never `set:html` or `dangerouslySetInnerHTML`), and keep it under `project_text` in answers.
