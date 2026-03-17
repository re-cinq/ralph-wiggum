const { Layout, BORDER_CHARS } = require('./layout');

describe('Layout', () => {
  describe('Border Creation', () => {
    test('creates simple border without title (ROUNDED style)', () => {
      const layout = new Layout(80, 24, 'ROUNDED');
      const border = layout.createBorder(10, layout.style.TOP_LEFT, layout.style.TOP_RIGHT);

      expect(border).toBe('╭────────╮');
      expect(border.length).toBe(10);
    });

    test('creates border with title (ROUNDED style)', () => {
      const layout = new Layout(80, 24, 'ROUNDED');
      const border = layout.createBorder(20, layout.style.TOP_LEFT, layout.style.TOP_RIGHT, 'Test');

      expect(border).toContain(' Test ');
      expect(border.length).toBe(20);
      expect(border[0]).toBe('╭');
      expect(border[border.length - 1]).toBe('╮');
    });

    test('creates sharp corner unicode borders', () => {
      const layout = new Layout(80, 24, 'SHARP');
      const border = layout.createBorder(10, '┌', '┐');

      expect(border).toBe('┌────────┐');
      expect(border.length).toBe(10);
    });

    test('handles title that is too long', () => {
      const layout = new Layout(80, 24, 'ROUNDED');
      const border = layout.createBorder(10, '+', '+', 'Very Long Title');

      expect(border.length).toBe(10);
      expect(border).toContain('Very L');
    });

    test('throws error for invalid width', () => {
      const layout = new Layout(80, 24, 'ROUNDED');
      expect(() => {
        layout.createBorder(1, '+', '+');
      }).toThrow('Border width must be at least 2');
    });
  });

  describe('Full Width Panel', () => {
    test('calculates correct dimensions for 80-column terminal', () => {
      const layout = new Layout(80, 24, 'ROUNDED');
      const panel = layout.getFullWidthPanel('Test Panel');

      expect(panel.x).toBe(1);
      expect(panel.width).toBe(80);
      expect(panel.contentX).toBe(2);
      expect(panel.contentWidth).toBe(78);
      expect(panel.topBorder.length).toBe(80);
      expect(panel.bottomBorder.length).toBe(80);
    });

    test('calculates correct dimensions for 120-column terminal', () => {
      const layout = new Layout(120, 30);
      const panel = layout.getFullWidthPanel();

      expect(panel.x).toBe(1);
      expect(panel.width).toBe(120);
      expect(panel.contentWidth).toBe(118);
      expect(panel.topBorder.length).toBe(120);
    });
  });

  describe('Side-by-Side Panels', () => {
    test('splits 80-column terminal evenly (50/50)', () => {
      const layout = new Layout(80, 24);
      const panels = layout.getSideBySidePanels('Left', 'Right', 0.5);

      // Left panel should be columns 1-40
      expect(panels.left.x).toBe(1);
      expect(panels.left.width).toBe(40);
      expect(panels.left.rightBorderCol).toBe(40);

      // Right panel should start at column 40 (shared border) and go to 80
      expect(panels.right.x).toBe(40);
      expect(panels.right.width).toBe(41);

      // Total coverage should be 80
      expect(panels.right.x + panels.right.width - 1).toBe(80);
    });

    test('splits 80-column terminal 65/35', () => {
      const layout = new Layout(80, 24);
      const panels = layout.getSideBySidePanels('Left', 'Right', 0.65);

      // Left panel should be columns 1-52
      expect(panels.left.x).toBe(1);
      expect(panels.left.width).toBe(52);
      expect(panels.left.rightBorderCol).toBe(52);

      // Right panel should start at column 52 and go to 80
      expect(panels.right.x).toBe(52);
      expect(panels.right.width).toBe(29);

      // Verify complete coverage
      expect(panels.right.x + panels.right.width - 1).toBe(80);
    });

    test('splits 100-column terminal evenly', () => {
      const layout = new Layout(100, 24);
      const panels = layout.getSideBySidePanels('Left', 'Right', 0.5);

      expect(panels.left.x).toBe(1);
      expect(panels.left.width).toBe(50);
      expect(panels.right.x).toBe(50);
      expect(panels.right.width).toBe(51);

      // Verify no gaps
      expect(panels.right.x + panels.right.width - 1).toBe(100);
    });

    test('content areas do not overlap', () => {
      const layout = new Layout(80, 24);
      const panels = layout.getSideBySidePanels('Left', 'Right', 0.5);

      // Left content ends before right content starts
      const leftContentEnd = panels.left.contentX + panels.left.contentWidth - 1;
      expect(leftContentEnd).toBeLessThan(panels.right.contentX);
    });

    test('border lengths match panel widths', () => {
      const layout = new Layout(80, 24);
      const panels = layout.getSideBySidePanels('Left', 'Right', 0.5);

      expect(panels.left.topBorder.length).toBe(panels.left.width);
      expect(panels.left.bottomBorder.length).toBe(panels.left.width);
      expect(panels.right.topBorder.length).toBe(panels.right.width);
      expect(panels.right.bottomBorder.length).toBe(panels.right.width);
    });

    test('handles very narrow splits', () => {
      const layout = new Layout(20, 24);
      const panels = layout.getSideBySidePanels('L', 'R', 0.5);

      expect(panels.left.width).toBe(10);
      expect(panels.right.width).toBe(11);
      expect(panels.right.x + panels.right.width - 1).toBe(20);
    });
  });

  describe('Complete Layout Calculation', () => {
    test('calculates full layout for 80x24 terminal', () => {
      const layout = new Layout(80, 24);
      const fullLayout = layout.calculateLayout();

      // Verify header
      expect(fullLayout.header.y).toBe(1);
      expect(fullLayout.header.height).toBe(8);
      expect(fullLayout.header.panels.left).toBeDefined();
      expect(fullLayout.header.panels.right).toBeDefined();

      // Verify charts
      expect(fullLayout.charts.execTime).toBeDefined();
      expect(fullLayout.charts.tokens).toBeDefined();
      expect(fullLayout.charts.resources).toBeDefined();

      // Verify logs
      expect(fullLayout.logs).toBeDefined();
      expect(fullLayout.logs.panels.left).toBeDefined();
      expect(fullLayout.logs.panels.right).toBeDefined();
    });

    test('Y positions do not overlap', () => {
      const layout = new Layout(80, 24);
      const fullLayout = layout.calculateLayout();

      const headerEnd = fullLayout.header.y + fullLayout.header.height;
      expect(fullLayout.charts.execTime.y).toBeGreaterThanOrEqual(headerEnd);

      const chart1End = fullLayout.charts.execTime.y + fullLayout.charts.execTime.height;
      expect(fullLayout.charts.tokens.y).toBe(chart1End);

      const chart2End = fullLayout.charts.tokens.y + fullLayout.charts.tokens.height;
      expect(fullLayout.charts.resources.y).toBe(chart2End);
    });

    test('adapts to different terminal heights', () => {
      const smallLayout = new Layout(80, 20);
      const largeLayout = new Layout(80, 40);

      const small = smallLayout.calculateLayout();
      const large = largeLayout.calculateLayout();

      // Log section should grow with terminal height
      expect(large.logs.height).toBeGreaterThan(small.logs.height);
    });
  });

  describe('Border Character Validation', () => {
    test('uses correct Unicode box drawing characters', () => {
      expect(BORDER_CHARS.ROUNDED.TOP_LEFT).toBe('╭');
      expect(BORDER_CHARS.ROUNDED.TOP_RIGHT).toBe('╮');
      expect(BORDER_CHARS.ROUNDED.BOTTOM_LEFT).toBe('╰');
      expect(BORDER_CHARS.ROUNDED.BOTTOM_RIGHT).toBe('╯');
      expect(BORDER_CHARS.SHARP.HORIZONTAL).toBe('─');
      expect(BORDER_CHARS.SHARP.VERTICAL).toBe('│');
    });

    test('uses correct ASCII characters', () => {
      expect(BORDER_CHARS.ASCII.TOP_LEFT).toBe('+');
      expect(BORDER_CHARS.ASCII.HORIZONTAL).toBe('-');
      expect(BORDER_CHARS.ASCII.VERTICAL).toBe('|');
    });
  });
});
