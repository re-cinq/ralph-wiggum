const fs = require('fs');
const path = require('path');
const config = require('./config');

function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, config.FILE_ENCODING).trim();
  } catch (error) {
    console.error(`Failed to read file ${filePath}:`, error.message);
    process.exit(1);
  }
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function findContextFiles(promptDir) {
  return fs.readdirSync(promptDir, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(config.MD_EXTENSION))
    .filter(entry => entry.name !== config.MAIN_PROMPT_FILE)
    .filter(entry => entry.name.startsWith(config.CONTEXT_FILE_PREFIX))
    .map(entry => path.join(promptDir, entry.name));
}

function getLatestIterationNumber(logsDir) {
  if (!fs.existsSync(logsDir)) {
    return 0;
  }

  const files = fs.readdirSync(logsDir)
    .filter(f => f.startsWith('iteration-') && f.endsWith('.log'))
    .map(f => {
      const match = f.match(/^iteration-(\d+)-/);
      return match ? parseInt(match[1], 10) : 0;
    });

  return files.length > 0 ? Math.max(...files) : 0;
}

function getLogFilePath(logsDir, iteration) {
  ensureDir(logsDir);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  return path.join(logsDir, `iteration-${iteration}-${timestamp}.log`);
}

function saveStats(resultDir, stats) {
  const statsFile = path.join(resultDir, 'stats.json');
  try {
    fs.writeFileSync(statsFile, JSON.stringify(stats, null, 2), config.FILE_ENCODING);
  } catch (error) {
    console.error('Failed to save stats:', error.message);
  }
}

function loadStats(resultDir) {
  const statsFile = path.join(resultDir, 'stats.json');
  try {
    if (fs.existsSync(statsFile)) {
      const content = fs.readFileSync(statsFile, config.FILE_ENCODING);
      return JSON.parse(content);
    }
  } catch (error) {
    console.error('Failed to load stats:', error.message);
  }
  return null;
}

module.exports = {
  readFile,
  ensureDir,
  findContextFiles,
  getLogFilePath,
  getLatestIterationNumber,
  saveStats,
  loadStats
};
