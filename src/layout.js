/**
 * TUI Layout Manager
 * Handles all layout calculations and border rendering
 *
 * Layout Philosophy:
 * - Borders occupy specific columns (1-indexed)
 * - Adjacent panels share their border column
 * - Content area is inside borders (not including border columns)
 */

const BORDER_CHARS = {
  // Dooit-style: rounded corners with clean lines (default)
  ROUNDED: {
    TOP_LEFT: '╭',
    TOP_RIGHT: '╮',
    BOTTOM_LEFT: '╰',
    BOTTOM_RIGHT: '╯',
    HORIZONTAL: '─',
    VERTICAL: '│'
  },
  // Sharp corners (classic box drawing)
  SHARP: {
    TOP_LEFT: '┌',
    TOP_RIGHT: '┐',
    BOTTOM_LEFT: '└',
    BOTTOM_RIGHT: '┘',
    HORIZONTAL: '─',
    VERTICAL: '│'
  },
  // Double lines (bold look)
  DOUBLE: {
    TOP_LEFT: '╔',
    TOP_RIGHT: '╗',
    BOTTOM_LEFT: '╚',
    BOTTOM_RIGHT: '╝',
    HORIZONTAL: '═',
    VERTICAL: '║'
  },
  // ASCII-only (for compatibility)
  ASCII: {
    TOP_LEFT: '+',
    TOP_RIGHT: '+',
    BOTTOM_LEFT: '+',
    BOTTOM_RIGHT: '+',
    HORIZONTAL: '-',
    VERTICAL: '|'
  }
};

class Layout {
  constructor(terminalWidth, terminalHeight, style = 'ROUNDED', config = null) {
    this.width = terminalWidth;
    this.height = terminalHeight;
    this.debug = false; // Enable for debugging
    this.style = BORDER_CHARS[style] || BORDER_CHARS.ROUNDED;

    // Default layout configuration with percentages
    this.config = config || {
      header: {
        heightPercent: 0.2,        // 20% of terminal height (min 8 lines)
        minHeight: 8,
        panels: {
          left: {
            widthPercent: 0.65,     // 65% width for Job Info
            title: 'Job Info'
          },
          right: {
            widthPercent: 0.34,     // 34% width for Progress
            title: 'Progress'
          }
        }
      },
      charts: {
        execTime: {
          heightPercent: 0.15,      // 15% of terminal height (min 6 lines)
          minHeight: 6,
          title: 'Execution Time (s)'
        },
        tokens: {
          heightPercent: 0.15,      // 15% of terminal height (min 6 lines)
          minHeight: 6,
          title: 'Tokens'
        },
        resources: {
          heightPercent: 0.15,      // 15% of terminal height (min 6 lines)
          minHeight: 6,
          panels: {
            left: {
              widthPercent: 0.5,    // 50% width for CPU
              title: 'CPU %'
            },
            right: {
              widthPercent: 0.5,    // 50% width for RAM
              title: 'RAM (MB)'
            }
          }
        }
      },
      logs: {
        heightPercent: 0.35,        // 35% of remaining height (min 4 lines)
        minHeight: 4,
        panels: {
          left: {
            widthPercent: 0.5,      // 50% width for Activity Log
            title: 'Activity Log'
          },
          right: {
            widthPercent: 0.5,      // 50% width for File Changes
            title: 'File Changes'
          }
        }
      }
    };
  }

  /**
   * Log debug information if enabled
   */
  log(message, data = null) {
    if (this.debug) {
      console.error(`[Layout] ${message}`, data || '');
    }
  }

  /**
   * Create a horizontal border line
   * @param {number} width - Total width of the border (including corners)
   * @param {string} leftCorner - Left corner character
   * @param {string} rightCorner - Right corner character
   * @param {string} title - Optional title to embed in border
   * @returns {string} Border string
   */
  createBorder(width, leftCorner, rightCorner, title = '') {
    if (width < 2 || !isFinite(width)) {
      throw new Error(`Border width must be at least 2 and finite, got ${width}`);
    }

    const titleStr = title ? ` ${title} ` : '';
    const fillWidth = width - 2 - titleStr.length;

    if (fillWidth < 0) {
      // Title too long, truncate
      const maxTitleLen = width - 4;
      if (maxTitleLen < 1) {
        // Width too narrow for any title
        return leftCorner + this.style.HORIZONTAL.repeat(Math.max(0, width - 2)) + rightCorner;
      }
      const truncated = title.substring(0, maxTitleLen);
      return leftCorner + ` ${truncated} ` + rightCorner;
    }

    if (!isFinite(fillWidth) || fillWidth < 0) {
      // Safety check - use minimum border
      return leftCorner + rightCorner;
    }

    const border = leftCorner + titleStr + this.style.HORIZONTAL.repeat(fillWidth) + rightCorner;

    this.log('Created border', { width, title, length: border.length });
    return border;
  }

  /**
   * Calculate dimensions for a full-width panel
   * @param {string} title - Panel title
   * @returns {Object} Panel dimensions and borders
   */
  getFullWidthPanel(title = '') {
    const result = {
      x: 1,                    // Start column
      width: this.width,       // Total width including borders
      contentX: 2,             // Where content starts (after left border)
      contentWidth: this.width - 2,  // Content area width
      topBorder: this.createBorder(this.width, this.style.TOP_LEFT, this.style.TOP_RIGHT),
      bottomBorder: this.createBorder(this.width, this.style.BOTTOM_LEFT, this.style.BOTTOM_RIGHT)
    };

    this.log('Full width panel', result);
    return result;
  }

  /**
   * Calculate dimensions for two side-by-side panels
   * Key insight: Panels share the middle border column
   *
   * Example with width=10:
   * Panel 1: columns 1-5 (width=5)
   * Panel 2: columns 5-10 (width=6, starts at shared column 5)
   *
   * @param {string} leftTitle - Left panel title
   * @param {string} rightTitle - Right panel title
   * @param {number} leftRatio - Ratio for left panel (0-1), default 0.5
   * @returns {{left: Object, right: Object}} Panel dimensions
   */
  getSideBySidePanels(leftTitle = '', rightTitle = '', leftRatio = 0.5) {
    // Validate and clamp ratio
    const safeRatio = Math.max(0.1, Math.min(0.9, isFinite(leftRatio) ? leftRatio : 0.5));

    // Calculate split point (this column belongs to left panel's right border)
    const splitCol = Math.max(2, Math.floor(this.width * safeRatio));

    // Left panel: from column 1 to splitCol (inclusive)
    const leftWidth = Math.max(2, splitCol);

    // Right panel: from splitCol (shared border) to width (inclusive)
    const rightWidth = Math.max(2, this.width - splitCol + 1);

    this.log('Side-by-side split', {
      totalWidth: this.width,
      splitCol,
      leftWidth,
      rightWidth,
      sum: leftWidth + rightWidth - 1,  // -1 because of shared column
      shouldEqual: this.width
    });

    const result = {
      left: {
        x: 1,
        width: leftWidth,
        contentX: 2,
        contentWidth: leftWidth - 2,
        rightBorderCol: splitCol,  // Explicitly track right border column
        topBorder: this.createBorder(leftWidth, this.style.TOP_LEFT, this.style.TOP_RIGHT),
        bottomBorder: this.createBorder(leftWidth, this.style.BOTTOM_LEFT, this.style.BOTTOM_RIGHT)
      },
      right: {
        x: splitCol,  // Starts at the shared border column
        width: rightWidth,
        contentX: splitCol + 1,  // Content starts after the shared border
        contentWidth: rightWidth - 2,
        topBorder: this.createBorder(rightWidth, this.style.TOP_LEFT, this.style.TOP_RIGHT),
        bottomBorder: this.createBorder(rightWidth, this.style.BOTTOM_LEFT, this.style.BOTTOM_RIGHT)
      }
    };

    // Validate that panels don't leave gaps or overlap incorrectly
    const coverage = result.right.x + result.right.width - 1;
    if (coverage !== this.width) {
      throw new Error(`Panel coverage error: expected ${this.width}, got ${coverage}`);
    }

    this.log('Left panel', result.left);
    this.log('Right panel', result.right);

    return result;
  }

  /**
   * Calculate the complete TUI layout
   * @returns {Object} Complete layout specification
   */
  calculateLayout() {
    const cfg = this.config;

    // Calculate heights based on percentages and minimums
    const calcHeight = (heightPercent, minHeight) => {
      return Math.max(minHeight, Math.floor(this.height * heightPercent));
    };

    const headerHeight = calcHeight(cfg.header.heightPercent, cfg.header.minHeight);
    const execTimeHeight = calcHeight(cfg.charts.execTime.heightPercent, cfg.charts.execTime.minHeight);
    const tokensHeight = calcHeight(cfg.charts.tokens.heightPercent, cfg.charts.tokens.minHeight);
    const resourcesHeight = calcHeight(cfg.charts.resources.heightPercent, cfg.charts.resources.minHeight);

    // Calculate Y positions
    const headerY = 1;
    const execTimeY = headerY + headerHeight;
    const tokensY = execTimeY + execTimeHeight;
    const resourcesY = tokensY + tokensHeight;
    const logsY = resourcesY + resourcesHeight;

    // Calculate logs height as remaining space (with minimum)
    const logHeight = Math.max(
      cfg.logs.minHeight,
      this.height - logsY + 1
    );

    const layout = {
      header: {
        y: headerY,
        height: headerHeight,
        panels: this.getSideBySidePanels(
          cfg.header.panels.left.title,
          cfg.header.panels.right.title,
          cfg.header.panels.left.widthPercent
        )
      },
      charts: {
        execTime: {
          y: execTimeY,
          height: execTimeHeight,
          panel: this.getFullWidthPanel(cfg.charts.execTime.title)
        },
        tokens: {
          y: tokensY,
          height: tokensHeight,
          panel: this.getFullWidthPanel(cfg.charts.tokens.title)
        },
        resources: {
          y: resourcesY,
          height: resourcesHeight,
          panels: this.getSideBySidePanels(
            cfg.charts.resources.panels.left.title,
            cfg.charts.resources.panels.right.title,
            cfg.charts.resources.panels.left.widthPercent
          )
        }
      },
      logs: {
        y: logsY,
        height: logHeight,
        panels: this.getSideBySidePanels(
          cfg.logs.panels.left.title,
          cfg.logs.panels.right.title,
          cfg.logs.panels.left.widthPercent
        )
      }
    };

    this.log('Complete layout calculated', {
      terminalSize: `${this.width}x${this.height}`,
      headerY: layout.header.y,
      execTimeY,
      tokensY,
      resourcesY,
      logsY,
      logHeight
    });

    return layout;
  }

  /**
   * Enable debug mode
   */
  enableDebug() {
    this.debug = true;
    return this;
  }
}

module.exports = { Layout, BORDER_CHARS };
