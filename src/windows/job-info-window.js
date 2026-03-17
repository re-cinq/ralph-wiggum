const { BaseWindow } = require('./base-window');

class JobInfoWindow extends BaseWindow {
  update(data) {
    const { jobName, elapsed, remaining, progress, totalTokens, totalCost, iterations, status, errors, lastResult } = data;

    const content = [
      `${this.formatText('Elapsed:', 'cyan')} ${this.formatText(elapsed + 'm', 'white', true)}  ${this.formatText('Left:', 'green')} ${this.formatText(remaining + 'm', 'white', true)}  ${this.formatText('Done:', 'yellow')} ${this.formatText(progress + '%', 'white', true)}`,
      '',
      `${this.formatText('Tokens:', 'magenta')} ${this.formatText(totalTokens.toLocaleString(), 'white', true)}  ${this.formatText('Cost:', 'green')} ${this.formatText('$' + totalCost.toFixed(4), 'white', true)}  ${this.formatText('Iter:', 'cyan')} ${this.formatText(iterations.toString(), 'white', true)}`,
      '',
      `${this.formatText('Status:', 'yellow')} ${errors > 0 ? this.formatText(status, 'red', true) : this.formatText(status, 'green', true)}`,
    ];

    if (lastResult && lastResult.text) {
      content.push('');
      const color = lastResult.isError ? 'red' : 'green';
      content.push(this.formatText(`Last Result (iter ${iterations}) ${lastResult.cost}`, color, true));
      content.push(this.formatText(lastResult.text.split('\n')[0].substring(0, 60), 'gray'));
      if (lastResult.text.split('\n')[1]) {
        content.push(this.formatText(lastResult.text.split('\n')[1].substring(0, 60), 'gray'));
      }
    } else {
      content.push('');
      content.push(this.formatText('No iterations yet', 'gray'));
    }

    this.setContent(content.join('\n'));
  }

  // Legacy draw method for backwards compatibility
  draw(layout, data) {
    this.update(data);
  }
}

module.exports = { JobInfoWindow };
