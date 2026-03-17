const fs = require('fs');
const path = require('path');

/**
 * Count markdown checkboxes in a file or directory
 * @param {string} filePath - Path to file or directory
 * @returns {{ checked: number, unchecked: number, total: number, percentage: number }}
 */
function countCheckboxes(filePath) {
  let checked = 0;
  let unchecked = 0;

  function processFile(file) {
    if (!file.endsWith('.md')) return;
    // Only count checkboxes from files with "progress" in their name
    const fileName = path.basename(file).toLowerCase();
    if (!fileName.includes('progress')) return;

    try {
      const content = fs.readFileSync(file, 'utf8');
      // Only match actual checkbox lines starting with - [ ] or - [x]
      // This excludes mentions of [ ] in code blocks or explanatory text
      const checkedMatches = content.match(/^-\s*\[x\]/gim);
      const uncheckedMatches = content.match(/^-\s*\[ \]/gm);

      if (checkedMatches) checked += checkedMatches.length;
      if (uncheckedMatches) unchecked += uncheckedMatches.length;
    } catch (e) {
      // Ignore read errors
    }
  }

  function processDirectory(dir) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        // Skip node_modules, .git, stats.json, prompt (examples)
        if (entry.name === 'node_modules' ||
            entry.name === '.git' ||
            entry.name === 'stats.json' ||
            entry.name === 'prompt') {
          continue;
        }

        if (entry.isDirectory()) {
          processDirectory(fullPath);
        } else if (entry.isFile()) {
          processFile(fullPath);
        }
      }
    } catch (e) {
      // Ignore directory read errors
    }
  }

  try {
    const stats = fs.statSync(filePath);

    if (stats.isFile()) {
      processFile(filePath);
    } else if (stats.isDirectory()) {
      processDirectory(filePath);
    }
  } catch (e) {
    // Path doesn't exist or can't be accessed
  }

  const total = checked + unchecked;
  const percentage = total > 0 ? Math.round((checked / total) * 100) : 0;

  return { checked, unchecked, total, percentage };
}

/**
 * Extract checkbox items with their text from a file or directory
 * @param {string} filePath - Path to file or directory
 * @returns {{ checked: Array<{text: string, file: string}>, unchecked: Array<{text: string, file: string}> }}
 */
function getCheckboxItems(filePath) {
  const checked = [];
  const unchecked = [];

  function processFile(file) {
    if (!file.endsWith('.md')) return;
    // Only count checkboxes from files with "progress" in their name
    const fileName = path.basename(file).toLowerCase();
    if (!fileName.includes('progress')) return;

    try {
      const content = fs.readFileSync(file, 'utf8');
      const lines = content.split('\n');
      const fileLabel = path.basename(file, '.md');

      for (const line of lines) {
        const checkedMatch = line.match(/^-\s*\[x\]\s*(.+)/i);
        const uncheckedMatch = line.match(/^-\s*\[ \]\s*(.+)/);

        if (checkedMatch) {
          checked.push({ text: checkedMatch[1].trim(), file: fileLabel });
        } else if (uncheckedMatch) {
          unchecked.push({ text: uncheckedMatch[1].trim(), file: fileLabel });
        }
      }
    } catch (e) {
      // Ignore read errors
    }
  }

  function processDirectory(dir) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.name === 'node_modules' ||
            entry.name === '.git' ||
            entry.name === 'stats.json' ||
            entry.name === 'logs' ||
            entry.name === 'prompt') {
          continue;
        }

        if (entry.isDirectory()) {
          processDirectory(fullPath);
        } else if (entry.isFile()) {
          processFile(fullPath);
        }
      }
    } catch (e) {
      // Ignore directory read errors
    }
  }

  try {
    const stats = fs.statSync(filePath);

    if (stats.isFile()) {
      processFile(filePath);
    } else if (stats.isDirectory()) {
      processDirectory(filePath);
    }
  } catch (e) {
    // Path doesn't exist or can't be accessed
  }

  return { checked, unchecked };
}

module.exports = { countCheckboxes, getCheckboxItems };
