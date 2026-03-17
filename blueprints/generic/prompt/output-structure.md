# Output Structure

<!--
TEMPLATE INSTRUCTIONS (delete this block when using):
Define the exact folder structure and file naming for output.
Be specific - the AI will create exactly what you specify here.
-->

```
result/
├── progress.md                 # Task tracking (auto-updated each run)
├── logs/                       # Run logs (auto-generated)
│
├── [section-name]/
│   ├── [file-1].md
│   └── [file-2].md
│
├── [another-section]/
│   └── [file].md
│
└── summary.md                  # Final summary (created when all tasks complete)
```

## progress.md Format

Use this format for tracking phases and tasks:

```markdown
## Phase 1: [Phase Name] (X/Y) - [STATUS]

- [x] Completed task
- [ ] Pending task
- [ ] Another pending task

## Phase 2: [Phase Name] (X/Y) - [STATUS]

- [ ] Task discovered during Phase 1
- [ ] Another task
```

**Status values:** `IN PROGRESS`, `COMPLETE`, `BLOCKED`

**Completion counts:** `(completed/total)` - update as tasks complete

## File Descriptions

| File | Purpose |
|------|---------|
| `[section]/[file].md` | [What this file documents] |
| `[section]/[file].md` | [What this file documents] |

## Document Template

Each output file should follow this structure:

```markdown
# [Topic Title]

## Overview
[Brief description of what this covers]

## [Main Section]
[Content with specific details, not placeholders]

## Examples
[Working code examples]

## Related
- Links to related documents
```

## Guidelines

### One Purpose Per Document
Each file answers ONE question. Don't mix unrelated topics.

### No Duplication
Information should exist in exactly one place. Reference other docs instead of copying.

### Concrete Over Abstract
- Include actual values, not descriptions of values
- Show real examples, not hypothetical ones
- Provide working code, not pseudocode
