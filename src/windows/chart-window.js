const { BaseWindow } = require('./base-window');

class ChartWindow extends BaseWindow {
  update(data, color = 'cyan') {
    const { chartData } = data;

    if (!chartData || chartData.length === 0) {
      return;
    }

    // Filter out invalid values
    const validData = chartData.filter(val =>
      typeof val === 'number' && isFinite(val)
    );

    if (validData.length > 0 && this.widget && this.widget.setData) {
      this.widget.setData([{
        title: 'Data',
        x: validData.map((_, i) => i.toString()),
        y: validData,
        style: { line: color }
      }]);
    }
  }

  // Legacy draw method for backwards compatibility
  draw(layout, data, colorFunc, chartColor, colorName, title) {
    this.update(data, colorName || 'cyan');
  }
}

module.exports = { ChartWindow };
