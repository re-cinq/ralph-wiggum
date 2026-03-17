const {
  createHorizontalBorder,
  calculateSplitPanels,
  validateNonOverlapping,
  getHeaderPanelDimensions,
  getFullWidthChartDimensions,
  getSideBySideChartDimensions
} = require('./border-utils');

describe('createHorizontalBorder', () => {
  test('creates border for width 10', () => {
    const border = createHorizontalBorder(1, 10, '┌', '─', '┐');
    expect(border).toBe('┌────────┐');
    expect(border.length).toBe(10);
  });

  test('creates border for width 80', () => {
    const border = createHorizontalBorder(1, 80, '└', '─', '┘');
    expect(border).toBe('└' + '─'.repeat(78) + '┘');
    expect(border.length).toBe(80);
  });

  test('throws error for invalid range', () => {
    expect(() => createHorizontalBorder(10, 5, '┌', '─', '┐')).toThrow();
  });

  test('throws error for width too narrow', () => {
    expect(() => createHorizontalBorder(1, 1, '┌', '─', '┐')).toThrow();
  });
});

describe('calculateSplitPanels', () => {
  test('splits width 80 into 2 panels', () => {
    const panels = calculateSplitPanels(80, 2);
    expect(panels).toHaveLength(2);
    expect(panels[0]).toEqual({ start: 1, end: 40, width: 40 });
    expect(panels[1]).toEqual({ start: 41, end: 80, width: 40 });
  });

  test('splits width 100 into 2 panels', () => {
    const panels = calculateSplitPanels(100, 2);
    expect(panels).toHaveLength(2);
    expect(panels[0]).toEqual({ start: 1, end: 50, width: 50 });
    expect(panels[1]).toEqual({ start: 51, end: 100, width: 50 });
  });

  test('splits width 120 into 2 panels', () => {
    const panels = calculateSplitPanels(120, 2);
    expect(panels).toHaveLength(2);
    // First panel: 1 to 60 (width 60)
    // Second panel: 61 to 120 (width 60)
    expect(panels[0].start).toBe(1);
    expect(panels[0].end).toBe(60);
    expect(panels[1].start).toBe(61);
    expect(panels[1].end).toBe(120);
  });

  test('panels cover full width', () => {
    const panels = calculateSplitPanels(80, 2);
    expect(panels[0].start).toBe(1);
    expect(panels[panels.length - 1].end).toBe(80);
  });

  test('throws error for width too small', () => {
    expect(() => calculateSplitPanels(3, 2)).toThrow();
  });
});

describe('validateNonOverlapping', () => {
  test('validates non-overlapping panels', () => {
    const panels = [
      { start: 1, end: 40 },
      { start: 40, end: 80 }
    ];
    expect(validateNonOverlapping(panels)).toBe(true);
  });

  test('validates adjacent panels', () => {
    const panels = [
      { start: 1, end: 40 },
      { start: 41, end: 80 }
    ];
    expect(validateNonOverlapping(panels)).toBe(true);
  });

  test('detects overlapping panels', () => {
    const panels = [
      { start: 1, end: 50 },
      { start: 40, end: 80 }
    ];
    expect(validateNonOverlapping(panels)).toBe(false);
  });
});

describe('getHeaderPanelDimensions', () => {
  test('creates header panels for width 100', () => {
    const { left, right } = getHeaderPanelDimensions(100, 0.65);
    
    // Left panel should be 65% = 65 columns
    expect(left.start).toBe(1);
    expect(left.end).toBe(65);
    expect(left.width).toBe(65);
    
    // Right panel should start at 65 and end at 100
    expect(right.start).toBe(65);
    expect(right.end).toBe(100);
    expect(right.width).toBe(36); // 100 - 65 + 1
    
    // Check borders are correct length
    expect(left.topBorder.length).toBe(65);
    expect(left.bottomBorder.length).toBe(65);
    expect(right.topBorder.length).toBe(36);
    expect(right.bottomBorder.length).toBe(36);
  });

  test('panels share border at split point', () => {
    const { left, right } = getHeaderPanelDimensions(80, 0.65);
    expect(left.end).toBe(right.start);
  });
});

describe('getFullWidthChartDimensions', () => {
  test('creates full-width chart for width 80', () => {
    const dims = getFullWidthChartDimensions(80, 'Exec Time (s)');
    
    expect(dims.start).toBe(1);
    expect(dims.end).toBe(80);
    expect(dims.width).toBe(80);
    expect(dims.topBorder.length).toBe(80);
    expect(dims.bottomBorder.length).toBe(80);
    
    // Check it starts with corner and title
    expect(dims.topBorder.startsWith('┌─ Exec Time (s)')).toBe(true);
    expect(dims.topBorder.endsWith('┐')).toBe(true);
  });

  test('creates chart without title', () => {
    const dims = getFullWidthChartDimensions(80);
    
    expect(dims.topBorder.length).toBe(80);
    expect(dims.topBorder).toBe('┌' + '─'.repeat(78) + '┐');
  });
});

describe('getSideBySideChartDimensions', () => {
  test('creates side-by-side charts for width 80', () => {
    const { left, right } = getSideBySideChartDimensions(80, 'CPU %', 'RAM (MB)');
    
    const halfWidth = 40;
    
    // Left chart
    expect(left.start).toBe(1);
    expect(left.end).toBe(halfWidth);
    expect(left.width).toBe(halfWidth);
    expect(left.topBorder.length).toBe(halfWidth);
    expect(left.bottomBorder.length).toBe(halfWidth);
    
    // Right chart
    expect(right.start).toBe(halfWidth);
    expect(right.end).toBe(80);
    expect(right.width).toBe(41); // 80 - 40 + 1
    expect(right.topBorder.length).toBe(41);
    expect(right.bottomBorder.length).toBe(41);
    
    // They should share a border
    expect(left.end).toBe(right.start);
  });

  test('creates charts for width 120', () => {
    const { left, right } = getSideBySideChartDimensions(120, 'CPU %', 'RAM (MB)');
    
    const halfWidth = 60;
    
    expect(left.start).toBe(1);
    expect(left.end).toBe(halfWidth);
    expect(right.start).toBe(halfWidth);
    expect(right.end).toBe(120);
    
    // Borders should be correct length
    expect(left.topBorder.length).toBe(halfWidth);
    expect(right.topBorder.length).toBe(61); // 120 - 60 + 1
  });

  test('borders have correct format', () => {
    const { left, right } = getSideBySideChartDimensions(80, 'CPU %', 'RAM (MB)');
    
    expect(left.topBorder.startsWith('┌─ CPU %')).toBe(true);
    expect(left.topBorder.endsWith('┐')).toBe(true);
    expect(left.bottomBorder.startsWith('└')).toBe(true);
    expect(left.bottomBorder.endsWith('┘')).toBe(true);
    
    expect(right.topBorder.startsWith('┌─ RAM (MB)')).toBe(true);
    expect(right.topBorder.endsWith('┐')).toBe(true);
  });

  test('full width is covered', () => {
    const width = 100;
    const { left, right } = getSideBySideChartDimensions(width, 'Left', 'Right');
    
    expect(left.start).toBe(1);
    expect(right.end).toBe(width);
    
    // Total coverage (accounting for shared border)
    const totalCoverage = left.width + right.width - 1;
    expect(totalCoverage).toBe(width);
  });
});

describe('Integration tests', () => {
  test('all chart borders fit terminal width 80', () => {
    const width = 80;
    
    // Header panels
    const header = getHeaderPanelDimensions(width);
    expect(header.left.topBorder.length).toBe(header.left.width);
    expect(header.right.topBorder.length).toBe(header.right.width);
    
    // Full-width charts
    const execTime = getFullWidthChartDimensions(width, 'Exec Time (s)');
    expect(execTime.topBorder.length).toBe(width);
    expect(execTime.bottomBorder.length).toBe(width);
    
    const tokens = getFullWidthChartDimensions(width, 'Tokens');
    expect(tokens.topBorder.length).toBe(width);
    
    // Side-by-side charts
    const cpuRam = getSideBySideChartDimensions(width, 'CPU %', 'RAM (MB)');
    expect(cpuRam.left.topBorder.length).toBe(cpuRam.left.width);
    expect(cpuRam.right.topBorder.length).toBe(cpuRam.right.width);
    
    // Log panels
    const logs = getSideBySideChartDimensions(width, 'Activity Log', 'File Changes');
    expect(logs.left.topBorder.length).toBe(logs.left.width);
    expect(logs.right.topBorder.length).toBe(logs.right.width);
  });

  test('all chart borders fit terminal width 120', () => {
    const width = 120;
    
    const header = getHeaderPanelDimensions(width);
    const fullChart = getFullWidthChartDimensions(width, 'Test');
    const splitChart = getSideBySideChartDimensions(width, 'Left', 'Right');
    
    // All borders should fit
    expect(header.left.topBorder.length).toBeLessThanOrEqual(width);
    expect(header.right.topBorder.length).toBeLessThanOrEqual(width);
    expect(fullChart.topBorder.length).toBe(width);
    expect(splitChart.left.topBorder.length + splitChart.right.topBorder.length - 1).toBe(width);
  });
});
