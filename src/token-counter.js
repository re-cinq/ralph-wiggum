/**
 * Estimate tokens locally based on character count
 * Claude uses ~4 characters per token on average
 * @param {string} content - The content to estimate
 * @returns {number} - Estimated token count
 */
function estimateTokens(content) {
  return Math.round(content.length / 4);
}

module.exports = { estimateTokens };
