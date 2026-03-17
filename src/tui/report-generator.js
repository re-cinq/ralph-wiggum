const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const config = require('../config');
const { COST_PER_1M_INPUT, COST_PER_1M_OUTPUT } = require('./constants');

const execAsync = util.promisify(exec);

function calculateCost(inputTokens, outputTokens) {
  const inputCost = (inputTokens / 1000000) * COST_PER_1M_INPUT;
  const outputCost = (outputTokens / 1000000) * COST_PER_1M_OUTPUT;
  return { inputCost, outputCost, totalCost: inputCost + outputCost };
}

function formatDuration(startTime) {
  return ((Date.now() - startTime) / 1000 / 60).toFixed(1);
}

function formatSuccessRate(iterations, errors) {
  if (iterations === 0) return '100';
  return (((iterations - errors) / iterations) * 100).toFixed(1);
}

async function requestAiOverview(resultDir) {
  const prompt = `Please analyze the documentation completion results and provide a brief overview (3-5 sentences) summarizing what was accomplished. Look at the result files and logs to understand the work done.`;

  try {
    const { stdout } = await execAsync(
      `echo "${prompt}" | ${config.CLAUDE_COMMAND}`,
      {
        cwd: resultDir,
        env: { ...process.env },
        maxBuffer: 1024 * 1024
      }
    );
    return stdout.trim();
  } catch (error) {
    return `_Overview generation failed: ${error.message}_`;
  }
}

async function generateCompletionReport(stats, resultDir, onLog) {
  const docsDir = path.dirname(resultDir);
  const reportPath = path.join(docsDir, 'COMPLETION_REPORT.md');

  const elapsed = formatDuration(stats.jobStartTime);
  const totalTokens = stats.totalTokens.input + stats.totalTokens.output;
  const { totalCost } = calculateCost(stats.totalTokens.input, stats.totalTokens.output);
  const successRate = formatSuccessRate(stats.iterations, stats.errors);

  let report = `# Documentation Completion Report\n\n`;
  report += `**Generated:** ${new Date().toISOString()}\n\n`;
  report += `## Summary\n\n`;
  report += `- All tasks completed (${stats.progress.checked}/${stats.progress.total} checkboxes)\n`;
  report += `- **Duration:** ${elapsed} minutes\n`;
  report += `- **Iterations:** ${stats.iterations} (${successRate}% success rate)\n`;
  report += `- **Cost:** $${totalCost.toFixed(4)} (${totalTokens.toLocaleString()} tokens)\n`;
  report += `- **Errors:** ${stats.errors}\n\n`;

  if (onLog) onLog('Requesting AI overview...', 'info');
  const aiOverview = await requestAiOverview(resultDir);
  report += `## AI Overview\n\n${aiOverview}\n\n`;

  report += `## Token Usage\n\n`;
  report += `- Input tokens: ${stats.totalTokens.input.toLocaleString()}\n`;
  report += `- Output tokens: ${stats.totalTokens.output.toLocaleString()}\n`;
  report += `- Total: ${totalTokens.toLocaleString()}\n\n`;

  report += `## Execution Details\n\n`;
  report += `- Started: ${new Date(stats.jobStartTime).toISOString()}\n`;
  report += `- Completed: ${new Date().toISOString()}\n`;
  report += `- Rate limit hits: ${stats.rateLimitHits}\n`;
  report += `- Average execution time: ${stats.iterations > 0 ? (stats.totalExecutionTime / stats.iterations / 1000).toFixed(2) : 0}s per iteration\n`;

  fs.writeFileSync(reportPath, report, 'utf-8');
  return { reportPath, aiOverview };
}

function printSummary(stats, aiOverview) {
  const elapsed = formatDuration(stats.jobStartTime);
  const totalTokens = stats.totalTokens.input + stats.totalTokens.output;
  const { totalCost } = calculateCost(stats.totalTokens.input, stats.totalTokens.output);
  const successRate = formatSuccessRate(stats.iterations, stats.errors);
  const { checked, total, percentage } = stats.progress;

  console.log('\n' + '='.repeat(60));
  console.log('SESSION SUMMARY');
  console.log('='.repeat(60));
  console.log(`Status: ${percentage === 100 ? 'All tasks completed' : `${percentage}% complete`} (${checked}/${total} checkboxes)`);
  console.log(`Duration: ${elapsed} minutes`);
  console.log(`Iterations: ${stats.iterations} (${successRate}% success rate)`);
  console.log(`Cost: $${totalCost.toFixed(4)} (${totalTokens.toLocaleString()} tokens)`);
  console.log(`Errors: ${stats.errors}`);
  console.log('-'.repeat(60));
  console.log(`Started: ${new Date(stats.jobStartTime).toISOString()}`);
  console.log(`Ended: ${new Date().toISOString()}`);
  console.log(`Rate limit hits: ${stats.rateLimitHits}`);
  if (stats.iterations > 0) {
    console.log(`Avg execution time: ${(stats.totalExecutionTime / stats.iterations / 1000).toFixed(2)}s per iteration`);
  }

  if (aiOverview && percentage === 100) {
    console.log('='.repeat(60));
    console.log('AI OVERVIEW');
    console.log('-'.repeat(60));
    console.log(aiOverview);
  }

  console.log('='.repeat(60) + '\n');
}

module.exports = {
  calculateCost,
  formatDuration,
  formatSuccessRate,
  generateCompletionReport,
  printSummary
};
