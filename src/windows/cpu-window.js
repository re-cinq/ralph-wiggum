const { BaseWindow } = require('./base-window');

class CpuWindow extends BaseWindow {
  update(data) {
    const { chartData } = data;

    if (!chartData || chartData.length === 0) {
      return;
    }

    const validData = chartData.filter(val =>
      typeof val === 'number' && isFinite(val)
    );

    if (validData.length > 0 && this.widget && this.widget.setData) {
      this.widget.setData([{
        title: 'CPU',
        x: validData.map((_, i) => i.toString()),
        y: validData,
        style: { line: 'magenta' }
      }]);
    }
  }

  // Legacy draw method for backwards compatibility
  draw(layout, data) {
    this.update(data);
  }
}

module.exports = { CpuWindow };
