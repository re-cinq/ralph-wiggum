class TUIFrame {
  constructor(term, style) {
    this.term = term;
    this.style = style;
  }

  draw({ x, y, width, height, color, topBorder, bottomBorder, rightBorderCol, clearContent = false, title, colorName, skipLeftBorder = false }) {
    const rightX = rightBorderCol || (x + width - 1);
    const contentX = x + 1;
    const contentWidth = rightX - x - 1;
    const borderX = skipLeftBorder ? x - 1 : x;

    // Draw top border
    this.term.moveTo(x, y);
    this.term(topBorder);

    if (title && colorName) {
      const horz = this.style?.HORIZONTAL || '─';
      const titleX = skipLeftBorder ? x : x + 1;
      this.term.moveTo(titleX, y);
      this.term(horz);
      const bgColor = 'bg' + colorName.charAt(0).toUpperCase() + colorName.slice(1);
      this.term.white.bold[bgColor](` ${title} `);
    }

    for (let i = 1; i < height - 1; i++) {
      if (!skipLeftBorder) {
        this.term.moveTo(borderX, y + i);
        this.term(this.style.VERTICAL);
      }
      this.term.moveTo(rightX, y + i);
      this.term(this.style.VERTICAL);

      if (clearContent) {
        this.term.moveTo(contentX, y + i);
        this.term(' '.repeat(contentWidth));
      }
    }

    this.term.moveTo(x, y + height - 1);
    this.term(bottomBorder);

    return { contentX, contentY: y + 1, contentWidth, contentHeight: height - 2 };
  }
}

module.exports = { TUIFrame };
