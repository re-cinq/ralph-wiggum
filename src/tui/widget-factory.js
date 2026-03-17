const blessed = require('blessed');
const contrib = require('blessed-contrib');

function createScreen() {
  return blessed.screen({
    smartCSR: true,
    title: 'Doc Loop Monitor',
    fullUnicode: true
  });
}

function createToolbar(screen, jobName) {
  const toolbar = blessed.box({
    parent: screen,
    top: 0,
    left: 0,
    width: '100%',
    height: 1,
    style: { inverse: true }
  });

  const label = blessed.text({
    parent: toolbar,
    left: 1,
    top: 0,
    content: ` Doc Loop - ${jobName} `,
    style: { inverse: true }
  });

  // Mouse toggle button - allows text selection when off
  const mouseButton = blessed.button({
    parent: toolbar,
    right: 12,
    top: 0,
    width: 9,
    height: 1,
    content: ' MOUSE ',
    mouse: true,
    keys: true,
    style: {
      bold: true,
      hover: { underline: true },
      focus: { underline: true }
    }
  });

  // Main control button (START/STOP/CANCEL)
  const controlButton = blessed.button({
    parent: toolbar,
    right: 1,
    top: 0,
    width: 10,
    height: 1,
    content: ' START ',
    mouse: true,
    keys: true,
    style: {
      bold: true,
      hover: { underline: true },
      focus: { underline: true }
    }
  });

  return { toolbar, label, controlButton, mouseButton };
}

function createGridContainer(screen) {
  return blessed.box({
    parent: screen,
    top: 1,
    left: 0,
    width: '100%',
    height: '100%-1'
  });
}

function createGrid(container) {
  return new contrib.grid({
    rows: 24,
    cols: 12,
    screen: container
  });
}

function createWidgets(grid) {
  return {
    jobInfo: grid.set(0, 0, 5, 6, blessed.box, {
      label: ' Job Info ',
      border: { type: 'round' },
      tags: true
    }),

    progress: grid.set(0, 6, 5, 6, blessed.box, {
      label: ' Progress ',
      border: { type: 'round' },
      tags: true
    }),

    aiOutput: grid.set(5, 0, 7, 8, blessed.log, {
      label: ' AI Output ',
      border: { type: 'round' },
      tags: true,
      mouse: true,
      keys: true,
      vi: true,
      scrollable: true,
      alwaysScroll: true,
      scrollbar: {
        ch: '|',
        style: { inverse: true }
      }
    }),

    checklist: grid.set(5, 8, 7, 4, blessed.list, {
      label: ' Checklist ',
      border: { type: 'round' },
      tags: true,
      mouse: true,
      keys: true,
      vi: true,
      scrollable: true,
      alwaysScroll: true,
      scrollbar: {
        ch: '|',
        style: { inverse: true }
      },
      style: {
        selected: { inverse: true }
      }
    }),

    execTime: grid.set(12, 0, 3, 6, contrib.sparkline, {
      label: ' Execution Time (s) ',
      tags: true,
      border: { type: 'round' }
    }),

    tokensIn: grid.set(12, 6, 3, 6, contrib.sparkline, {
      label: ' Tokens In ',
      tags: true,
      border: { type: 'round' }
    }),

    cpu: grid.set(15, 0, 3, 6, contrib.sparkline, {
      label: ' CPU % ',
      tags: true,
      border: { type: 'round' }
    }),

    tokensOut: grid.set(15, 6, 3, 6, contrib.sparkline, {
      label: ' Tokens Out ',
      tags: true,
      border: { type: 'round' }
    }),

    activityLog: grid.set(18, 0, 6, 6, blessed.log, {
      label: ' Activity Log ',
      border: { type: 'round' },
      tags: true,
      mouse: true,
      keys: true,
      vi: true,
      scrollable: true,
      alwaysScroll: true,
      scrollbar: {
        ch: '|',
        style: { inverse: true }
      }
    }),

    fileChanges: grid.set(18, 6, 6, 6, blessed.log, {
      label: ' File Changes ',
      border: { type: 'round' },
      tags: true,
      mouse: true,
      keys: true,
      vi: true,
      scrollable: true,
      alwaysScroll: true,
      scrollbar: {
        ch: '|',
        style: { inverse: true }
      }
    })
  };
}

module.exports = {
  createScreen,
  createToolbar,
  createGridContainer,
  createGrid,
  createWidgets
};
