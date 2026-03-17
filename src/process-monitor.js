const { exec } = require('child_process');

class ProcessMonitor {
  constructor() {
    this.processPid = null;
    this.monitorInterval = null;
    this.cpuHistory = [];
    this.ramHistory = [];
    this.currentStats = { cpu: 0, memory: 0 };
  }

  start(pid) {
    this.processPid = pid;
    this.currentStats = { cpu: 0, memory: 0 };
    this.cpuHistory = [];
    this.ramHistory = [];

    this.monitorInterval = setInterval(() => {
      this.updateStats();
    }, 500);
  }

  stop() {
    this.processPid = null;
    if (this.monitorInterval) {
      clearInterval(this.monitorInterval);
      this.monitorInterval = null;
    }
    this.currentStats = { cpu: 0, memory: 0 };
    this.cpuHistory = [];
    this.ramHistory = [];
  }

  updateStats() {
    if (!this.processPid) return;

    exec(`ps -p ${this.processPid} -o %cpu,rss`, (error, stdout) => {
      if (error || !stdout) {
        this.stop();
        return;
      }

      const lines = stdout.trim().split('\n');
      if (lines.length > 1) {
        const stats = lines[1].trim().split(/\s+/);
        if (stats.length >= 2) {
          this.currentStats.cpu = parseFloat(stats[0]) || 0;
          this.currentStats.memory = (parseInt(stats[1]) || 0) / 1024;

          this.cpuHistory.push(this.currentStats.cpu);
          this.ramHistory.push(this.currentStats.memory);

          if (this.cpuHistory.length > 60) {
            this.cpuHistory.shift();
            this.ramHistory.shift();
          }
        }
      }
    });
  }

  getCpuHistory() {
    return this.cpuHistory;
  }

  getRamHistory() {
    return this.ramHistory;
  }

  getCurrentStats() {
    return this.currentStats;
  }
}

module.exports = { ProcessMonitor };
