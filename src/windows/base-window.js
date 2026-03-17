const blessed = require('blessed');

class BaseWindow {
  constructor(widget) {
    this.widget = widget;
  }

  /**
   * Format text with blessed tags
   */
  formatText(text, color = 'white', bold = false) {
    const style = bold ? `{${color}-fg}{bold}${text}{/bold}{/${color}-fg}` : `{${color}-fg}${text}{/${color}-fg}`;
    return style;
  }

  /**
   * Set widget content
   */
  setContent(content) {
    if (this.widget && this.widget.setContent) {
      this.widget.setContent(content);
    }
  }

  /**
   * Get the widget instance
   */
  getWidget() {
    return this.widget;
  }

  /**
   * Update widget (to be overridden by subclasses)
   */
  update(data) {
    throw new Error('update() must be implemented by subclass');
  }
}

module.exports = { BaseWindow };
