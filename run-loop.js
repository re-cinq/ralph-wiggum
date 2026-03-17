#!/usr/bin/env node

const path = require('path');
const readline = require('readline');
const config = require('./src/config');
const { readFile, findContextFiles, ensureDir, getLatestIterationNumber } = require('./src/file-utils');
const { parseProjectSpec, setupGitProject } = require('./src/git');
const { executeCommand } = require('./src/executor');
const { validateJob, createJob, listJobs, listBlueprints, getBlueprints } = require('./src/job');
const { BlessedTUI } = require('./src/tui-blessed');

const HELP = `
Usage: run-loop.js [options] <job-name>

Options:
  --create <job-name>   Create a new job (prompts for blueprint and project)
  --list                List available jobs
  --list-blueprints     List available blueprints
  --no-tui              Disable TUI interface (use plain console output)
  --help                Show this help message

Examples:
  run-loop.js my-job           Run the job "my-job" with TUI
  run-loop.js --no-tui my-job  Run without TUI interface
  run-loop.js --create my-job  Create a new job "my-job"
  run-loop.js --list           List all available jobs
`;

function prompt(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function interactiveCreate(jobName) {
  const blueprints = getBlueprints();

  // Select blueprint
  let blueprintName = null;
  if (blueprints.length > 0) {
    console.log('\nAvailable blueprints:');
    blueprints.forEach((bp, i) => console.log(`  ${i + 1}. ${bp}`));
    console.log(`  0. No blueprint (empty job)`);

    const choice = await prompt('\nSelect blueprint [0]: ');
    const num = parseInt(choice) || 0;
    if (num > 0 && num <= blueprints.length) {
      blueprintName = blueprints[num - 1];
    }
  }

  // Get project path
  const projectPath = await prompt('Project path: ');

  if (!projectPath) {
    console.error('Error: Project path is required');
    process.exit(1);
  }

  createJob(jobName, blueprintName, projectPath);
}

let shouldStop = false;
let stats = { startTime: null, iterations: 0, errors: 0 };
let currentDelay = config.DELAY_MS;
const MIN_DELAY = config.DELAY_MS;
const MAX_DELAY = 5 * 60 * 1000; // 5 minutes max
let tui = null;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function printStats() {
  const totalMinutes = ((Date.now() - stats.startTime) / 1000 / 60).toFixed(2);
  const successRate = stats.iterations > 0
    ? (((stats.iterations - stats.errors) / stats.iterations) * 100).toFixed(1)
    : 0;

  console.log('\n' + '='.repeat(config.SUMMARY_WIDTH));
  console.log('Execution Summary:');
  console.log('='.repeat(config.SUMMARY_WIDTH));
  console.log(`Total iterations: ${stats.iterations}`);
  console.log(`Successful: ${stats.iterations - stats.errors}`);
  console.log(`Failed: ${stats.errors}`);
  console.log(`Success rate: ${successRate}%`);
  console.log(`Total time: ${totalMinutes} minutes`);

  if (stats.totalTokens) {
    console.log('='.repeat(config.SUMMARY_WIDTH));
    console.log(`Total input tokens: ${stats.totalTokens.input.toLocaleString()}`);
    console.log(`Total output tokens: ${stats.totalTokens.output.toLocaleString()}`);
    console.log(`Total tokens: ${(stats.totalTokens.input + stats.totalTokens.output).toLocaleString()}`);
    console.log(`Avg execution time: ${(stats.totalExecutionTime / stats.iterations / 1000).toFixed(2)}s per iteration`);
  }

  console.log('='.repeat(config.SUMMARY_WIDTH));
}

function setupSignalHandlers() {
  const handler = (signal) => {
    console.log(`\n\nReceived ${signal}. Stopping gracefully...`);
    shouldStop = true;
    if (tui) {
      tui.destroy();
    }
    printStats();
    process.exit(0);
  };
  process.on('SIGINT', () => handler('SIGINT'));
  process.on('SIGTERM', () => handler('SIGTERM'));
}

async function runJob(jobName, useTui = true) {
  setupSignalHandlers();

  const job = validateJob(jobName);
  ensureDir(job.resultDir);

  const projectSpec = readFile(job.projectFile);
  const projectInfo = parseProjectSpec(projectSpec, job.resultDir);
  setupGitProject(projectInfo, job.resultDir);

  const relativeProjectPath = path.relative(job.resultDir, projectInfo.projectPath);
  const prompt = readFile(job.mainPrompt);
  const contextFiles = findContextFiles(job.promptDir);

  const durationHours = config.DURATION_MS / 1000 / 60 / 60;

  if (useTui) {
    // Initialize Blessed TUI
    tui = new BlessedTUI(jobName, job.resultDir, config.DURATION_MS);
    tui.on('complete', () => {
      shouldStop = true;
    });
    tui.updateStatus('Ready - press START to begin');
    tui.log(`Project: ${projectInfo.type === 'git' ? projectInfo.repoUrl : projectSpec}`);
    tui.log(`Project path: ${relativeProjectPath}`);
    tui.log(`Context files: ${contextFiles.length}`);
    tui.log(`Duration: ${durationHours} hours`);
    tui.log('Press START button or "s" key to begin', 'info');

    // Wait for user to press START
    await new Promise(resolve => {
      tui.on('start', resolve);
    });
    tui.updateStatus('Starting...');
  } else {
    console.log(`\n${'='.repeat(config.SEPARATOR_WIDTH)}`);
    console.log(`Job: ${jobName}`);
    console.log(`Duration: ${durationHours} hours`);
    console.log(`Project: ${projectInfo.type === 'git' ? projectInfo.repoUrl : projectSpec}`);
    console.log(`Project path: ${relativeProjectPath}`);
    console.log(`Result directory: ${job.resultDir}`);
    console.log(`Context files: ${contextFiles.length > 0 ? contextFiles.map(f => path.basename(f)).join(', ') : 'none'}`);
    console.log(`${'='.repeat(config.SEPARATOR_WIDTH)}\n`);
  }

  const promptWithPath = prompt.replace(config.PROJECT_PATH_PLACEHOLDER, relativeProjectPath);
  const contextContents = contextFiles.map(file => {
    const content = readFile(file);
    return content.replace(config.PROJECT_PATH_PLACEHOLDER, relativeProjectPath);
  });

  stats.startTime = Date.now();

  // Get the latest iteration number from existing log files
  const logsDir = path.join(job.resultDir, 'logs');
  ensureDir(logsDir);
  const latestIteration = getLatestIterationNumber(logsDir);

  while (Date.now() - stats.startTime < config.DURATION_MS && !shouldStop) {
    stats.iterations++;
    const currentIteration = latestIteration + stats.iterations;
    const elapsed = ((Date.now() - stats.startTime) / 1000 / 60).toFixed(2);

    if (!useTui) {
      console.log(`\n[Iteration ${currentIteration} - ${elapsed} minutes elapsed]`);
    }

    const result = await executeCommand(
      promptWithPath,
      contextContents,
      currentIteration,
      job.resultDir,
      stats,
      tui
    );

    // Check if TUI requested graceful stop
    if (tui && tui.isStopRequested()) {
      tui.log('Stop requested - exiting now', 'success');
      break;
    }

    // Adaptive delay based on rate limiting or errors
    if (result && (result.rateLimitDetected || result.error)) {
      currentDelay = Math.min(currentDelay * 2, MAX_DELAY);
      if (tui) {
        tui.updateDelay(currentDelay);
        const reason = result.rateLimitDetected ? 'Rate limit' : 'Error';
        tui.log(`${reason} detected - delay increased to ${(currentDelay / 1000).toFixed(1)}s`, 'warning');
      } else {
        const reason = result.rateLimitDetected ? 'Rate limit' : 'Error';
        console.log(`${reason} detected - increasing delay to ${(currentDelay / 1000).toFixed(1)}s`);
      }
    } else {
      // Gradually decrease delay if no rate limits
      currentDelay = Math.max(Math.floor(currentDelay * 0.9), MIN_DELAY);
      if (tui) {
        tui.updateDelay(currentDelay);
      }
    }

    if (Date.now() - stats.startTime < config.DURATION_MS && !shouldStop) {
      if (tui) {
        tui.updateStatus(`Waiting ${(currentDelay / 1000).toFixed(1)}s before next iteration...`);
      }
      await sleep(currentDelay);
    }
  }

  if (tui) {
    tui.updateStatus('Job completed!');
    tui.log('All iterations finished', 'success');
    await sleep(2000); // Show final stats briefly
    tui.destroy();
  }

  printStats();
}

function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help')) {
    console.log(HELP);
    process.exit(0);
  }

  if (args.includes('--list')) {
    listJobs();
    process.exit(0);
  }

  if (args.includes('--list-blueprints')) {
    listBlueprints();
    process.exit(0);
  }

  const createIndex = args.indexOf('--create');
  if (createIndex !== -1) {
    const jobName = args[createIndex + 1];
    if (!jobName || jobName.startsWith('--')) {
      console.error('Error: --create requires a job name');
      process.exit(1);
    }

    interactiveCreate(jobName).then(() => process.exit(0));
    return;
  }

  const useTui = !args.includes('--no-tui');
  const jobName = args.find(arg => !arg.startsWith('--'));

  if (!jobName) {
    console.error('Error: No job name provided');
    console.log(HELP);
    process.exit(1);
  }

  runJob(jobName, useTui);
}

main();
