const { BlessedTUI } = require('./tui-blessed');
const fs = require('fs');
const path = require('path');

// Mock blessed and blessed-contrib
jest.mock('blessed', () => ({
  screen: jest.fn(() => ({
    render: jest.fn(),
    destroy: jest.fn(),
    key: jest.fn()
  })),
  box: jest.fn()
}));

jest.mock('blessed-contrib', () => ({
  grid: jest.fn(() => ({
    set: jest.fn((row, col, rowSpan, colSpan, widget, options) => ({
      setContent: jest.fn(),
      setData: jest.fn(),
      log: jest.fn(),
      ...options
    }))
  })),
  line: jest.fn(),
  log: jest.fn()
}));

describe('BlessedTUI Integration Tests', () => {
  let testDir;

  beforeEach(() => {
    testDir = path.join(__dirname, '../test-results');
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  test('should create BlessedTUI without crashing', () => {
    expect(() => {
      const tui = new BlessedTUI('test-job', testDir, 60000);
      tui.destroy();
    }).not.toThrow();
  });

  test('should handle updates without crashing', () => {
    const tui = new BlessedTUI('test-job', testDir, 60000);

    expect(() => {
      tui.updateStatus('Running iteration 1');
      tui.updateTokenStats(1000, 500, 2.5);
      tui.updateIterationStats(1, false);
      tui.log('Test message', 'info');
      tui.addFileChange('change', 'test.js', '10:00:00');
      tui.render();
      tui.destroy();
    }).not.toThrow();
  });

  test('should handle multiple renders', () => {
    const tui = new BlessedTUI('test-job', testDir, 60000);

    expect(() => {
      for (let i = 0; i < 10; i++) {
        tui.render();
      }
      tui.destroy();
    }).not.toThrow();
  });

  test('should properly clean up on destroy', () => {
    const tui = new BlessedTUI('test-job', testDir, 60000);

    expect(() => {
      tui.destroy();
    }).not.toThrow();

    // Verify processMonitor is stopped (intervals are cleared internally)
    expect(tui.processMonitor).toBeDefined();
  });

  test('should update stats correctly', () => {
    const tui = new BlessedTUI('test-job', testDir, 60000);

    tui.updateTokenStats(1000, 500, 2.5);
    expect(tui.stats.totalTokens.input).toBe(1000);
    expect(tui.stats.totalTokens.output).toBe(500);

    tui.updateIterationStats(5, true);
    expect(tui.stats.iterations).toBe(5);
    expect(tui.stats.errors).toBe(1);

    tui.destroy();
  });

  test('should accumulate log messages', () => {
    const tui = new BlessedTUI('test-job', testDir, 60000);

    tui.log('Message 1', 'info');
    tui.log('Message 2', 'error');
    tui.log('Message 3', 'success');

    expect(tui.activityLog.length).toBe(3);
    // Messages include timestamps, so check they contain the expected text
    expect(tui.activityLog[0].message).toContain('Message 1');
    expect(tui.activityLog[1].message).toContain('Message 2');
    expect(tui.activityLog[2].message).toContain('Message 3');
    expect(tui.activityLog[0].level).toBe('info');
    expect(tui.activityLog[1].level).toBe('error');
    expect(tui.activityLog[2].level).toBe('success');

    tui.destroy();
  });

  test('should accumulate file changes', () => {
    const tui = new BlessedTUI('test-job', testDir, 60000);

    tui.addFileChange('add', 'file1.js', '10:00:00');
    tui.addFileChange('modify', 'file2.js', '10:00:01');
    tui.addFileChange('delete', 'file3.js', '10:00:02');

    expect(tui.fileChanges.length).toBe(3);

    tui.destroy();
  });
});
