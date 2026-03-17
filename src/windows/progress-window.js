const { BaseWindow } = require("./base-window");

const RAINBOW_COLORS = ['red', 'yellow', 'green', 'cyan', 'blue', 'magenta'];

const CAT_FRAMES = [
  [
    '_,------,   ',
    '_|  /\\_/\\  ',
    '^|__( ^ .^) ',
    '    ""  ""  '
  ],
  [
    '_,------,   ',
    '_|  /\\_/\\  ',
    '~|__( - .-) ',
    '     ""  "" '
  ],
  [
    '_,------,   ',
    '_|  /\\_/\\  ',
    '^|__( ^ .^) ',
    '    ""  ""  '
  ],
  [
    '_,------,   ',
    '_|  /\\_/\\  ',
    '~|__( o .o) ',
    '     ""  "" '
  ]
];

const ERROR_CAT = [
  '_,------,   ',
  '_|  /\\_/\\  ',
  'x|__( x .x) ',
  '    ""  ""  '
];

class ProgressWindow extends BaseWindow {
  constructor(widget) {
    super(widget);
    this.rainbowOffset = 0;
    this.rainbowLength = 1;
  }

  createRainbowLine(length) {
    const chars = '_-';
    let line = '';
    for (let i = 0; i < length; i++) {
      const color = RAINBOW_COLORS[(i + this.rainbowOffset) % RAINBOW_COLORS.length];
      const char = chars[(i + this.rainbowOffset) % chars.length];
      line += this.formatText(char, color);
    }
    return line;
  }

  update(data) {
    const { nyanFrame, errors, successRate } = data;

    this.rainbowOffset = (this.rainbowOffset + 1) % 2;
    if (this.rainbowLength < 36) {
      this.rainbowLength++;
    }

    const catLines = errors > 0 ? ERROR_CAT : CAT_FRAMES[nyanFrame];
    const catColor = errors > 0 ? 'red' : 'white';

    const lines = [];
    lines.push('');

    for (let i = 0; i < catLines.length; i++) {
      const rainbow = this.createRainbowLine(this.rainbowLength);
      const cat = this.formatText(catLines[i], catColor);
      lines.push(rainbow + cat);
    }

    lines.push('');
    lines.push(`${this.formatText('Success:', 'cyan')} ${this.formatText(successRate + '%', 'white', true)}  ${this.formatText('Errors:', 'red')} ${this.formatText(errors.toString(), 'white', true)}`);

    this.setContent(lines.join('\n'));
  }

  // Legacy draw method for backwards compatibility
  draw(layout, data) {
    this.update(data);
  }
}

module.exports = { ProgressWindow };
