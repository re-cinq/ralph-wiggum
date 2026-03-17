const { BaseWindow } = require('./base-window');

class ActivityLogWindow extends BaseWindow {
  update(data) {
    const { logLines } = data;

    if (!logLines || logLines.length === 0) {
      return;
    }

    // Log widget handles display automatically, just log the messages
    if (this.widget && this.widget.log) {
      logLines.forEach(line => {
        const colors = {
          error: 'red',
          warning: 'yellow',
          success: 'green',
          info: 'white'
        };
        const color = colors[line.level] || 'white';
        const logMessage = this.formatText(line.message, color);
        this.widget.log(logMessage);
      });
    }
  }

  // Legacy draw method for backwards compatibility
  draw(layout, data) {
    // In blessed, log widget manages its own content
    // Just ensure widget is ready
  }
}

module.exports = { ActivityLogWindow };
