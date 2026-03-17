const termkit = require('terminal-kit');
// Force xterm-256color terminal type for VSCode compatibility
const term = termkit.terminal.terminal || termkit.terminal;
const asciichart = require('asciichart');
const fs = require('fs');
const path = require('path');
const { Layout } = require('./layout');
const { JobInfoWindow, ProgressWindow, ChartWindow, CpuWindow, RamWindow, ActivityLogWindow, FileChangesWindow } = require('./windows');
const { saveStats, loadStats } = require('./file-utils');
const { ProcessMonitor } = require('./process-monitor');
const { ChartDataManager } = require('./chart-data-manager');
const { parseLatestLog, countIterations } = require('./log-parser');

// Nyan Cat frames (simplified for terminal-kit)
const NYAN_FRAMES = [
  '~-~-,-----,\n~-~-| /\_/\\\n~-~-|( ^.^ )\n~-~- "" ""',
  '-~-~,-----,\n-~-~| /\_/\\\n-~-~|( -.- )\n-~-~ "" ""',
  '~-~-,-----,\n~-~-| /\_/\\\n~-~-|( ^w^ )\n~-~- "" ""',
  '-~-~,-----,\n-~-~| /\_/\\\n-~-~|( o.o )\n-~-~ "  "',
];

const ERROR_CAT = '~X~X,-----,\n~X~X| /\_/\\\n~X~X|( X.X )\n~X~X "" ""';

// Claude Sonnet 4 pricing
const COST_PER_1M_INPUT = 3.00;
const COST_PER_1M_OUTPUT = 15.00;

// History limits
const MAX_FILE_CHANGES = 50;
const MAX_ACTIVITY_LOG = 100;
const MAX_CHART_HISTORY = 50;

class TUI {
  constructor(jobName, resultDir, durationMs) {
    this.jobName = jobName;
    this.resultDir = resultDir;
    this.durationMs = durationMs;
    this.fileChanges = [];
    this.activityLog = [];
    this.nyanFrame = 0;
    this.processMonitor = new ProcessMonitor();
    this.chartDataManager = new ChartDataManager(MAX_CHART_HISTORY);
    this.stats = {
      iterations: 0,
      errors: 0,
      rateLimitHits: 0,
      totalTokens: { input: 0, output: 0 },
      currentStatus: 'Initializing...',
      startTime: Date.now(),
      totalExecutionTime: 0,
      currentDelay: 3000
    };
    this.lastResult = { text: '', isError: false, cost: '' };

    this.setupScreen();
    this.loadExistingState();
    this.setupFileWatcher();

    // Update displays every second
    this.timeInterval = setInterval(() => this.render(), 1000);

    // Save stats every 5 seconds for crash recovery
    this.statsInterval = setInterval(() => this.persistStats(), 5000);

    // Initial render
    this.render();
  }

  setupScreen() {
    // Clear and reset terminal state
    term.clear();
    term.reset();
    term.hideCursor();
    term.grabInput({ mouse: false });

    // Initialize window instances
    this.windows = {
      jobInfo: new JobInfoWindow(term, null),
      progress: new ProgressWindow(term, null),
      execTime: new ChartWindow(term, null),
      tokens: new ChartWindow(term, null),
      cpu: new CpuWindow(term, null),
      ram: new RamWindow(term, null),
      activityLog: new ActivityLogWindow(term, null),
      fileChanges: new FileChangesWindow(term, null)
    };

    term.on('key', (name) => {
      if (name === 'CTRL_C' || name === 'q' || name === 'ESCAPE') {
        this.destroy();
        process.exit(0);
      }
    });
  }

  loadExistingState() {
    // Load persisted stats if available
    const persistedStats = loadStats(this.resultDir);
    if (persistedStats) {
      this.stats = { ...this.stats, ...persistedStats };
      this.chartDataManager.restore(persistedStats.chartData);
      this.log('Restored previous session state', 'info');
    }

    const logsDir = path.join(this.resultDir, 'logs');
    this.stats.iterations = countIterations(logsDir);

    const result = parseLatestLog(logsDir);
    if (result) {
      this.lastResult = result;
    }
  }

  setupFileWatcher() {
    const watchDir = this.resultDir;
    if (!fs.existsSync(watchDir)) return;

    try {
      fs.watch(watchDir, { recursive: true }, (eventType, filename) => {
        if (filename && !filename.includes('.git') && !filename.includes('node_modules')) {
          const timestamp = new Date().toLocaleTimeString();
          this.addFileChange(eventType, filename, timestamp);
        }
      });
    } catch (e) {
      // Ignore watch errors
    }
  }

  render() {
    const width = (term.width && isFinite(term.width)) ? term.width : 80;
    const height = (term.height && isFinite(term.height)) ? term.height : 24;

    const layoutManager = new Layout(width, height, 'ROUNDED');
    const layout = layoutManager.calculateLayout();

    // Update style for all windows
    Object.values(this.windows).forEach(window => {
      window.style = layoutManager.style;
      window.frame.style = layoutManager.style;
    });

    this.drawHeader(layout.header);
    this.drawCharts(layout.charts);
    this.drawLogs(layout.logs);

    this.nyanFrame = (this.nyanFrame + 1) % NYAN_FRAMES.length;
  }

  drawHeader(headerLayout) {
    const { y, height, panels } = headerLayout;
    const { left, right } = panels;

    const elapsed = ((Date.now() - this.stats.startTime) / 1000 / 60).toFixed(1);
    const remaining = Math.max(0, (this.durationMs - (Date.now() - this.stats.startTime)) / 1000 / 60).toFixed(1);
    const progress = Math.min(100, ((Date.now() - this.stats.startTime) / this.durationMs * 100)).toFixed(1);

    const totalTokens = this.stats.totalTokens.input + this.stats.totalTokens.output;
    const inputCost = (this.stats.totalTokens.input / 1000000) * COST_PER_1M_INPUT;
    const outputCost = (this.stats.totalTokens.output / 1000000) * COST_PER_1M_OUTPUT;
    const totalCost = inputCost + outputCost;

    const successRate = this.stats.iterations > 0
      ? (((this.stats.iterations - this.stats.errors) / this.stats.iterations) * 100).toFixed(1)
      : 100;

    // Job Info Window
    this.windows.jobInfo.draw(left, {
      jobName: this.jobName,
      elapsed,
      remaining,
      progress,
      totalTokens,
      totalCost,
      iterations: this.stats.iterations,
      status: this.stats.currentStatus,
      errors: this.stats.errors,
      lastResult: this.lastResult
    });

    // Progress Window
    this.windows.progress.draw(right, {
      nyanFrame: this.nyanFrame,
      errors: this.stats.errors,
      successRate
    });
  }

  drawCharts(chartsLayout) {
    // Execution Time Chart
    const execTimeLayout = {
      ...chartsLayout.execTime.panel,
      y: chartsLayout.execTime.y,
      height: chartsLayout.execTime.height
    };
    this.windows.execTime.draw(execTimeLayout, {
      chartData: this.chartDataManager.getExecutionTimes()
    }, term.yellow, asciichart.yellow, 'yellow', 'Execution Time (s)');

    // Tokens Chart
    const tokensLayout = {
      ...chartsLayout.tokens.panel,
      y: chartsLayout.tokens.y,
      height: chartsLayout.tokens.height
    };
    this.windows.tokens.draw(tokensLayout, {
      chartData: this.chartDataManager.getTokenInputs()
    }, term.cyan, asciichart.blue, 'cyan', 'Tokens');

    // CPU Chart (left panel)
    const { y, height, panels } = chartsLayout.resources;
    const cpuLayout = {
      ...panels.left,
      y,
      height,
      skipLeftBorder: false
    };
    this.windows.cpu.draw(cpuLayout, {
      chartData: this.processMonitor.getCpuHistory()
    });

    // RAM Chart (right panel)
    this.windows.ram.draw({
      ...panels.right,
      x: panels.right.x + 1,
      contentX: panels.right.x + 2,
      width: panels.right.width - 1,
      y,
      height,
      skipLeftBorder: true
    }, {
      chartData: this.processMonitor.getRamHistory()
    });
  }

  drawLogs(logsLayout) {
    const { y, height, panels } = logsLayout;
    const { left, right } = panels;

    // Activity Log Window
    this.windows.activityLog.draw({
      ...left,
      y,
      height
    }, {
      logLines: this.activityLog
    });

    // File Changes Window
    this.windows.fileChanges.draw({
      ...right,
      x: right.x + 1,
      contentX: right.x + 2,
      width: right.width - 1,
      y,
      height,
      skipLeftBorder: true
    }, {
      fileLines: this.fileChanges
    });
  }

  addFileChange(eventType, filename, timestamp) {
    const change = `[${timestamp}] ${eventType.padEnd(8)} ${filename}`;
    this.fileChanges.unshift(change);
    if (this.fileChanges.length > MAX_FILE_CHANGES) {
      this.fileChanges = this.fileChanges.slice(0, MAX_FILE_CHANGES);
    }
  }

  log(message, level = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    this.activityLog.push({
      message: `[${timestamp}] ${message}`,
      level
    });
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

  destroy() {
    if (this.timeInterval) {
      clearInterval(this.timeInterval);
    }
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
    }
    this.processMonitor.stop();
    // Final stats save before exit
    this.persistStats();

    // Safely cleanup terminal state
    if (term.clear && typeof term.clear === 'function') {
      term.clear();
    }
    if (term.showCursor && typeof term.showCursor === 'function') {
      term.showCursor();
    }
    if (term.grabInput && typeof term.grabInput === 'function') {
      term.grabInput(false);
    }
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
}

module.exports = { TUI };
