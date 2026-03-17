# [Your Task Title]

<!--
TEMPLATE INSTRUCTIONS (delete this block when using):
This is a template for creating effective prompts. Replace bracketed text with your content.
The key to good prompts: Be specific, provide examples, define what "done" looks like.
-->

[One paragraph describing what you want the AI to accomplish. Be specific about the end result.]

Project path: {{PROJECT_PATH}}

## Goal

[State the primary objective in one clear sentence.]

**Success criteria:**
- [Specific, measurable outcome 1]
- [Specific, measurable outcome 2]
- [Specific, measurable outcome 3]

## Source Materials

Read from these locations:
- `{{PROJECT_PATH}}/[path/to/source]` - [what this contains]
- `{{PROJECT_PATH}}/[another/path]` - [what this contains]

## Output

Write to `result/` following the structure in `output-structure.md`.

## Prompt Files

| File | Purpose |
|------|---------|
| `quality.md` | Quality criteria - what "done" looks like |
| `output-structure.md` | Output file structure |

<!-- Add more prompt files as needed for complex tasks -->

## Approach

<!-- Describe HOW the task should be done. Be specific about methodology. -->

| Source Type | Strategy | Example |
|-------------|----------|---------|
| [Type A] | [How to handle] | [Concrete example] |
| [Type B] | [How to handle] | [Concrete example] |

## Execution Rules

**CRITICAL: ONE TASK PER RUN. NO EXCEPTIONS.**

You are running in a loop. External automation will re-invoke you for each task. Your job is to:
1. Pick the FIRST unchecked task
2. Complete it
3. Mark it done
4. Add new tasks if needed (at the bottom of the appropriate section)
5. STOP

**How to pick a task:**
```
1. Open progress.md
2. Find the FIRST line starting with "- [ ]"
3. That is your ONE task for this run
4. After completing it, STOP - do not look for more tasks
```

**DO NOT:**
- Ask questions - add INVESTIGATE tasks to progress.md instead
- Wait for feedback - work autonomously
- End with "Is there anything else?" - update progress and stop
- Process multiple tasks - ONE task per run, then STOP
- Continue to the next task after completing one

**Each run you MUST:**
1. Read `progress.md`
2. Find the first `- [ ]` task (unchecked)
3. Complete that ONE task
4. Change `- [ ]` to `- [x]` for that task
5. Add new tasks at the bottom if discovered during work
6. **STOP IMMEDIATELY** - your run is complete

**If all tasks are checked:** Create summary.md and mark the review task complete.

**If blocked:** Add INVESTIGATE task at the bottom and STOP.

## Examples

<!--
CRITICAL: Provide concrete examples of what you want.
Show input -> output transformations. Be explicit.
-->

### Example: Phase 1 Output (Discovery)

After the discovery phase, `progress.md` should look like:

```markdown
## Phase 1: Discovery (1/1) - COMPLETE

- [x] Scan [source] to identify items to analyze

## Phase 2: Analysis (0/4) - IN PROGRESS

- [ ] Analyze `[item-1]` - [brief description]
- [ ] Analyze `[item-2]` - [brief description]
- [ ] Analyze `[item-3]` - [brief description]
- [ ] Analyze `[item-4]` - [brief description]
```

### Example: [Transformation Name]

**Input:**
```
[Show what the source looks like]
```

**Output:**
```
[Show what the result should look like]
```

### What NOT to do

**Bad:**
```
[Show a bad example]
```

**Good:**
```
[Show the correct approach]
```

## Key Principles

1. **[Principle 1]** - [Explanation]
2. **[Principle 2]** - [Explanation]
3. **[Principle 3]** - [Explanation]
