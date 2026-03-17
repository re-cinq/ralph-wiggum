const { BaseWindow } = require('./base-window');
const { JobInfoWindow } = require('./job-info-window');
const { ProgressWindow } = require('./progress-window');
const { ChartWindow } = require('./chart-window');
const { CpuWindow } = require('./cpu-window');
const { RamWindow } = require('./ram-window');
const { TokensWindow } = require('./tokens-window');
const { ActivityLogWindow } = require('./activity-log-window');
const { FileChangesWindow } = require('./file-changes-window');

module.exports = {
  BaseWindow,
  JobInfoWindow,
  ProgressWindow,
  ChartWindow,
  CpuWindow,
  RamWindow,
  TokensWindow,
  ActivityLogWindow,
  FileChangesWindow
};
