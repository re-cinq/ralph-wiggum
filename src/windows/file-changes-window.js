const { BaseWindow } = require('./base-window');

class FileChangesWindow extends BaseWindow {
  update(data) {
    const { fileLines } = data;

    if (!fileLines || fileLines.length === 0) {
      return;
    }

    // Log widget handles display automatically
    if (this.widget && this.widget.log) {
      fileLines.forEach(line => {
        this.widget.log(this.formatText(line, 'gray'));
      });
    }
  }

  // Legacy draw method for backwards compatibility
  draw(layout, data) {
    // In blessed, log widget manages its own content
  }
}

module.exports = { FileChangesWindow };
