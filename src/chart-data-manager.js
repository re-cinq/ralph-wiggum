class ChartDataManager {
  constructor(maxHistory = 50) {
    this.maxHistory = maxHistory;
    this.executionTimes = [];
    this.tokenInputs = [];
    this.tokenOutputs = [];
  }

  addData(executionTime, inputTokens, outputTokens) {
    this.executionTimes.push(executionTime / 1000);
    this.tokenInputs.push(inputTokens);
    this.tokenOutputs.push(outputTokens);

    // Keep limited history
    if (this.executionTimes.length > this.maxHistory) {
      this.executionTimes.shift();
      this.tokenInputs.shift();
      this.tokenOutputs.shift();
    }
  }

  getExecutionTimes() {
    return this.executionTimes;
  }

  getTokenInputs() {
    return this.tokenInputs;
  }

  getTokenOutputs() {
    return this.tokenOutputs;
  }

  getData() {
    return {
      executionTimes: this.executionTimes,
      tokenInputs: this.tokenInputs,
      tokenOutputs: this.tokenOutputs
    };
  }

  restore(data) {
    if (data) {
      this.executionTimes = data.executionTimes || [];
      this.tokenInputs = data.tokenInputs || [];
      this.tokenOutputs = data.tokenOutputs || [];
    }
  }
}

module.exports = { ChartDataManager };
