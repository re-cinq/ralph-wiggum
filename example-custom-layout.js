/**
 * Example: Custom Layout Configuration
 *
 * This demonstrates how to customize the TUI layout using percentage-based configuration.
 */

const { Layout } = require('./src/layout');

// Example 1: Default layout (what we currently use)
const defaultLayout = new Layout(120, 40);
console.log('Default Layout Configuration:');
console.log(JSON.stringify(defaultLayout.config, null, 2));

// Example 2: Custom layout - More space for logs, less for charts
const customConfig = {
  header: {
    heightPercent: 0.15,        // 15% of terminal height
    minHeight: 6,
    panels: {
      left: {
        widthPercent: 0.7,      // 70% width for Job Info
        title: 'Job Info'
      },
      right: {
        widthPercent: 0.3,      // 30% width for Progress
        title: 'Progress'
      }
    }
  },
  charts: {
    execTime: {
      heightPercent: 0.1,       // 10% of terminal height
      minHeight: 5,
      title: 'Execution Time (s)'
    },
    tokens: {
      heightPercent: 0.1,       // 10% of terminal height
      minHeight: 5,
      title: 'Tokens'
    },
    resources: {
      heightPercent: 0.1,       // 10% of terminal height
      minHeight: 5,
      panels: {
        left: {
          widthPercent: 0.6,    // 60% width for CPU
          title: 'CPU %'
        },
        right: {
          widthPercent: 0.4,    // 40% width for RAM
          title: 'RAM (MB)'
        }
      }
    }
  },
  logs: {
    heightPercent: 0.55,        // 55% of remaining height
    minHeight: 8,
    panels: {
      left: {
        widthPercent: 0.4,      // 40% width for Activity Log
        title: 'Activity Log'
      },
      right: {
        widthPercent: 0.6,      // 60% width for File Changes
        title: 'File Changes'
      }
    }
  }
};

const customLayout = new Layout(120, 40, 'ROUNDED', customConfig);
console.log('\n\nCustom Layout Configuration:');
console.log(JSON.stringify(customLayout.config, null, 2));

// Example 3: Calculate actual layout to see the difference
console.log('\n\nDefault Layout Actual Dimensions:');
const defaultCalculated = defaultLayout.calculateLayout();
console.log({
  header: { y: defaultCalculated.header.y, height: defaultCalculated.header.height },
  execTime: { y: defaultCalculated.charts.execTime.y, height: defaultCalculated.charts.execTime.height },
  tokens: { y: defaultCalculated.charts.tokens.y, height: defaultCalculated.charts.tokens.height },
  resources: { y: defaultCalculated.charts.resources.y, height: defaultCalculated.charts.resources.height },
  logs: { y: defaultCalculated.logs.y, height: defaultCalculated.logs.height }
});

console.log('\n\nCustom Layout Actual Dimensions:');
const customCalculated = customLayout.calculateLayout();
console.log({
  header: { y: customCalculated.header.y, height: customCalculated.header.height },
  execTime: { y: customCalculated.charts.execTime.y, height: customCalculated.charts.execTime.height },
  tokens: { y: customCalculated.charts.tokens.y, height: customCalculated.charts.tokens.height },
  resources: { y: customCalculated.charts.resources.y, height: customCalculated.charts.resources.height },
  logs: { y: customCalculated.logs.y, height: customCalculated.logs.height }
});
