// Rainbow colors for nyan cat
const RAINBOW_COLORS = ['red', 'yellow', 'green', 'cyan', 'blue', 'magenta'];

// Nyan Cat frames (mocha style)
const CAT_FRAMES = [
  ['_,------,   ', '_|  /\\_/\\  ', '^|__( ^ .^) ', '    ""  ""  '],
  ['_,------,   ', '_|  /\\_/\\  ', '~|__( - .-) ', '     ""  "" '],
  ['_,------,   ', '_|  /\\_/\\  ', '^|__( ^ .^) ', '    ""  ""  '],
  ['_,------,   ', '_|  /\\_/\\  ', '~|__( o .o) ', '     ""  "" ']
];

const ERROR_CAT = ['_,------,   ', '_|  /\\_/\\  ', 'x|__( x .x) ', '    ""  ""  '];

// Claude Sonnet 4 pricing
const COST_PER_1M_INPUT = 3.00;
const COST_PER_1M_OUTPUT = 15.00;

// History limits
const MAX_FILE_CHANGES = 50;
const MAX_ACTIVITY_LOG = 100;
const MAX_CHART_HISTORY = 50;

module.exports = {
  RAINBOW_COLORS,
  CAT_FRAMES,
  ERROR_CAT,
  COST_PER_1M_INPUT,
  COST_PER_1M_OUTPUT,
  MAX_FILE_CHANGES,
  MAX_ACTIVITY_LOG,
  MAX_CHART_HISTORY
};
