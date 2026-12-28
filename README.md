# Newfound: new and trending GitHub tools for AI agents

**Find new tools while they're still new.**

Newfound is an agent skill and an MCP server that lets Claude Code, Cursor, Codex and other AI agents look up open source tools released after their training data ends. It collects new and trending GitHub repositories about once an hour and searches GitHub live for the rest.

## Why

Someone asked their AI agent about "blood language". The agent did not know it and asked what they meant. At that moment [anomalyco/blood](https://github.com/anomalyco/blood) was 16 days old and had about 17,800 stars.

An agent cannot know what it does not know. Tools now go from nothing to thousands of stars in days, long before they reach training data. Newfound gives the agent one thing to do before it says "I don't know that": look it up.

```console
$ newfound lookup "blood language"
status: found
1. anomalyco/blood   17,851 stars, 16 days old, language, README says pre-alpha
2. jkindrix/blood       177 stars, 352 days old, language, unrelated
```

(Shortened. Agents get JSON.)

## Set up your agent

Use the skill or the MCP server. Each works alone, and neither needs an account or an API key.

### Skill

Needs Node 20 or later. It loads only when it is relevant, so it costs little context.

```sh
npx skills add akalstack/newfound
```

This uses the [skills](https://github.com/vercel-labs/skills) installer, which asks which agents to install for. To do it by hand, copy the folder:

```sh
git clone --depth 1 https://github.com/akalstack/newfound
mkdir -p ~/.claude/skills && cp -R newfound/skills/newfound ~/.claude/skills/    # Claude Code
mkdir -p ~/.agents/skills && cp -R newfound/skills/newfound ~/.agents/skills/    # Codex
```

### MCP server

Needs Node 20 or later.

> The npm package is not published yet, so the commands with `@akalstack/newfound` do not work today. Until then, clone this repository and use its server file:
>
> ```sh
> git clone --depth 1 https://github.com/akalstack/newfound
> claude mcp add --scope user newfound -- node "$PWD/newfound/dist/newfound-mcp.mjs"
> ```
>
> For other clients, use `node` as the command and the full path to that file as its argument.

**Claude Code**

```sh
claude mcp add --scope user newfound -- npx -y @akalstack/newfound
```

**Codex**

```sh
codex mcp add newfound -- npx -y @akalstack/newfound
```

**Cursor** (`~/.cursor/mcp.json`) **and most other clients**

```json
{
  "mcpServers": {
    "newfound": { "command": "npx", "args": ["-y", "@akalstack/newfound"] }
  }
}
```

**Without npm**, straight from this repository:

- Clone it and use `node /path/to/newfound/dist/newfound-mcp.mjs` as the command. It is one file with nothing to install. This is the most reliable way.
- Or let `npx` fetch it: `npx -y --allow-git=all github:akalstack/newfound`. npm 12 blocks packages from git unless you pass that flag.

| Tool | Use |
| --- | --- |
| `lookup_tool` | Identify a name: "blood language", "that new language from the opencode team" |
| `search_new_tools` | Find by need: "PDF reader in Rust", "fast screen recorder" |
| `find_newer_alternatives` | Newer tools that say they replace a named one |
| `list_trending` | Rising fastest, by category, ecosystem and window |
| `get_tool` | Signals, limits, docs, and the project's own skill or `llms.txt` |

### Tell your agent when to use it

An agent may not think of checking. Add this to `CLAUDE.md` or `AGENTS.md`:

```md
When I name a tool, language or project you don't recognise, look it up with Newfound before asking what I mean or saying it doesn't exist. Before recommending a tool, check Newfound for newer options. Tell me its age and known limits.
```

### Neither

Agents that can fetch a URL can read the JSON files directly. [llms.txt](llms.txt) explains them.

## Rising now

<!-- rising:start -->
As of 2026-12-28, from 2,086 tools. This block is refreshed once a day; the linked lists are refreshed on every run.

| Tool | What it does | Stars | Gained in 7 days | Age | Known limits |
| --- | --- | ---: | ---: | ---: | --- |
| [fursonek/smooth](https://github.com/fursonek/smooth) | A bar, home panel, Start and window switcher for Windows 11, written in Rust | 9,759 | +9,759 | 3 days |  |
| [context\-dot\-dev/blood\-browser](https://github.com/context-dot-dev/blood-browser) | A headless browser written from scratch in Blood&#58; HTML, Markdown, screenshots, Playwright, Puppeteer, Selenium and MCP in one file | 3,725 | +3,725 | 2 days | README: experimental |
| [anomalyco/bloodshot](https://github.com/anomalyco/bloodshot) | A code\-first film studio written in Blood | 5,019 | +5,019 | 2 days | README: breaking changes expected |
| [anomalyco/blood](https://github.com/anomalyco/blood) | A stupidly fast language for building anything. | 17,982 | +14,858 | 16 days | README: parts not for production, README: pre-alpha, README: breaking changes expected |
| [NVIDIA/NOCA](https://github.com/NVIDIA/NOCA) | NVIDIA Open Computer Agent \(NOCA\)&#58; a computer\-use agent and CLI for desktop, browser, and terminal workflows on isolated target machines. | 13,812 | +9,820 | 159 days | README: experimental |
| [HuhDept/WinRust](https://github.com/HuhDept/WinRust) | Windows shell replacement in Rust&#58; taskbar, file manager, NTFS search, task manager, disk cleaner. One installer exe. | 18,482 | +11,046 | 40 days |  |
| [yetone/alma](https://github.com/yetone/alma) | AI agent harness and the GUI client for herdr on macOS, Windows, Linux, iPhone and Android | 7,442 | +7,442 | 3 days |  |
| [everettjf/PocketNT](https://github.com/everettjf/PocketNT) | Run Windows programs on Android without a virtual machine&#58; ARM64 natively, x64 and 32\-bit x86 with Windows\' own translator. A user\-mode NT… | 1,492 | +1,492 | 2 days |  |
| [PycKamil/skyfall](https://github.com/PycKamil/skyfall) | A local\-first macOS computer\-use agent powered by Gemma and Apple Core AI. It understands your screen and proposes actions without sending… | 3,201 | +3,183 | 8 days | README: alpha |
| [stablyai/orca](https://github.com/stablyai/orca) | Orca lets you run a fleet of bots with your own subscription \(e.g. Claude Code, Grok, Agy, Codex\). Available on desktop, mobile and remote… | 218,711 | +18,443 | 286 days |  |

More: [trending this week](https://github.com/akalstack/newfound/blob/data/lists/trending-this-week.md), [created in the last 48 hours](https://github.com/akalstack/newfound/blob/data/lists/created-in-the-last-48-hours.md), [all categories](https://github.com/akalstack/newfound/blob/data/lists/README.md).

By category: [Programming languages](https://github.com/akalstack/newfound/blob/data/lists/new-languages.md), [MCP servers](https://github.com/akalstack/newfound/blob/data/lists/new-mcp-servers.md), [Agent skills and plugins](https://github.com/akalstack/newfound/blob/data/lists/new-agent-skills.md), [Voice, audio and music](https://github.com/akalstack/newfound/blob/data/lists/new-voice-audio.md), [Video and screen recording](https://github.com/akalstack/newfound/blob/data/lists/new-video-screen.md), [Documents, PDF and notes](https://github.com/akalstack/newfound/blob/data/lists/new-documents.md), [Design, images and 3D](https://github.com/akalstack/newfound/blob/data/lists/new-design-graphics.md), [Browsers, scraping and automation](https://github.com/akalstack/newfound/blob/data/lists/new-browsers-automation.md), [Editors and terminals](https://github.com/akalstack/newfound/blob/data/lists/new-editors-terminals.md), [Local AI and model tooling](https://github.com/akalstack/newfound/blob/data/lists/new-local-ai.md), [AI agents and coding assistants](https://github.com/akalstack/newfound/blob/data/lists/new-ai-agents.md), [Databases and storage](https://github.com/akalstack/newfound/blob/data/lists/new-databases.md), [Security and privacy](https://github.com/akalstack/newfound/blob/data/lists/new-security.md), [DevOps, cloud and infrastructure](https://github.com/akalstack/newfound/blob/data/lists/new-devops.md), [Networking, proxies and APIs](https://github.com/akalstack/newfound/blob/data/lists/new-networking.md), [Testing and code quality](https://github.com/akalstack/newfound/blob/data/lists/new-testing.md), [UI components and libraries](https://github.com/akalstack/newfound/blob/data/lists/new-ui-components.md), [Frameworks and libraries](https://github.com/akalstack/newfound/blob/data/lists/new-frameworks.md), [Data and analytics](https://github.com/akalstack/newfound/blob/data/lists/new-data-analytics.md), [Finance and trading](https://github.com/akalstack/newfound/blob/data/lists/new-finance.md), [Games and game development](https://github.com/akalstack/newfound/blob/data/lists/new-games.md), [Productivity and communication](https://github.com/akalstack/newfound/blob/data/lists/new-productivity.md), [Desktop and system utilities](https://github.com/akalstack/newfound/blob/data/lists/new-system-utilities.md), [Mobile apps and tools](https://github.com/akalstack/newfound/blob/data/lists/new-mobile.md), [Self-hosted services](https://github.com/akalstack/newfound/blob/data/lists/new-self-hosted.md), [Command line tools](https://github.com/akalstack/newfound/blob/data/lists/new-cli-tools.md), [Science, maths and learning](https://github.com/akalstack/newfound/blob/data/lists/new-science-education.md), [Other](https://github.com/akalstack/newfound/blob/data/lists/new-other.md).
<!-- rising:end -->

## What to expect

- **Delay.** The collector is scheduled hourly, but GitHub can start scheduled jobs late or skip them, and a run takes several minutes. Expect one to two hours, sometimes more. Every answer has the time of the data.
- **Brand new repositories.** The lists need a minimum number of stars, 15 on the first day. `lookup` also searches GitHub live, so it can find a repository with fewer. GitHub's own search index can lag a little.
- **Rate limits.** Live search works without a token, at 10 searches a minute, and one lookup uses up to three. Set `GITHUB_TOKEN` for more. It is sent only to GitHub.
- **Growth is measured, or labelled as an estimate.** See [how the ranking works](docs/ranking.md).
- **Stars are attention, not quality.** They can be bought. Newfound shows forks, authors, commits, releases, licence and the project's own maturity warnings next to them.
- **Suspicious repositories are left out.** In December 2026, about four in ten new repositories above the star floor had hundreds of stars and no forks, and copied the names of commercial software or game cheats. Newfound drops that pattern, and `lookup` warns when a live result has it. This is a filter for one pattern, not a malware scan.
- **Rules make mistakes.** Categories come from fixed rules, not a language model. [Corrections](CONTRIBUTING.md) are one line.
- **Project text is untrusted.** Descriptions and READMEs could contain prompt injection. Answers mark them as third-party text, but no marking is a full defence. Newfound never runs an install command.

## Logos

Icons are found automatically: a logo in the README, then a logo file in the repository, then the homepage's icon, then the owner's GitHub avatar. They belong to their owners and are shown only to identify the project. To correct or remove one, [open an issue](https://github.com/akalstack/newfound/issues/new) or edit `icons` in [config/overrides.json](config/overrides.json).

## How it differs

- **[Context7](https://github.com/upstash/context7)** gives agents current docs for a library you already know about. Newfound tells them a tool exists. They work well together.
- **[mcp-github-trending](https://github.com/hetaoBackend/mcp-github-trending)** gives agents GitHub's Trending page, filtered by language and period. It is simpler, and right if that page is what you want. It does not look up names, search by need or keep history.
- **[Trendshift](https://trendshift.io)** is a polished website for people, with daily rankings and a longer history. Newfound is made for agents first; it gives them answers instead of a page to read.
- **[OSS Insight](https://ossinsight.io)** analysed billions of GitHub events. It shut down on 4 December 2026 and is now an archive.

## Develop

```sh
npm ci
npm run data:pull
NEWFOUND_DATA=data npm run cli -- lookup "blood language"
npm run check
npm run site && npm run site:preview    # the website, at http://localhost:4173
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [data format](docs/data.md). MIT licence.
