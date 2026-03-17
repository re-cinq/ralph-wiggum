/**
 * Border utility functions for TUI layout
 * These functions calculate border positions and widths for various panels
 */

/**
 * Create a horizontal border string
 * @param {number} startCol - Starting column (1-indexed)
 * @param {number} endCol - Ending column (inclusive, 1-indexed)
 * @param {string} leftChar - Left corner character
 * @param {string} fillChar - Fill character (usually ─)
 * @param {string} rightChar - Right corner character
 * @returns {string} Border string
 */
function createHorizontalBorder(startCol, endCol, leftChar, fillChar, rightChar) {
  if (startCol < 1 || endCol < startCol) {
    throw new Error(`Invalid border range: ${startCol} to ${endCol}`);
  }

  const totalWidth = endCol - startCol + 1;
  if (totalWidth < 2) {
    throw new Error(`Border too narrow: ${totalWidth} columns`);
  }

  return leftChar + fillChar.repeat(totalWidth - 2) + rightChar;
}

/**
 * Calculate panel dimensions for split layout
 * @param {number} totalWidth - Total available width
 * @param {number} splitCount - Number of panels (2 for side-by-side)
 * @returns {Array<{start: number, end: number, width: number}>} Panel dimensions
 */
function calculateSplitPanels(totalWidth, splitCount = 2) {
  if (totalWidth < splitCount * 2) {
    throw new Error(`Width ${totalWidth} too small for ${splitCount} panels`);
  }

  const panels = [];
  const panelWidth = Math.floor(totalWidth / splitCount);

  for (let i = 0; i < splitCount; i++) {
    const start = i * panelWidth + 1;
    const end = i === splitCount - 1 ? totalWidth : (i + 1) * panelWidth;
    panels.push({
      start,
      end,
      width: end - start + 1
    });
  }

  return panels;
}

/**
 * Validate that borders don't overlap
 * @param {Array<{start: number, end: number}>} panels - Panel definitions
 * @returns {boolean} True if valid
 */
function validateNonOverlapping(panels) {
  for (let i = 0; i < panels.length - 1; i++) {
    const current = panels[i];
    const next = panels[i + 1];

    // Next panel should start where current ends or at current.end + 1
    if (next.start < current.end) {
      return false;
    }
  }
  return true;
}

/**
 * Get border dimensions for header panels
 * @param {number} width - Terminal width
 * @param {number} leftRatio - Ratio for left panel (0-1)
 * @returns {{left: Object, right: Object}} Panel dimensions
 */
function getHeaderPanelDimensions(width, leftRatio = 0.65) {
  const leftWidth = Math.floor(width * leftRatio);

  return {
    left: {
      start: 1,
      end: leftWidth,
      width: leftWidth,
      topBorder: createHorizontalBorder(1, leftWidth, '┌', '─', '┐'),
      bottomBorder: createHorizontalBorder(1, leftWidth, '└', '─', '┘')
    },
    right: {
      start: leftWidth,
      end: width,
      width: width - leftWidth + 1,
      topBorder: createHorizontalBorder(leftWidth, width, '┌', '─', '┐'),
      bottomBorder: createHorizontalBorder(leftWidth, width, '└', '─', '┘')
    }
  };
}

/**
 * Get border dimensions for full-width chart
 * @param {number} width - Terminal width
 * @param {string} title - Chart title
 * @returns {Object} Border dimensions
 */
function getFullWidthChartDimensions(width, title = '') {
  const titleStr = title ? `─ ${title} ` : '';
  const fillLength = width - titleStr.length - 2;

  return {
    start: 1,
    end: width,
    width: width,
    topBorder: '┌' + titleStr + '─'.repeat(Math.max(0, fillLength)) + '┐',
    bottomBorder: '└' + '─'.repeat(width - 2) + '┘'
  };
}

/**
 * Get border dimensions for side-by-side charts
 * @param {number} width - Terminal width
 * @param {string} leftTitle - Left chart title
 * @param {string} rightTitle - Right chart title
 * @returns {{left: Object, right: Object}} Chart dimensions
 */
function getSideBySideChartDimensions(width, leftTitle = '', rightTitle = '') {
  const halfWidth = Math.floor(width / 2);
  const rightWidth = width - halfWidth + 1;

  const leftTitleStr = leftTitle ? `─ ${leftTitle} ` : '';
  const leftFillLength = halfWidth - leftTitleStr.length - 2;

  const rightTitleStr = rightTitle ? `─ ${rightTitle} ` : '';
  const rightFillLength = rightWidth - rightTitleStr.length - 2;

  return {
    left: {
      start: 1,
      end: halfWidth,
      width: halfWidth,
      topBorder: '┌' + leftTitleStr + '─'.repeat(Math.max(0, leftFillLength)) + '┐',
      bottomBorder: '└' + '─'.repeat(halfWidth - 2) + '┘'
    },
    right: {
      start: halfWidth,
      end: width,
      width: rightWidth,
      topBorder: '┌' + rightTitleStr + '─'.repeat(Math.max(0, rightFillLength)) + '┐',
      bottomBorder: '└' + '─'.repeat(rightWidth - 2) + '┘'
    }
  };
}

module.exports = {
  createHorizontalBorder,
  calculateSplitPanels,
  validateNonOverlapping,
  getHeaderPanelDimensions,
  getFullWidthChartDimensions,
  getSideBySideChartDimensions
};
