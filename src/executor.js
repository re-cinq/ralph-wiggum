const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const config = require('./config');
const { getLogFilePath } = require('./file-utils');
const { estimateTokens } = require('./token-counter');

function executeCommand(promptText, contextContents, iteration, resultDir, stats, tui = null) {
  const logsDir = path.join(resultDir, config.LOGS_DIR);
  const logFile = getLogFilePath(logsDir, iteration);

  return new Promise((resolve) => {
    const startTime = Date.now();
    const iterationStats = {
      inputTokens: 0,
      outputTokens: 0,
      executionTime: 0,
      memoryPeak: 0,
      rateLimitDetected: false
    };

    try {
      const combinedPrompt = contextContents.length > 0
        ? `${promptText}\n\n${contextContents.join('\n\n')}`
        : promptText;

      if (tui) {
        tui.updateStatus(`Iteration ${iteration}: Executing Claude...`);
        const estimatedTokens = estimateTokens(combinedPrompt);
        tui.startIteration(combinedPrompt.length, estimatedTokens);
        tui.setCurrentPrompt(combinedPrompt);
      } else {
        console.log(`Executing claude from: ${resultDir}`);
        console.log(`Prompt length: ${combinedPrompt.length} characters`);
        console.log(`Log file: ${logFile}\n`);
      }

      let output = '';
      let statsOutput = '';
      let jsonOutput = null;

      // Use --output-format stream-json to get streaming output with token usage
      // --verbose is required when using --print with stream-json
      const command = `${config.CLAUDE_COMMAND} --verbose --output-format stream-json`;

      if (tui) {
        tui.logActivity(`Executing: ${command}`);
      }

      const child = exec(
        command,
        {
          cwd: resultDir,
          env: { ...process.env, [config.CLAUDE_AUTO_APPROVE_VAR]: 'true' },
          maxBuffer: config.MAX_BUFFER_SIZE
        },
        (error) => {
          iterationStats.executionTime = Date.now() - startTime;

          // Stop process monitoring and iteration tracking
          if (tui) {
            tui.processMonitor.stop();
            tui.stopIteration();
          }

          // Detect rate limit errors - only check stderr and error messages, not Claude's output
          const rateLimitPatterns = [
            /rate.?limit.*exceeded/i,
            /usage.?limit.*exceeded/i,
            /quota.*exceeded/i,
            /too many requests/i,
            /status.*429/i,
            /error.*429/i,
            /overloaded.*try again/i
          ];

          // Only check stderr (statsOutput) for rate limit errors, not the full output
          // This avoids false positives when Claude writes about rate limiting
          const isRateLimit = error && rateLimitPatterns.some(pattern =>
            pattern.test(statsOutput) || pattern.test(error.message || '')
          );

          if (isRateLimit) {
            iterationStats.rateLimitDetected = true;
            if (tui) {
              tui.incrementRateLimit();
            }
          }

          if (error && error.code !== 0) {
            stats.errors++;
            const errorMsg = `Command failed with code ${error.code}: ${error.message}`;
            if (tui) {
              tui.log(errorMsg, 'error');
            } else {
              console.error(`\n${errorMsg}\n`);
            }
            output += `\nERROR: ${error.message}\n`;
          }

          // Parse stream-json output for token usage (each line is a JSON object)
          const lines = output.split('\n');
          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const json = JSON.parse(line);
              // Look for result message with usage info
              if (json.type === 'result' && json.usage) {
                iterationStats.inputTokens = json.usage.input_tokens || 0;
                iterationStats.outputTokens = json.usage.output_tokens || 0;
              }
            } catch (e) {
              // Skip non-JSON lines
            }
          }

          // Format JSON for readability before saving
          const formattedLines = output.split('\n').map(line => {
            if (!line.trim()) return line;
            try {
              const json = JSON.parse(line);
              return JSON.stringify(json, null, 2);
            } catch (e) {
              return line;
            }
          });
          fs.writeFileSync(logFile, formattedLines.join('\n\n'), config.FILE_ENCODING);

          // Log iteration stats
          if (tui) {
            tui.updateIterationStats(iteration, error && error.code !== 0);
            if (iterationStats.inputTokens > 0) {
              tui.updateTokenStats(
                iterationStats.inputTokens,
                iterationStats.outputTokens,
                iterationStats.executionTime
              );
            }
            tui.updateStatus(`Iteration ${iteration}: Complete (${(iterationStats.executionTime / 1000).toFixed(1)}s)`);
            tui.log(`Saved to ${path.basename(logFile)}`, 'success');
          } else {
            console.log(`\n${'─'.repeat(config.SEPARATOR_WIDTH)}`);
            console.log(`Claude completed - output saved to ${path.basename(logFile)}`);
            if (iterationStats.inputTokens > 0) {
              console.log(`Tokens - Input: ${iterationStats.inputTokens.toLocaleString()}, Output: ${iterationStats.outputTokens.toLocaleString()}`);
              console.log(`Total tokens: ${(iterationStats.inputTokens + iterationStats.outputTokens).toLocaleString()}`);
            }
            console.log(`Execution time: ${(iterationStats.executionTime / 1000).toFixed(2)}s`);
            console.log(`${'─'.repeat(config.SEPARATOR_WIDTH)}\n`);
          }

          // Update global stats
          if (!stats.totalTokens) {
            stats.totalTokens = { input: 0, output: 0 };
            stats.totalExecutionTime = 0;
          }
          stats.totalTokens.input += iterationStats.inputTokens;
          stats.totalTokens.output += iterationStats.outputTokens;
          stats.totalExecutionTime += iterationStats.executionTime;

          resolve({
            rateLimitDetected: iterationStats.rateLimitDetected,
            error: error && error.code !== 0
          });
        }
      );

      // Start monitoring the process if TUI is enabled
      if (tui && child.pid) {
        tui.processMonitor.start(child.pid);
      }

      child.stdin.write(combinedPrompt);
      child.stdin.end();

      child.stdout.on('data', (data) => {
        output += data;
        if (tui) {
          tui.streamOutput(data.toString());
        } else {
          process.stdout.write(data);
        }
      });

      child.stderr.on('data', (data) => {
        const text = data.toString();
        statsOutput += text;
        output += text;
        if (tui) {
          tui.streamOutput(text);
        } else {
          process.stderr.write(data);
        }
      });

      // Monitor memory usage periodically
      const memoryInterval = setInterval(() => {
        try {
          const memUsage = process.memoryUsage();
          if (memUsage.heapUsed > iterationStats.memoryPeak) {
            iterationStats.memoryPeak = memUsage.heapUsed;
          }
        } catch (e) {
          // Ignore errors
        }
      }, 500);

      child.on('exit', () => {
        clearInterval(memoryInterval);
      });

    } catch (error) {
      stats.errors++;
      console.error(`\nSetup failed: ${error.message}\n`);
      resolve();
    }
  });
}

module.exports = { executeCommand };
