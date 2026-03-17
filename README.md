# Ralph Wiggum

Run Claude Code in a loop to execute long-running jobs.

## Why

Some tasks are too large for a single Claude session. Ralph Wiggum runs Claude repeatedly, with each iteration picking up where the last one left off via a shared progress file.

## Features

- Repeatable job runs with shared progress state
- Optional TUI dashboard for live metrics
- Jira upload pipeline for job results

## Requirements

- Node.js 18+
- npm

## Quick Start

```bash
# Run an existing job
./run-loop.js docs

# Create a new job
./run-loop.js --create my-job

# List available jobs
./run-loop.js --list

# Run without TUI (plain console output)
./run-loop.js --no-tui docs
```

## Install

```bash
npm install
```

## How It Works

```
┌─────────────────────────────────────────┐
│           run-loop.js                   │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │  1. Start Claude Code           │   │
│  │  2. Claude reads progress.md    │   │
│  │  3. Claude does work            │   │
│  │  4. Claude updates progress.md  │   │
│  │  5. Claude exits                │   │
│  └─────────────────────────────────┘   │
│              ↓                          │
│         wait, repeat                    │
└─────────────────────────────────────────┘
```

Each iteration Claude:
1. Reads `progress.md` to see what's done
2. Picks next task
3. Does the work
4. Updates `progress.md`
5. Exits (loop restarts it)

## Creating a Job

```
jobs/my-job/
├── project.md      # Target path (or symlink)
├── progress.md     # Shared state between iterations
└── prompt/
    ├── main.md     # Main prompt (entry point)
    └── *.md        # Context files loaded automatically
```

Key elements:
- **progress.md** - Claude reads this at start, updates at end
- **main.md** - Instructions with `{{PROJECT_PATH}}` placeholder
- **Context files** - Split large prompts into smaller files

## Example Job: Frontend Documentation

`jobs/docs/` - Generate exhaustive frontend documentation:

```
jobs/docs/
├── project.md              # Points to frontend codebase
├── progress.md             # Tracks what's documented
├── result/                 # Output files
└── prompt/
    ├── main.md             # Core rules
    ├── checklist.md        # Execution steps
    ├── output-structure.md # Output folder structure
    └── formats/            # Documentation format examples
```

## Tips for Job Design

See [prompt-guide.md](prompt-guide.md) for detailed rules and templates.

## TUI Dashboard

The terminal UI shows real-time metrics:

```
┌─ Job Info ──────────────────┬─ Progress ──────────────────┐
│ Elapsed: 5.2m  Left: 54.8m  │      _,------,              │
│ Tokens: 12,345  Cost: $0.12 │  ~~~~| /\_/\                │
│ Status: Executing Claude... │  ~~~~|( ^ .^)               │
└─────────────────────────────┴─────────────────────────────┘
┌─ Execution Time (s) ────────┬─ Tokens ───────────────────┐
│     ╭──╮    ╭─╮             │   ╭─╮  ╭──╮                 │
│  ╭──╯  ╰────╯ ╰──           │ ──╯ ╰──╯  ╰─               │
└─────────────────────────────┴─────────────────────────────┘
```

### Live Charts

- **Execution Time** - Shows elapsed time per iteration (green = running, yellow = completed)
- **Tokens (Input/Output)** - Shows input (cyan) and output (yellow) tokens per iteration
- **CPU/RAM** - Process resource usage

During execution, charts show:
- Live elapsed time updating every second
- Estimated input token count based on prompt size (~4 chars/token)

## Stop Conditions

- Ctrl+C or 'q' to stop manually
- 100% checkbox completion triggers auto-exit with summary report
- Job-defined completion criteria

## Jira Upload Script

Upload markdown files with Jira frontmatter to Jira as issues.

### Setup

```bash
export JIRA_BASE_URL="https://your-domain.atlassian.net"
export JIRA_EMAIL="your-email@example.com"
export JIRA_API_TOKEN="your-api-token"
```

Get an API token at: https://id.atlassian.com/manage-profile/security/api-tokens

### Usage

```bash
npm run jira:upload
```

The script will:
1. Search for `result/` folders in `./jobs`
2. List them with file counts - you pick one
3. Show a preview of issues to create/update
4. Resolve epic names to Jira keys
5. Generate `jira-import.csv` with wiki markup formatting
6. Ask for confirmation before uploading via API
7. Write `issue_key` and `issue_id` back to each markdown file

You can skip the API upload and use the CSV for manual import in Jira.

### Frontmatter Format

```yaml
---
jira:
  type: Story | Task | Spike
  project: MY Project
  epic: "Epic Name"
  sprint: 1
  labels: [label1, label2]
  story_points: 3
  components: [Frontend, Backend]
  parent: "user-story.md"      # optional - creates sub-task
  blocked_by: ["other-task.md"] # optional - creates Blocks link
  issue_key: MY-PROJECT-123          # added after upload
  issue_id: "10456"             # added after upload
---

# Issue Title

Content becomes the Jira description (converted to wiki format).
```

### Wiki Markup Conversion

Markdown is converted to Jira wiki markup:

| Markdown | Wiki Markup |
|----------|-------------|
| `# Header` | `h1. Header` |
| `**bold**` | `*bold*` |
| `` `code` `` | `{{code}}` |
| `- [ ] task` | `(/) task` |
| `- [x] done` | `(x) done` |
| `- item` | `* item` |
| ` ```lang ` | `{code:lang}` |
| `[text](url)` | `[text\|url]` |
| `> quote` | `{quote}quote{quote}` |

### Re-running

Files with existing `issue_key` will be updated instead of duplicated.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and PR guidelines.

## Code of Conduct

See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Security

See [SECURITY.md](SECURITY.md) for reporting guidelines.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT licensed. See [LICENSE](LICENSE).
