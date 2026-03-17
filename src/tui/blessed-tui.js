const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { EventEmitter } = require('events');
const { saveStats, loadStats } = require('../file-utils');
const { ProcessMonitor } = require('../process-monitor');
const { ChartDataManager } = require('../chart-data-manager');
const { parseLatestLog, countIterations } = require('../log-parser');
const { countCheckboxes, getCheckboxItems } = require('../checkbox-counter');
const {
  COST_PER_1M_INPUT,
  COST_PER_1M_OUTPUT,
  MAX_FILE_CHANGES,
  MAX_ACTIVITY_LOG,
  MAX_CHART_HISTORY
} = require('./constants');
const { StreamHandler } = require('./stream-handler');
const { NyanRenderer } = require('./nyan-renderer');
const {
  createScreen,
  createToolbar,
  createGridContainer,
  createGrid,
  createWidgets
} = require('./widget-factory');
const { generateCompletionReport, printSummary } = require('./report-generator');

function formatDuration(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);

  return parts.join(' ');
}

class BlessedTUI extends EventEmitter {
  constructor(jobName, resultDir, durationMs) {
    super();
    this.jobName = jobName;
    this.resultDir = resultDir;
    this.jobDir = path.dirname(resultDir);
    this.durationMs = durationMs;
    this.fileChanges = [];
    this.fileChangePaths = [];
    this.activityLog = [];
    this.renderCount = 0;
    this.completionTriggered = false;
    this.destroyed = false;

    this.processMonitor = new ProcessMonitor();
    this.chartDataManager = new ChartDataManager(MAX_CHART_HISTORY);
    this.nyanRenderer = new NyanRenderer();
    this.streamHandler = new StreamHandler(
      (text) => this.onStreamText(text),
      (toolName, input) => this.onStreamTool(toolName, input),
      (result) => this.onStreamResult(result),
      (error) => this.onStreamError(error)
    );

    this.stats = {
      iterations: 0,
      errors: 0,
      rateLimitHits: 0,
      totalTokens: { input: 0, output: 0 },
      currentStatus: 'Initializing...',
      jobStartTime: Date.now(),
      sessionStartTime: Date.now(),
      totalExecutionTime: 0,
      currentDelay: 3000,
      progress: { checked: 0, unchecked: 0, total: 0, percentage: 0 }
    };

    this.lastResult = { text: '', isError: false, cost: '' };
    this.currentIteration = { running: false, startTime: null, estimatedTokens: 0 };
    this.started = false;
    this.stopRequested = false;
    this.aiOverview = '';

    this.setupScreen();
    this.loadExistingState();
    this.setupFileWatcher();

    this.timeInterval = setInterval(() => this.render(), 1000);
    this.statsInterval = setInterval(() => this.persistStats(), 5000);
    // Poll progress every 2 seconds as fs.watch can be unreliable
    this.progressInterval = setInterval(() => this.updateProgress(), 2000);
    this.render();
  }

  setupScreen() {
    this.screen = createScreen();
    const { toolbar, controlButton, mouseButton } = createToolbar(this.screen, this.jobName);
    this.toolbar = toolbar;

    this.gridContainer = createGridContainer(this.screen);
    this.grid = createGrid(this.gridContainer);
    this.widgets = createWidgets(this.grid);
    this.widgets.controlButton = controlButton;
    this.widgets.mouseButton = mouseButton;

    this.screen.key(['escape', 'q', 'C-c'], () => {
      this.destroy();
      process.exit(0);
    });

    this.widgets.controlButton.on('press', () => this.handleControlButtonPress());
    this.screen.key(['s'], () => this.widgets.controlButton.press());

    // Mouse button toggles mouse capture - allows text selection when disabled
    // Also use 'm' key as shortcut (works even when mouse is disabled)
    this.mouseEnabled = true;
    this.widgets.mouseButton.on('press', () => this.toggleMouseCapture());
    this.screen.key(['m'], () => this.toggleMouseCapture());

    // 'o' key opens the most recent file change in VS Code
    this.screen.key(['o'], () => {
      if (this.fileChangePaths.length > 0) {
        this.openFileInEditor(this.fileChangePaths[0]);
      }
    });

    // Double-click on file changes opens the file
    this.widgets.fileChanges.on('click', () => {
      if (this.fileChangePaths.length > 0) {
        this.openFileInEditor(this.fileChangePaths[0]);
      }
    });

    this.toolbar.setFront();
    this.screen.render();
  }

  handleControlButtonPress() {
    if (!this.started) {
      this.started = true;
      this.stopRequested = false;
      this.updateControlButton();
      this.log('Process started', 'success');
      this.emit('start');
    } else if (!this.stopRequested) {
      this.stopRequested = true;
      this.updateControlButton();
      this.log('Stop requested - will exit after current iteration', 'warning');
    } else {
      this.stopRequested = false;
      this.updateControlButton();
      this.log('Stop cancelled - will continue running', 'success');
    }
  }

  loadExistingState() {
    const persistedStats = loadStats(this.resultDir);
    if (persistedStats) {
      this.stats = {
        ...this.stats,
        totalTokens: persistedStats.totalTokens || this.stats.totalTokens,
        jobStartTime: persistedStats.jobStartTime || this.stats.jobStartTime,
        totalExecutionTime: persistedStats.totalExecutionTime || 0,
        errors: persistedStats.errors || 0,
        rateLimitHits: persistedStats.rateLimitHits || 0
      };
      this.chartDataManager.restore(persistedStats.chartData);
      this.log('Restored stats from previous session', 'info');
    }

    const logsDir = path.join(this.resultDir, 'logs');
    this.stats.iterations = countIterations(logsDir);

    const result = parseLatestLog(logsDir);
    if (result) {
      this.lastResult = result;
    }
  }

  setupFileWatcher() {
    if (!fs.existsSync(this.resultDir)) return;

    this.updateProgress();

    // Watch entire job directory for file changes display
    try {
      this.fileWatcher = fs.watch(this.jobDir, { recursive: true }, (eventType, filename) => {
        if (filename && !filename.includes('.git') && !filename.includes('node_modules') && !filename.includes('stats.json')) {
          const timestamp = new Date().toLocaleTimeString();
          const fullPath = path.join(this.jobDir, filename);
          this.addFileChange(eventType, filename, fullPath, timestamp);
          if (filename.endsWith('.md') && !filename.includes('logs/')) {
            this.updateProgress();
          }
        }
      });
    } catch (e) {
      // Ignore watch errors
    }
  }

  // Stream handling callbacks
  onStreamText(text) {
    const escaped = text.replace(/[{}]/g, ch => ch === '{' ? '{open}' : '{close}');
    this.widgets.aiOutput.log(escaped);
  }

  onStreamTool(toolName, input) {
    const inputStr = this.formatToolInput(toolName, input);
    const escapedName = String(toolName).replace(/[{}]/g, ch => ch === '{' ? '{open}' : '{close}');
    const escapedInput = inputStr.replace(/[{}]/g, ch => ch === '{' ? '{open}' : '{close}');
    this.widgets.aiOutput.log(`{bold}[${escapedName}]{/bold}${escapedInput}`);
  }

  formatToolInput(toolName, input) {
    if (!input) return '';

    // Format based on tool type for readability
    switch (toolName) {
      case 'Read':
        return ` ${input.file_path || ''}`;
      case 'Write':
        return ` ${input.file_path || ''} (${(input.content?.length || 0).toLocaleString()} chars)`;
      case 'Edit':
        return ` ${input.file_path || ''}`;
      case 'Glob':
        return ` ${input.pattern || ''}`;
      case 'Grep':
        return ` "${input.pattern || ''}"`;
      case 'Bash':
        const cmd = input.command || '';
        return ` ${cmd.length > 60 ? cmd.substring(0, 60) + '...' : cmd}`;
      case 'Task':
        return ` ${input.description || input.subagent_type || ''}`;
      case 'WebFetch':
        return ` ${input.url || ''}`;
      case 'TodoWrite':
        const count = input.todos?.length || 0;
        return ` (${count} items)`;
      default:
        // For unknown tools, show first key-value if small
        const keys = Object.keys(input);
        if (keys.length === 0) return '';
        const firstKey = keys[0];
        const firstVal = String(input[firstKey] || '');
        if (firstVal.length > 50) return '';
        return ` ${firstVal.substring(0, 50)}`;
    }
  }

  onStreamResult({ cost, inputTokens, outputTokens }) {
    this.widgets.aiOutput.log(`{bold}[Done]{/bold} In: ${inputTokens.toLocaleString()}, Out: ${outputTokens.toLocaleString()}${cost ? `, Cost: ${cost}` : ''}`);

    if (this.currentIteration?.running) {
      const executionTime = Date.now() - this.currentIteration.startTime;
      this.currentIterationTokens = { input: inputTokens, output: outputTokens };
      this.currentIterationTime = executionTime;
    }
  }

  onStreamError(errorMsg) {
    if (!this.screen || !this.widgets.aiOutput) return;
    this.widgets.aiOutput.log(`{bold}[ERROR]{/bold} ${errorMsg}`);
    this.log(`Stream error: ${errorMsg}`, 'error');
  }

  streamOutput(chunk) {
    if (!this.screen || !this.widgets.aiOutput || !chunk) return;
    this.streamHandler.processChunk(chunk);
    this.screen.render();
  }

  // Rendering
  render() {
    if (!this.screen) return;
    this.renderJobInfo();
    this.renderProgress();
    this.renderCharts();
    this.screen.render();

    if (this.started && !this.stopRequested) {
      this.nyanRenderer.advance();
    }
    this.renderCount++;
  }

  renderJobInfo() {
    const elapsedMs = Date.now() - this.stats.jobStartTime;
    const remainingMs = Math.max(0, this.durationMs - elapsedMs);

    const totalTokens = this.stats.totalTokens.input + this.stats.totalTokens.output;
    const inputCost = (this.stats.totalTokens.input / 1000000) * COST_PER_1M_INPUT;
    const outputCost = (this.stats.totalTokens.output / 1000000) * COST_PER_1M_OUTPUT;
    const totalCost = inputCost + outputCost;

    const content = [
      `Elapsed: {bold}${formatDuration(elapsedMs)}{/bold}  Left: {bold}${formatDuration(remainingMs)}{/bold}`,
      `Tokens: {bold}${totalTokens.toLocaleString()}{/bold}  Cost: {bold}$${totalCost.toFixed(4)}{/bold}  Iter: {bold}${this.stats.iterations}{/bold}`,
      `Status: {bold}${this.stats.currentStatus}{/bold}`,
    ];

    if (this.lastResult.text) {
      content.push('');
      content.push(`{bold}Last Result (iter ${this.stats.iterations}) ${this.lastResult.cost}{/bold}`);
      const widgetWidth = this.widgets.jobInfo.width || 80;
      const textWidth = Math.max(40, widgetWidth - 4);
      const lines = this.lastResult.text.split('\n').slice(0, 6);
      for (const line of lines) {
        if (line.trim()) {
          content.push(line.substring(0, textWidth));
        }
      }
    } else {
      content.push('');
      content.push('No iterations yet');
    }

    this.widgets.jobInfo.setContent(content.join('\n'));
  }

  renderProgress() {
    const successRate = this.stats.iterations > 0
      ? (((this.stats.iterations - this.stats.errors) / this.stats.iterations) * 100).toFixed(1)
      : 100;

    const isErrorState = this.stats.errors > 0 && !this.stats.currentStatus.includes('Executing');
    const nyanLines = this.nyanRenderer.render(isErrorState);

    const { checked, total, percentage } = this.stats.progress;
    const widgetWidth = this.widgets.progress.width || 50;
    const barWidth = Math.max(20, widgetWidth - 4);
    const filledWidth = Math.round((percentage / 100) * barWidth);
    const emptyWidth = barWidth - filledWidth;
    const progressBar = '\u2588'.repeat(filledWidth) + '\u2591'.repeat(emptyWidth);
    const unchecked = total - checked;

    const content = [
      '',
      ...nyanLines,
      '',
      `{bold}Task Progress: ${percentage}%{/bold}`,
      progressBar,
      `${checked} done | ${unchecked} left | ${total} total`,
      '',
      `Success: {bold}${successRate}%{/bold}  Errors: {bold}${this.stats.errors}{/bold}`
    ];

    this.widgets.progress.setContent(content.join('\n'));
  }

  renderCharts() {
    const execTimes = [...this.chartDataManager.getExecutionTimes()];
    if (this.currentIteration.running && this.currentIteration.startTime) {
      execTimes.push((Date.now() - this.currentIteration.startTime) / 1000);
    }

    if (execTimes.length > 0) {
      const lastTime = execTimes[execTimes.length - 1].toFixed(1);
      this.widgets.execTime.setData(['Last: ' + lastTime + 's'], [execTimes]);
    }

    if (this.renderCount % 5 === 0 || this.renderCount === 1 || this.currentIteration.running) {
      const tokenInputs = [...this.chartDataManager.getTokenInputs()];
      const tokenOutputs = [...this.chartDataManager.getTokenOutputs()];

      if (this.currentIteration.running && this.currentIteration.estimatedTokens > 0) {
        tokenInputs.push(this.currentIteration.estimatedTokens);
        tokenOutputs.push(0);
      }

      if (tokenInputs.length > 0) {
        const lastIn = tokenInputs[tokenInputs.length - 1];
        const lastOut = tokenOutputs[tokenOutputs.length - 1];
        this.widgets.tokensIn.setData(['Last: ' + (lastIn/1000).toFixed(0) + 'k'], [tokenInputs]);
        this.widgets.tokensOut.setData(['Last: ' + (lastOut/1000).toFixed(0) + 'k'], [tokenOutputs]);
      }
    }

    const cpuHistory = this.processMonitor.getCpuHistory();
    if (cpuHistory.length > 0) {
      const lastCpu = cpuHistory[cpuHistory.length - 1].toFixed(0);
      this.widgets.cpu.setData(['Current: ' + lastCpu + '%'], [cpuHistory]);
    }
  }

  // State updates
  addFileChange(eventType, filename, fullPath, timestamp) {
    const change = `[${timestamp}] ${eventType.padEnd(8)} ${filename}`;
    this.widgets.fileChanges.log(change);
    this.fileChanges.unshift(change);
    this.fileChangePaths.unshift(fullPath);
    if (this.fileChanges.length > MAX_FILE_CHANGES) {
      this.fileChanges = this.fileChanges.slice(0, MAX_FILE_CHANGES);
      this.fileChangePaths = this.fileChangePaths.slice(0, MAX_FILE_CHANGES);
    }
  }

  openFileInEditor(filePath) {
    if (!filePath || !fs.existsSync(filePath)) return;

    // Open file in VS Code
    const child = spawn('code', [filePath], {
      detached: true,
      stdio: 'ignore'
    });
    child.unref();
    this.log(`Opening: ${path.basename(filePath)}`, 'info');
  }

  updateProgress() {
    const docsDir = path.dirname(this.resultDir);
    const progress = countCheckboxes(docsDir);
    this.stats.progress = progress;

    this.updateChecklist(docsDir);

    // Re-render screen to show updated progress immediately
    if (this.screen) {
      this.renderProgress();
      this.screen.render();
    }

    if (progress.percentage === 100 && progress.total > 0 && !this.completionTriggered) {
      this.completionTriggered = true;
      this.handleCompletion();
    }
  }

  updateChecklist(docsDir) {
    if (!this.widgets.checklist) return;

    const { checked, unchecked } = getCheckboxItems(docsDir);
    const items = [];

    // Add unchecked items first (remaining work)
    for (const item of unchecked) {
      const text = item.text.length > 40 ? item.text.substring(0, 37) + '...' : item.text;
      items.push(`[ ] ${text}`);
    }

    // Add separator if both exist
    if (unchecked.length > 0 && checked.length > 0) {
      items.push(`--- Done (${checked.length}) ---`);
    }

    // Add checked items
    for (const item of checked) {
      const text = item.text.length > 40 ? item.text.substring(0, 37) + '...' : item.text;
      items.push(`[x] ${text}`);
    }

    this.widgets.checklist.setItems(items);
    this.widgets.checklist.setLabel(` Checklist (${unchecked.length} left) `);
  }

  log(message, level = 'info') {
    if (!this.screen || !this.widgets.activityLog) return;
    const timestamp = new Date().toLocaleTimeString();
    const prefix = level === 'error' ? 'ERR' : level === 'warning' ? 'WRN' : '';
    const prefixStr = prefix ? `[${prefix}] ` : '';

    this.widgets.activityLog.log(`[${timestamp}] ${prefixStr}${message}`);
    this.activityLog.push({ message: `[${timestamp}] ${message}`, level });
    if (this.activityLog.length > MAX_ACTIVITY_LOG) {
      this.activityLog.shift();
    }
  }

  logActivity(message) {
    this.log(message, 'info');
  }

  updateStatus(status) {
    this.stats.currentStatus = status;
    this.log(status);
  }

  startIteration(promptLength = 0, estimatedTokens = null) {
    this.currentIteration = {
      running: true,
      startTime: Date.now(),
      estimatedTokens: estimatedTokens || Math.round(promptLength / 4)
    };
    this.streamHandler.reset();
    if (this.widgets.aiOutput) {
      this.widgets.aiOutput.log(`{bold}=== Iteration ${this.stats.iterations + 1} ==={/bold}`);
    }
  }

  stopIteration() {
    this.currentIteration.running = false;
  }

  setCurrentPrompt(promptText) {
    if (this.widgets.aiOutput) {
      const lineCount = promptText.split('\n').length;
      const charCount = promptText.length;
      this.widgets.aiOutput.log(`Prompt: ${lineCount.toLocaleString()} lines, ${charCount.toLocaleString()} chars`);
      this.screen.render();
    }
  }

  showInitialPrompt(promptText) {
    if (!this.screen || !this.widgets.aiOutput) return;

    const lines = promptText.split('\n');
    for (const line of lines) {
      this.widgets.aiOutput.log(line);
    }
    this.screen.render();
  }

  updateControlButton() {
    if (!this.started) {
      this.widgets.controlButton.setContent('[START]');
    } else if (this.stopRequested) {
      this.widgets.controlButton.setContent('[WAIT] ');
    } else {
      this.widgets.controlButton.setContent('[STOP] ');
    }
    this.screen.render();
  }

  isStarted() {
    return this.started;
  }

  isStopRequested() {
    return this.stopRequested;
  }

  toggleMouseCapture() {
    // Always clear any existing timer first
    if (this.mouseTimer) {
      clearInterval(this.mouseTimer);
      this.mouseTimer = null;
    }

    this.mouseEnabled = !this.mouseEnabled;
    if (this.mouseEnabled) {
      this.screen.program.enableMouse();
      this.widgets.mouseButton.setContent('[MOUSE]');
      this.log('Mouse enabled', 'info');
    } else {
      this.screen.program.disableMouse();
      this.mouseCountdown = 5;
      this.updateMouseButtonCountdown();
      this.log('Select mode - auto-reverts in 5s', 'info');
      // Start countdown timer
      this.mouseTimer = setInterval(() => {
        this.mouseCountdown--;
        if (this.mouseCountdown <= 0) {
          this.enableMouse(); // Use direct enable, not toggle
        } else {
          this.updateMouseButtonCountdown();
        }
      }, 1000);
    }
    this.screen.render();
  }

  enableMouse() {
    // Clear timer
    if (this.mouseTimer) {
      clearInterval(this.mouseTimer);
      this.mouseTimer = null;
    }
    // Enable mouse
    this.mouseEnabled = true;
    this.screen.program.enableMouse();
    this.widgets.mouseButton.setContent('[MOUSE]');
    this.screen.render();
  }

  updateMouseButtonCountdown() {
    this.widgets.mouseButton.setContent(`[SEL ${this.mouseCountdown}]`);
    this.screen.render();
  }

  updateIterationStats(iteration, error = false) {
    this.stats.iterations = iteration;
    if (error) {
      this.stats.errors++;
    }
    this.updateLastResult();
  }

  updateTokenStats(inputTokens, outputTokens, executionTime) {
    this.stats.totalTokens.input += inputTokens;
    this.stats.totalTokens.output += outputTokens;
    this.stats.totalExecutionTime += executionTime;
    this.chartDataManager.addData(executionTime, inputTokens, outputTokens);
    this.updateLastResult();
  }

  updateLastResult() {
    const logsDir = path.join(this.resultDir, 'logs');
    const result = parseLatestLog(logsDir);
    if (result) {
      this.lastResult = result;
    }
  }

  incrementRateLimit() {
    this.stats.rateLimitHits++;
    this.log('Rate limit detected - increasing delay', 'warning');
  }

  updateDelay(newDelay) {
    this.stats.currentDelay = newDelay;
  }

  // Cleanup and completion
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;

    if (this.timeInterval) {
      clearInterval(this.timeInterval);
      this.timeInterval = null;
    }
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
      this.statsInterval = null;
    }
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
    if (this.fileWatcher) {
      this.fileWatcher.close();
      this.fileWatcher = null;
    }
    if (this.docsWatcher) {
      this.docsWatcher.close();
      this.docsWatcher = null;
    }
    if (this.mouseTimer) {
      clearInterval(this.mouseTimer);
      this.mouseTimer = null;
    }
    this.processMonitor.stop();
    this.persistStats();

    if (this.screen) {
      this.screen.destroy();
      this.screen = null;
    }

    printSummary(this.stats, this.aiOverview);
  }

  persistStats() {
    const statsToSave = {
      ...this.stats,
      chartData: this.chartDataManager.getData(),
      lastResult: this.lastResult,
      processStats: this.processMonitor.getCurrentStats(),
      lastSaved: new Date().toISOString()
    };
    saveStats(this.resultDir, statsToSave);
  }

  async handleCompletion() {
    this.log('All tasks completed! Generating final report...', 'success');
    this.updateStatus('Generating completion report...');

    try {
      const { reportPath, aiOverview } = await generateCompletionReport(
        this.stats,
        this.resultDir,
        (msg, level) => this.log(msg, level)
      );
      this.aiOverview = aiOverview;
      this.log(`Report saved to: ${path.basename(reportPath)}`, 'success');
      this.updateStatus('Job completed successfully! Exiting in 5 seconds...');

      await new Promise(resolve => setTimeout(resolve, 5000));

      this.destroy();
      this.emit('complete', { success: true, reportPath });
    } catch (error) {
      this.log(`Failed to generate report: ${error.message}`, 'error');
      this.updateStatus('Completion detected but report generation failed');
      this.emit('complete', { success: false, error });
    }
  }
}

module.exports = { BlessedTUI };
