# Output Structure

All report files go in the `result/` folder.

## Required Files

```
result/
├── progress.md         # Task tracking (auto-updated each run)
├── index.html          # Landing page (create last)
├── styles.css          # Shared styles
├── theme.js            # Theme toggle script
└── [name].html         # Visualization pages
```

## progress.md Format

Use this format for tracking phases and tasks:

```markdown
## Phase 1: Discovery (X/Y) - [STATUS]

- [x] Analyze project structure and plan visualizations

## Phase 2: Visualizations (X/Y) - [STATUS]

- [ ] Create [visualization-1].html
- [ ] Create [visualization-2].html
- [ ] ...

## Phase 3: Finalization (X/Y) - [STATUS]

- [ ] Create index.html
- [ ] Verify all links work
```

**Status values:** `IN PROGRESS`, `COMPLETE`, `BLOCKED`

**Completion counts:** `(completed/total)` - update as tasks complete

## Landing Page Template (index.html)

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>[Project Name] - Report Dashboard</title>
    <script src="theme.js"></script>
    <link rel="stylesheet" href="styles.css">
</head>
<body>
    <button class="theme-toggle" onclick="toggleTheme()">
        <!-- Theme toggle SVG icons -->
    </button>

    <div class="hero">
        <h1 class="logo">[Project Name]</h1>
        <h2>Project Analysis Report</h2>
        <p>[Brief project description]</p>
        <div class="stats-bar">
            <!-- 4-6 key metrics as stat items -->
            <div class="stat">
                <div class="stat-value">[number]</div>
                <div class="stat-label">[label]</div>
            </div>
        </div>
    </div>

    <div class="container">
        <h3 class="section-title">[Category Name]</h3>
        <div class="viz-grid">
            <!-- Visualization cards linking to detail pages -->
            <a href="[page].html" class="viz-card">
                <div class="viz-preview">
                    <svg><!-- Simple icon --></svg>
                </div>
                <div class="viz-content">
                    <div class="viz-title">[Title]</div>
                    <div class="viz-desc">[Description]</div>
                    <div class="viz-tags">
                        <span class="viz-tag">[tag]</span>
                    </div>
                </div>
            </a>
        </div>
    </div>

    <div class="footer">
        <p>Generated from project analysis</p>
    </div>
</body>
</html>
```

## Visualization Page Template

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>[Project] - [Visualization Title]</title>
    <link rel="stylesheet" href="styles.css">
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        /* Page-specific styles */
    </style>
</head>
<body>
    <div class="header">
        <div class="header-left">
            <h1>[Visualization Title]</h1>
            <p>[Brief description of what this shows]</p>
        </div>
        <div class="header-right">
            <button class="theme-toggle" onclick="toggleTheme()">...</button>
            <a href="index.html" class="nav-link">← Back to Index</a>
        </div>
    </div>

    <div class="main-container">
        <!-- Visualization content -->
        <!-- Use Chart.js or D3.js with EMBEDDED data -->
    </div>

    <script src="theme.js"></script>
    <script>
        // Visualization code with embedded data
        const data = [/* actual project data */];
    </script>
</body>
</html>
```

## Card Icon Guidelines

SVG icons in viz-preview must:
- Use `currentColor` only (no hardcoded colors)
- Be 64x64 viewBox
- Use stroke, not fill
- Be simple and recognizable

Example:
```html
<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="1.5">
    <circle cx="32" cy="32" r="20"/>
    <line x1="32" y1="12" x2="32" y2="52"/>
</svg>
```

## Data Embedding

Never fetch data at runtime. Embed it directly:

```javascript
// Good - data embedded in HTML
const fileData = [
    { name: "App.tsx", lines: 245, changes: 89 },
    { name: "utils.ts", lines: 123, changes: 34 }
];

// Bad - fetching external data
fetch('data.json').then(...)
```

## Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Visualization page | kebab-case | `component-tree.html` |
| Section titles | Title Case | `Architecture & Structure` |
| Stat labels | UPPERCASE | `COMPONENTS` |
| Tags | Title Case | `React`, `TypeScript` |
