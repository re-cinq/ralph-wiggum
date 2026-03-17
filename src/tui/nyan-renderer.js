const { CAT_FRAMES, ERROR_CAT } = require('./constants');

const RAINBOW_COLORS = ['red', 'yellow', 'green', 'cyan', 'blue', 'magenta'];

class NyanRenderer {
  constructor() {
    this.frame = 0;
    this.rainbowOffset = 0;
    this.rainbowLength = 1;
  }

  advance() {
    this.frame = (this.frame + 1) % CAT_FRAMES.length;
    this.rainbowOffset = (this.rainbowOffset + 1) % 2;
    if (this.rainbowLength < 36) {
      this.rainbowLength++;
    }
  }

  createTrailLine(length, colorIndex) {
    const chars = '~=';
    const color = RAINBOW_COLORS[colorIndex % RAINBOW_COLORS.length];
    let line = '';
    for (let i = 0; i < length; i++) {
      line += chars[(i + this.rainbowOffset) % chars.length];
    }
    return `{${color}-fg}${line}{/${color}-fg}`;
  }

  render(isError = false) {
    const catLines = isError ? ERROR_CAT : CAT_FRAMES[this.frame];

    return catLines.map((catLine, index) => {
      const trail = this.createTrailLine(this.rainbowLength, index);
      return trail + catLine;
    });
  }
}

module.exports = { NyanRenderer };
