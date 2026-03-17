const fs = require('fs');
const path = require('path');
const config = require('./config');
const { ensureDir } = require('./file-utils');

const BLUEPRINTS_DIR = path.join(path.dirname(__dirname), 'blueprints');

function copyDirRecursive(src, dest, projectPath = null) {
  ensureDir(dest);
  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, projectPath);
    } else {
      if (projectPath && entry.name.endsWith('.md')) {
        // Replace {{PROJECT_PATH}} placeholder in markdown files
        let content = fs.readFileSync(srcPath, config.FILE_ENCODING);
        content = content.replace(/\{\{PROJECT_PATH\}\}/g, projectPath);
        fs.writeFileSync(destPath, content, config.FILE_ENCODING);
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }
}

function getJobPath(jobName) {
  return path.join(config.JOBS_DIR, jobName);
}

function validateJob(jobName) {
  const jobPath = getJobPath(jobName);

  if (!fs.existsSync(jobPath)) {
    console.error(`Job "${jobName}" not found at ${jobPath}`);
    process.exit(1);
  }

  const promptDir = path.join(jobPath, config.PROMPT_DIR);
  const mainPrompt = path.join(promptDir, config.MAIN_PROMPT_FILE);
  const projectFile = path.join(jobPath, config.PROJECT_FILE);

  if (!fs.existsSync(mainPrompt)) {
    console.error(`Main prompt not found: ${mainPrompt}`);
    process.exit(1);
  }

  if (!fs.existsSync(projectFile)) {
    console.error(`Project file not found: ${projectFile}`);
    process.exit(1);
  }

  return {
    jobPath,
    promptDir,
    mainPrompt,
    projectFile,
    resultDir: path.join(jobPath, config.RESULT_DIR)
  };
}

function createJob(jobName, blueprintName = null, projectPath = null) {
  const jobPath = getJobPath(jobName);

  if (fs.existsSync(jobPath)) {
    console.error(`Job "${jobName}" already exists at ${jobPath}`);
    process.exit(1);
  }

  if (blueprintName) {
    const blueprintPath = path.join(BLUEPRINTS_DIR, blueprintName);

    if (!fs.existsSync(blueprintPath)) {
      console.error(`Blueprint "${blueprintName}" not found at ${blueprintPath}`);
      listBlueprints();
      process.exit(1);
    }

    copyDirRecursive(blueprintPath, jobPath, projectPath);

    // Update project.md with actual path if provided
    if (projectPath) {
      const projectFile = path.join(jobPath, config.PROJECT_FILE);
      fs.writeFileSync(projectFile, projectPath + '\n', config.FILE_ENCODING);
    }

    console.log(`Created job "${jobName}" from blueprint "${blueprintName}"`);
    if (!projectPath) {
      console.log(`\nEdit project.md to set your project path.`);
    } else {
      console.log(`Project path: ${projectPath}`);
    }
    return;
  }

  const promptDir = path.join(jobPath, config.PROMPT_DIR);
  const resultDir = path.join(jobPath, config.RESULT_DIR);
  const logsDir = path.join(resultDir, config.LOGS_DIR);

  ensureDir(promptDir);
  ensureDir(logsDir);

  const mainPromptContent = `# Main Prompt

Your task instructions go here.

Project path: {{PROJECT_PATH}}

## Instructions

1. First step
2. Second step
3. Third step
`;

  const projectContent = `# Project path or git URL
# Examples:
#   /absolute/path/to/project
#   ../relative/path
#   https://github.com/user/repo
#   https://github.com/user/repo#subfolder

../my-project
`;

  const contextContent = `# Context File

Additional context for the prompt goes here.
This file is optional and can be deleted.

Project: {{PROJECT_PATH}}
`;

  fs.writeFileSync(
    path.join(promptDir, config.MAIN_PROMPT_FILE),
    mainPromptContent,
    config.FILE_ENCODING
  );

  fs.writeFileSync(
    path.join(jobPath, config.PROJECT_FILE),
    projectContent,
    config.FILE_ENCODING
  );

  fs.writeFileSync(
    path.join(promptDir, `${config.CONTEXT_FILE_PREFIX}example.md`),
    contextContent,
    config.FILE_ENCODING
  );

  console.log(`Created job "${jobName}" at ${jobPath}`);
  console.log(`\nStructure:`);
  console.log(`  ${jobName}/`);
  console.log(`    project.md          - Project path or git URL`);
  console.log(`    prompt/`);
  console.log(`      main.md           - Main prompt`);
  console.log(`      context-*.md      - Optional context files`);
  console.log(`    result/`);
  console.log(`      logs/             - Iteration logs`);
}

function getBlueprints() {
  if (!fs.existsSync(BLUEPRINTS_DIR)) {
    return [];
  }
  return fs.readdirSync(BLUEPRINTS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);
}

function listBlueprints() {
  const blueprints = getBlueprints();

  if (blueprints.length === 0) {
    console.log('No blueprints found. Create blueprints/ directory with template jobs.');
  } else {
    console.log('Available blueprints:');
    blueprints.forEach(bp => console.log(`  - ${bp}`));
  }
}

function listJobs() {
  ensureDir(config.JOBS_DIR);

  const jobs = fs.readdirSync(config.JOBS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name);

  if (jobs.length === 0) {
    console.log('No jobs found.');
  } else {
    console.log('Available jobs:');
    jobs.forEach(job => console.log(`  - ${job}`));
  }
}

module.exports = {
  getJobPath,
  validateJob,
  createJob,
  listJobs,
  listBlueprints,
  getBlueprints
};
