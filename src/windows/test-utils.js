// Shared test utilities for window property-based tests

/**
 * Mock terminal that tracks all operations
 * @returns {Proxy} A mock terminal object
 */
function createMockTerminal() {
  const state = {
    operations: [],
    width: 80,
    height: 40
  };

  const handler = {
    apply: (target, thisArg, args) => {
      if (args.length > 0) {
        state.operations.push({ type: 'text', text: args[0] });
      }
      return proxy;
    },

    get: (target, prop) => {
      if (prop in state) {
        return state[prop];
      }

      if (prop === 'moveTo') {
        return (x, y) => {
          state.operations.push({ type: 'moveTo', x, y });
          return proxy;
        };
      }

      if (prop === 'reset') {
        return () => {
          state.operations = [];
        };
      }

      if (prop === 'getMoveToCalls') {
        return () => state.operations.filter(op => op.type === 'moveTo');
      }

      const colors = ['cyan', 'yellow', 'red', 'green', 'blue', 'magenta', 'gray', 'white', 'black'];
      if (colors.includes(prop)) {
        const colorFn = (text) => {
          if (text !== undefined) {
            state.operations.push({ type: 'text', text });
          }
          return proxy;
        };
        return new Proxy(colorFn, handler);
      }

      const modifiers = ['bold', 'dim', 'italic', 'underline'];
      const backgrounds = ['bgCyan', 'bgYellow', 'bgRed', 'bgGreen', 'bgBlue', 'bgMagenta', 'bgWhite', 'bgBlack'];
      if (modifiers.includes(prop) || backgrounds.includes(prop)) {
        return proxy;
      }

      return undefined;
    }
  };

  const proxy = new Proxy(function() {}, handler);
  return proxy;
}

module.exports = { createMockTerminal };
