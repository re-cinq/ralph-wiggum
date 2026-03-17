const fc = require('fast-check');
const { Layout, BORDER_CHARS } = require('./layout');

describe('Layout - Property-Based Tests', () => {
  describe('Border Creation Properties', () => {
    test('border length always equals requested width', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 10, max: 200 }), // width
          fc.string({ maxLength: 50 }), // title
          (width, title) => {
            const layout = new Layout(80, 24);
            const border = layout.createBorder(width, '+', '+', title);
            expect(border.length).toBe(width);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('border always starts and ends with corner characters', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 5, max: 150 }),
          fc.string({ maxLength: 30 }),
          fc.constantFrom('+', '┌', '╔', '#'),
          fc.constantFrom('+', '┐', '╗', '#'),
          (width, title, leftCorner, rightCorner) => {
            const layout = new Layout(80, 24);
            const border = layout.createBorder(width, leftCorner, rightCorner, title);
            expect(border[0]).toBe(leftCorner);
            expect(border[border.length - 1]).toBe(rightCorner);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('border with title contains the title', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 20, max: 100 }),
          fc.string({ minLength: 1, maxLength: 10 }),
          (width, title) => {
            const layout = new Layout(80, 24);
            const border = layout.createBorder(width, '+', '+', title);
            // Title should appear somewhere in the border
            expect(border).toContain(title);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Full Width Panel Properties', () => {
    test('panel always spans entire terminal width', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 300 }), // terminal width
          fc.integer({ min: 20, max: 100 }), // terminal height
          (width, height) => {
            const layout = new Layout(width, height);
            const panel = layout.getFullWidthPanel('Test');

            expect(panel.width).toBe(width);
            expect(panel.x).toBe(1);
            expect(panel.topBorder.length).toBe(width);
            expect(panel.bottomBorder.length).toBe(width);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('content area is always 2 columns narrower than panel', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 300 }),
          fc.integer({ min: 20, max: 100 }),
          (width, height) => {
            const layout = new Layout(width, height);
            const panel = layout.getFullWidthPanel();

            expect(panel.contentWidth).toBe(panel.width - 2);
            expect(panel.contentX).toBe(panel.x + 1);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Side-by-Side Panel Properties', () => {
    test('panels completely cover terminal width without gaps', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 300 }),
          fc.integer({ min: 20, max: 100 }),
          fc.double({ min: 0.2, max: 0.8 }).filter(r => !isNaN(r) && isFinite(r)),
          (width, height, ratio) => {
            const layout = new Layout(width, height);
            const panels = layout.getSideBySidePanels('Left', 'Right', ratio);

            // Right panel should end exactly at terminal width
            const coverage = panels.right.x + panels.right.width - 1;
            expect(coverage).toBe(width);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('panels share exactly one border column', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 300 }),
          fc.integer({ min: 20, max: 100 }),
          fc.double({ min: 0.3, max: 0.7 }).filter(r => !isNaN(r) && isFinite(r)),
          (width, height, ratio) => {
            const layout = new Layout(width, height);
            const panels = layout.getSideBySidePanels('L', 'R', ratio);

            // Right panel should start at left panel's right border
            expect(panels.right.x).toBe(panels.left.rightBorderCol);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('content areas never overlap', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 300 }),
          fc.integer({ min: 20, max: 100 }),
          fc.double({ min: 0.2, max: 0.8 }).filter(r => !isNaN(r) && isFinite(r)),
          (width, height, ratio) => {
            const layout = new Layout(width, height);
            const panels = layout.getSideBySidePanels('L', 'R', ratio);

            const leftEnd = panels.left.contentX + panels.left.contentWidth - 1;
            const rightStart = panels.right.contentX;

            // Content areas should not overlap
            expect(leftEnd).toBeLessThan(rightStart);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('border strings match panel widths', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 300 }),
          fc.integer({ min: 20, max: 100 }),
          fc.double({ min: 0.3, max: 0.7 }).filter(r => !isNaN(r) && isFinite(r)),
          (width, height, ratio) => {
            const layout = new Layout(width, height);
            const panels = layout.getSideBySidePanels('Left', 'Right', ratio);

            expect(panels.left.topBorder.length).toBe(panels.left.width);
            expect(panels.left.bottomBorder.length).toBe(panels.left.width);
            expect(panels.right.topBorder.length).toBe(panels.right.width);
            expect(panels.right.bottomBorder.length).toBe(panels.right.width);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('sum of widths minus shared border equals terminal width', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 300 }),
          fc.integer({ min: 20, max: 100 }),
          fc.double({ min: 0.25, max: 0.75 }).filter(r => !isNaN(r) && isFinite(r)),
          (width, height, ratio) => {
            const layout = new Layout(width, height);
            const panels = layout.getSideBySidePanels('', '', ratio);

            // Sum of widths minus 1 (shared border) should equal terminal width
            const totalWidth = panels.left.width + panels.right.width - 1;
            expect(totalWidth).toBe(width);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Complete Layout Properties', () => {
    test('all panels fit within terminal dimensions', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 80, max: 300 }),
          fc.integer({ min: 30, max: 100 }),  // Increased minimum to 30 since layout needs at least 26 rows
          (width, height) => {
            const layout = new Layout(width, height);
            const fullLayout = layout.calculateLayout();

            // Header should fit
            expect(fullLayout.header.y + fullLayout.header.height - 1).toBeLessThanOrEqual(height);

            // Charts should fit
            expect(fullLayout.charts.execTime.y + fullLayout.charts.execTime.height - 1).toBeLessThanOrEqual(height);
            expect(fullLayout.charts.tokens.y + fullLayout.charts.tokens.height - 1).toBeLessThanOrEqual(height);
            expect(fullLayout.charts.resources.y + fullLayout.charts.resources.height - 1).toBeLessThanOrEqual(height);

            // Logs should fit (logs expand to fill remaining space, so should always be within bounds)
            expect(fullLayout.logs.y + fullLayout.logs.height - 1).toBeLessThanOrEqual(height);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('layout sections do not overlap vertically', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 80, max: 250 }),
          fc.integer({ min: 30, max: 100 }),
          (width, height) => {
            const layout = new Layout(width, height);
            const fullLayout = layout.calculateLayout();

            const headerEnd = fullLayout.header.y + fullLayout.header.height - 1;
            const chartStart = fullLayout.charts.execTime.y;

            // Charts should start after or at header end
            expect(chartStart).toBeGreaterThanOrEqual(headerEnd);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('log height grows with available space', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 50, max: 200 }),
          (extraHeight) => {
            const smallLayout = new Layout(80, 30);
            const largeLayout = new Layout(80, 30 + extraHeight);

            const smallLogs = smallLayout.calculateLayout().logs.height;
            const largeLogs = largeLayout.calculateLayout().logs.height;

            // Larger terminal should have taller log section
            expect(largeLogs).toBeGreaterThanOrEqual(smallLogs);
          }
        ),
        { numRuns: 30 }
      );
    });
  });

  describe('Style Consistency Properties', () => {
    test('all styles produce valid borders', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('ROUNDED', 'SHARP', 'DOUBLE', 'ASCII'),
          fc.integer({ min: 10, max: 100 }),
          (style, width) => {
            const layout = new Layout(80, 24, style);
            const panel = layout.getFullWidthPanel('Test');

            expect(panel.topBorder.length).toBe(80);
            expect(panel.bottomBorder.length).toBe(80);
            expect(panel.topBorder[0]).toBeTruthy();
            expect(panel.bottomBorder[0]).toBeTruthy();
          }
        ),
        { numRuns: 50 }
      );
    });

    test('ASCII style uses only ASCII characters', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 20, max: 100 }),
          (width) => {
            const layout = new Layout(width, 24, 'ASCII');
            const panel = layout.getFullWidthPanel('Test');

            // ASCII style should only use ASCII printable characters
            const isPrintableASCII = (str) => /^[\x20-\x7E]+$/.test(str);
            expect(isPrintableASCII(panel.topBorder)).toBe(true);
            expect(isPrintableASCII(panel.bottomBorder)).toBe(true);

            // Should start and end with +
            expect(panel.topBorder[0]).toBe('+');
            expect(panel.topBorder[panel.topBorder.length - 1]).toBe('+');
            expect(panel.bottomBorder[0]).toBe('+');
            expect(panel.bottomBorder[panel.bottomBorder.length - 1]).toBe('+');

            // Should contain dashes for horizontal borders
            expect(panel.topBorder).toContain('-');
            expect(panel.bottomBorder).toContain('-');
          }
        ),
        { numRuns: 30 }
      );
    });
  });

  describe('Edge Cases', () => {
    test('handles minimum viable terminal sizes', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 20, max: 40 }),
          fc.integer({ min: 10, max: 20 }),
          (width, height) => {
            const layout = new Layout(width, height);

            // Should not throw
            expect(() => layout.calculateLayout()).not.toThrow();

            const fullLayout = layout.calculateLayout();
            expect(fullLayout.header).toBeDefined();
            expect(fullLayout.charts).toBeDefined();
            expect(fullLayout.logs).toBeDefined();
          }
        ),
        { numRuns: 50 }
      );
    });

    test('handles very wide terminals', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 200, max: 500 }),
          (width) => {
            const layout = new Layout(width, 40);
            const fullLayout = layout.calculateLayout();

            // All panels should span full width
            expect(fullLayout.header.panels.right.x + fullLayout.header.panels.right.width - 1).toBe(width);
          }
        ),
        { numRuns: 30 }
      );
    });
  });
});
