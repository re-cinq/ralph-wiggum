# Quality Criteria

## The Quality Test

**Can someone unfamiliar with the project gain useful insights from this report?**

A viewer should be able to:
1. Understand the project's scale and structure at a glance
2. Identify architectural patterns and key components
3. Find potential areas of concern or interest

---

## Checklist

### Data Accuracy
- [ ] All numbers come from actual project analysis (not placeholders)
- [ ] File counts match real file counts
- [ ] Component/module names are real names from the codebase
- [ ] Statistics are calculated, not estimated

### Visual Quality
- [ ] Theme toggle works (light/dark mode)
- [ ] All cards have working links to detail pages
- [ ] Charts render correctly with real data
- [ ] No broken images or missing SVGs
- [ ] Responsive layout works on mobile

### Content Relevance
- [ ] Visualizations are relevant to the project type
- [ ] No empty or placeholder sections
- [ ] Each page provides genuine insight
- [ ] Statistics in hero section are meaningful

### Technical Completeness
- [ ] index.html exists and links to all visualizations
- [ ] styles.css is present and complete
- [ ] theme.js is present and working
- [ ] All visualization pages load without errors
- [ ] No console errors in browser

---

## Good vs Bad Examples

### Statistics

**Bad:**
```html
<div class="stat-value">XX</div>
<div class="stat-label">Files</div>
```

**Good:**
```html
<div class="stat-value">247</div>
<div class="stat-label">Source Files</div>
```

### Chart Data

**Bad:**
```javascript
const data = {
    labels: ['Category 1', 'Category 2', 'Category 3'],
    values: [10, 20, 30]
};
```

**Good:**
```javascript
const data = {
    labels: ['components/', 'utils/', 'hooks/', 'services/', 'types/'],
    values: [45, 23, 12, 18, 8]
};
```

### Descriptions

**Bad:**
```html
<div class="viz-desc">This visualization shows the project structure.</div>
```

**Good:**
```html
<div class="viz-desc">Treemap of 106 React components organized by feature domain, with size indicating lines of code.</div>
```

---

## Verification Process

Before marking a visualization complete:

1. **Open the HTML file in a browser** - Does it render without errors?
2. **Check the data** - Are values real numbers from the project?
3. **Test theme toggle** - Does light/dark mode work?
4. **Click all links** - Do they navigate correctly?
5. **Review mobile view** - Is it responsive?

## What Makes a Report Valuable

### Useful Insights
- Shows non-obvious patterns (not just file counts)
- Highlights potential issues or technical debt
- Reveals architectural decisions
- Provides context for the numbers

### Project-Specific Content
- Uses actual module/component names
- References real file paths
- Reflects the project's technology stack
- Addresses project-specific concerns

### Professional Presentation
- Consistent styling across all pages
- Clear hierarchy of information
- Meaningful color usage (not random)
- Appropriate chart types for each data type
