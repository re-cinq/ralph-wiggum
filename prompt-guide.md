# Prompt Writing Guide for Long Jobs

Rules and patterns for writing effective prompts that run in an infinite loop.

## Core Principles

### 1. No Questions

Claude cannot ask questions in autonomous mode. Design prompts so unknowns are documented instead of blocking.

```markdown
# Bad
Ask the user if they want TypeScript or JavaScript.

# Good
1. **No questions** - Document unknowns in `questions/` folder instead
```

Create dedicated files for unknowns:
- `known-unknowns.md` - Questions you identified
- `unknown-unknowns.md` - Inconsistencies and ambiguities found

### 2. Track Progress

Every iteration must know what's done and what's next. Use a progress file Claude reads at start and updates at end.

```markdown
Progress: `jobs/my-job/progress.md`

## Critical Rules
3. **Track progress** - Update progress.md after each section
```

Progress file format:
```markdown
## Completed
- [x] Task A
- [x] Task B

## In Progress
- [ ] Task C (50%)

## Not Started
- [ ] Task D

## Statistics
- Items done: 10/50

## Last Updated
2024-01-15 14:30
```

### 3. Keep Main Prompt Small

Main prompt should be <50 lines. Move details to context files.

```markdown
## Context Files
- `checklist.md` - Execution steps, quality checklist
- `output-structure.md` - Output folder structure
- `formats/*.md` - Format examples
```

### 4. Define Clear Execution Steps

Numbered steps Claude can work through across iterations:

```markdown
## Execution Steps

1. **Initialize** - Create folder structure and progress.md
2. **Phase A** - Do first category of work
3. **Phase B** - Do second category of work
...
12. **Review** - Check completeness
```

### 5. Set File Size Limits

Prevent context overflow by limiting output file sizes:

```markdown
2. **File limit** - Max 300 lines per file, refactor if exceeded
```

### 6. Define What to Skip/Include

Be explicit about scope:

```markdown
## What to Skip
- `node_modules/`, `build/`, `dist/`
- Generated files
- Lock files

## What to Include
- All source files in `src/`
- All tests
- All configurations
```

### 7. Quality Checklist

Define completion criteria as checkboxes:

```markdown
## Quality Checklist

- [ ] Can an AI do X from the output?
- [ ] Is all data captured?
- [ ] Are all files under size limit?
- [ ] Is progress.md accurate?
```

### 8. Use Placeholders

Use `{{PROJECT_PATH}}` for dynamic paths:

```markdown
Project path: {{PROJECT_PATH}}
Output: `jobs/my-job/result/`
```

### 9. Provide Format Examples

Show exactly what output should look like in separate format files:

```
formats/
├── output-type-a.md   # Example of output type A
├── output-type-b.md   # Example of output type B
└── progress.md        # Progress file format
```

### 10. End with Clear Call to Action

```markdown
Begin now. Document unknowns instead of asking questions.
```

## Prompt Structure Template

```markdown
# Job Title

One-line description of the task.

Project path: {{PROJECT_PATH}}
Output: `jobs/my-job/result/`
Progress: `jobs/my-job/progress.md`

## Critical Rules

1. **No questions** - Document unknowns in questions/ folder
2. **File limit** - Max N lines per file
3. **Track progress** - Update progress.md after each section
4. [Job-specific rules...]

## Context Files

- `checklist.md` - Execution steps and quality checklist
- `formats/*.md` - Output format examples

Begin now. Document unknowns instead of asking questions.
```

## Checklist File Template

```markdown
# Execution & Checklist

## Execution Steps

1. **Initialize** - Create folder structure and progress.md
2. **Step A** - Description
3. **Step B** - Description
...
N. **Review** - Check completeness

## What to Skip

- [Items to ignore]

## What to Include

- [Items to process]

## Quality Checklist

- [ ] Completion criterion 1
- [ ] Completion criterion 2
```

## Anti-Patterns

| Don't | Do Instead |
|-------|------------|
| Ask clarifying questions | Document in unknowns file |
| Put everything in main.md | Split into context files |
| Vague completion criteria | Specific checkboxes |
| No progress tracking | Read/write progress.md each iteration |
| Unlimited output files | Set line limits, auto-refactor |
| Assume single session | Design for multiple iterations |
