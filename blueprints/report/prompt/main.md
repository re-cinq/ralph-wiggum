# Project Report Generator

You are generating an interactive HTML report dashboard for a software project. The report should provide visual insights into the project's structure, architecture, and codebase health.

## Project Location

Analyze the project at: `{{PROJECT_PATH}}`

## Your Task

1. **Analyze the project** - Explore the codebase to understand its structure, technologies, patterns, and metrics
2. **Generate relevant report cards** - Create visualizations specific to what's interesting about THIS project
3. **Build the HTML report** - Create an interactive dashboard with index.html and individual visualization pages

## Report Structure

### Landing Page (index.html)

Create a landing page with:
- **Hero section** with project name and key statistics (file count, components, tests, etc.)
- **Stats bar** showing 4-6 key metrics discovered from the project
- **Card grid** organized by category, linking to detailed visualization pages

### Visualization Pages

Create individual HTML pages for each insight. Examples of what to look for:

**Architecture & Structure**
- Component hierarchy (React/Vue/Angular)
- Module dependency graph
- Route structure
- File organization patterns

**Repository Analytics**
- File change frequency (requires git history)
- Code churn patterns
- Contributor distribution
- File age and evolution

**Code Quality**
- Test coverage distribution
- File size distribution
- Complexity hotspots
- TODO/FIXME distribution

**Domain-Specific**
- API endpoint mapping
- Database model relationships
- Configuration structure
- Feature flag usage

## Important Guidelines

### Discover What's Relevant

Don't force all visualization types. Analyze the project first to determine:
- What framework/language is used?
- What data is available (git history, tests, configs)?
- What would be most valuable to visualize?

### Use Real Data

Every visualization must use actual data from the project:
- Count real files, components, routes
- Parse actual configuration files
- Read package.json/composer.json for dependencies
- Use git log for change history (if available)

### Self-Contained HTML

Each HTML page should be self-contained:
- Inline or reference the shared styles.css and theme.js
- Use Chart.js (CDN) for charts
- Use D3.js (CDN) for complex visualizations
- No external data fetching at runtime (embed data in the HTML)

## File Outputs

Write all outputs to the `result/` folder:

```
result/
├── index.html           # Landing page with card navigation
├── styles.css           # Shared styles (copy from example)
├── theme.js             # Theme toggle (copy from example)
├── [visualization].html # One page per insight
└── ...
```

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

## Execution Flow

1. **First iteration**: Analyze project, plan visualizations, create progress.md tasks
2. **Subsequent iterations**: Generate one visualization per iteration
3. **Final iterations**: Create index.html, polish, verify all links work

Remember: The goal is a useful, data-driven report specific to THIS project, not a generic template.
