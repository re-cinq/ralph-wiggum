const fs = require('fs');
const path = require('path');

/**
 * Parse the latest iteration log file
 * @param {string} logsDir - Directory containing log files
 * @returns {Object|null} Parsed result or null if no logs found
 */
function parseLatestLog(logsDir) {
  try {
    if (!fs.existsSync(logsDir)) return null;

    const files = fs.readdirSync(logsDir)
      .filter(f => f.startsWith('iteration-') && f.endsWith('.log'))
      .map(f => ({
        name: f,
        mtime: fs.statSync(path.join(logsDir, f)).mtime.getTime()
      }))
      .sort((a, b) => b.mtime - a.mtime);

    if (files.length === 0) return null;

    const latestLog = path.join(logsDir, files[0].name);
    const content = fs.readFileSync(latestLog, 'utf8');

    return parseLogContent(content);
  } catch (e) {
    return null;
  }
}

/**
 * Parse log file content
 * @param {string} content - Log file content
 * @returns {Object} Parsed result
 */
function parseLogContent(content) {
  let resultText = 'No result';
  let isError = false;
  let cost = '';

  const lines = content.split('\n');

  // Try to parse JSON from the first line
  try {
    const data = JSON.parse(lines[0]);
    resultText = data.result || 'No result';
    isError = data.is_error || false;
    cost = data.total_cost_usd ? `$${data.total_cost_usd.toFixed(4)}` : '';
  } catch (e) {
    // If first line isn't JSON, treat entire content as result text
    resultText = content.substring(0, 200);
    isError = content.toLowerCase().includes('error');
  }

  // If there's additional error text after JSON, append it
  if (lines.length > 1 && lines[1].trim()) {
    const errorLines = lines.slice(1).filter(l => l.trim()).join(' ');
    if (errorLines) {
      resultText = errorLines.substring(0, 200);
      isError = true;
    }
  }

  return {
    text: resultText,
    isError: isError,
    cost: cost
  };
}

/**
 * Count iteration log files
 * @param {string} logsDir - Directory containing log files
 * @returns {number} Number of iteration files
 */
function countIterations(logsDir) {
  try {
    if (!fs.existsSync(logsDir)) return 0;

    return fs.readdirSync(logsDir)
      .filter(f => f.startsWith('iteration-') && f.endsWith('.log'))
      .length;
  } catch (e) {
    return 0;
  }
}

module.exports = { parseLatestLog, parseLogContent, countIterations };
