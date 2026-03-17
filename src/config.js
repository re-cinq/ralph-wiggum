const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');

module.exports = {
  ROOT_DIR,
  JOBS_DIR: path.join(ROOT_DIR, 'jobs'),

  // Timing
  DURATION_MS: 8 * 60 * 60 * 1000,
  DELAY_MS: 3000,

  // File naming
  FILE_ENCODING: 'utf8',
  CONTEXT_FILE_PREFIX: 'context-',
  MD_EXTENSION: '.md',
  MAIN_PROMPT_FILE: 'main.md',
  PROJECT_FILE: 'project.md',

  // Directories within job
  PROMPT_DIR: 'prompt',
  RESULT_DIR: 'result',
  LOGS_DIR: 'logs',
  REPOS_DIR: '.repos',

  // Template placeholder
  PROJECT_PATH_PLACEHOLDER: /\{\{PROJECT_PATH\}\}/g,

  // Claude CLI
  CLAUDE_COMMAND: 'claude --dangerously-skip-permissions --print',
  CLAUDE_AUTO_APPROVE_VAR: 'CLAUDE_AUTO_APPROVE',
  MAX_BUFFER_SIZE: 10 * 1024 * 1024,

  // Display
  SEPARATOR_WIDTH: 60,
  SUMMARY_WIDTH: 50
};
