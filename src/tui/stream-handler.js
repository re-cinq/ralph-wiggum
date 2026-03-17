class StreamHandler {
  constructor(onText, onTool, onResult, onError) {
    this.onText = onText;
    this.onTool = onTool;
    this.onResult = onResult;
    this.onError = onError;
    this.buffer = '';
  }

  processChunk(chunk) {
    if (!chunk) return;

    this.buffer += chunk;
    const lines = this.buffer.split('\n');

    // Keep the last incomplete line in the buffer
    this.buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      this.processLine(line);
    }
  }

  reset() {
    this.buffer = '';
  }

  processLine(line) {
    let json;
    try {
      json = JSON.parse(line);
    } catch (e) {
      // Non-JSON output (verbose mode diagnostics) - show as dimmed text
      if (this.onText && line.trim()) {
        this.onText(`[verbose] ${line}`);
      }
      return;
    }

    // Claude CLI stream-json format uses different event types
    switch (json.type) {
      case 'assistant':
        this.handleAssistantMessage(json);
        break;
      case 'result':
        this.handleResult(json);
        break;
      case 'error':
        this.handleError(json);
        break;
      // Anthropic API streaming format (fallback)
      case 'content_block_delta':
        this.handleTextDelta(json);
        break;
      case 'content_block_start':
        this.handleContentBlockStart(json);
        break;
    }
  }

  handleAssistantMessage(json) {
    const content = json.message?.content;
    if (!content || !Array.isArray(content)) return;

    for (const block of content) {
      if (block.type === 'text' && block.text && this.onText) {
        this.onText(block.text);
      } else if (block.type === 'tool_use' && this.onTool) {
        this.onTool(block.name, block.input);
      }
    }
  }

  handleTextDelta(json) {
    if (json.delta?.text && this.onText) {
      this.onText(json.delta.text);
    }
  }

  handleContentBlockStart(json) {
    if (json.content_block?.type === 'tool_use' && this.onTool) {
      this.onTool(json.content_block.name);
    }
  }

  handleResult(json) {
    if (!this.onResult) return;

    const cost = json.cost_usd ? `$${json.cost_usd.toFixed(4)}` : '';
    const usage = json.usage;

    if (!usage) {
      this.onResult({ cost, inputTokens: 0, outputTokens: 0 });
      return;
    }

    this.onResult({
      cost,
      inputTokens: usage.input_tokens || 0,
      outputTokens: usage.output_tokens || 0
    });
  }

  handleError(json) {
    if (!this.onError) return;

    const errorMsg = json.error?.message || JSON.stringify(json.error) || 'Unknown error';
    this.onError(errorMsg);
  }
}

module.exports = { StreamHandler };
