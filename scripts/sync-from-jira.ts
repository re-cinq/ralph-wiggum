#!/usr/bin/env npx ts-node

import * as fs from 'fs';
import * as path from 'path';

interface JiraIssueFields {
  summary: string;
  status: { name: string };
  assignee: { displayName: string; emailAddress: string } | null;
  labels: string[];
  description: AdfDocument | null;
  resolution: { name: string } | null;
  [key: string]: unknown;
}

interface AdfDocument {
  type: 'doc';
  version: number;
  content: AdfNode[];
}

interface AdfNode {
  type: string;
  content?: AdfNode[];
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string }>;
}

interface JiraSearchResult {
  key: string;
  id: string;
  fields: JiraIssueFields;
}

interface JiraSearchResponse {
  issues: JiraSearchResult[];
  nextPageToken?: string;
  isLast: boolean;
}

interface LocalFile {
  filePath: string;
  issueKey: string;
  rawContent: string;
}

const JIRA_BASE_URL = process.env.JIRA_BASE_URL;
const JIRA_EMAIL = process.env.JIRA_EMAIL;
const JIRA_API_TOKEN = process.env.JIRA_API_TOKEN;

const RESULT_DIR = path.resolve(
  process.argv[2] || './jobs/ai-routing-planning/result'
);
const LABEL = process.argv[3];

function getAuthHeader(): string {
  if (!JIRA_EMAIL || !JIRA_API_TOKEN) {
    throw new Error(
      'JIRA_EMAIL and JIRA_API_TOKEN environment variables are required.\n' +
        'Get an API token at: https://id.atlassian.com/manage-profile/security/api-tokens'
    );
  }
  return 'Basic ' + Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64');
}

async function searchJiraIssues(label: string): Promise<JiraSearchResult[]> {
  const allIssues: JiraSearchResult[] = [];
  let nextPageToken: string | undefined;

  while (true) {
    const jql = `labels = "${label}" ORDER BY key ASC`;
    let url = `${JIRA_BASE_URL}/rest/api/3/search/jql?` +
      `jql=${encodeURIComponent(jql)}` +
      `&maxResults=50` +
      `&fields=summary,status,assignee,labels,description,resolution`;

    if (nextPageToken) {
      url += `&nextPageToken=${encodeURIComponent(nextPageToken)}`;
    }

    const response = await fetch(url, {
      headers: {
        Authorization: getAuthHeader(),
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Jira search failed (${response.status}): ${body}`);
    }

    const data: JiraSearchResponse = await response.json();
    allIssues.push(...data.issues);

    if (data.isLast || !data.nextPageToken) break;
    nextPageToken = data.nextPageToken;
  }

  return allIssues;
}

function scanLocalFiles(directory: string): LocalFile[] {
  const files: LocalFile[] = [];

  function scan(dir: string): void {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory() && !entry.name.startsWith('.')) {
        scan(fullPath);
        continue;
      }

      if (!entry.name.endsWith('.md') || entry.name === 'progress.md') continue;

      const rawContent = fs.readFileSync(fullPath, 'utf-8');
      const issueKeyMatch = rawContent.match(/issue_key:\s*(\S+)/);
      if (!issueKeyMatch) continue;

      files.push({
        filePath: fullPath,
        issueKey: issueKeyMatch[1],
        rawContent,
      });
    }
  }

  scan(directory);
  return files;
}

// Walk ADF tree to extract checkbox states
// Jira uses :check_mark: for (/) and :cross_mark: for (x)
function extractAdfCheckboxes(doc: AdfDocument): Map<string, boolean> {
  const checks = new Map<string, boolean>();

  function walkParagraph(nodes: AdfNode[]): void {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.type !== 'emoji') continue;

      const shortName = node.attrs?.shortName as string | undefined;
      const isChecked = shortName === ':cross_mark:';
      const isUnchecked = shortName === ':check_mark:';

      if (!isChecked && !isUnchecked) continue;

      // Collect the text that follows this emoji until next emoji or end
      let label = '';
      for (let j = i + 1; j < nodes.length; j++) {
        const next = nodes[j];
        if (next.type === 'emoji') break;
        if (next.type === 'hardBreak') break;
        if (next.text) label += next.text;
      }

      label = label.trim();
      if (label) {
        checks.set(normalizeCheckLabel(label), isChecked);
      }
    }
  }

  function walk(nodes: AdfNode[]): void {
    for (const node of nodes) {
      if (node.type === 'paragraph' && node.content) {
        walkParagraph(node.content);
      }
      if (node.content) walk(node.content);
    }
  }

  walk(doc.content);
  return checks;
}

function normalizeCheckLabel(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

function updateCheckboxes(content: string, jiraChecks: Map<string, boolean>): string {
  if (jiraChecks.size === 0) return content;

  return content.replace(
    /^(\s*)- \[([ x])\]\s+(.+)$/gm,
    (match, indent: string, _state: string, text: string) => {
      const normalized = normalizeCheckLabel(text);

      for (const [jiraLabel, isChecked] of jiraChecks) {
        if (jiraLabel.includes(normalized) || normalized.includes(jiraLabel)) {
          const mark = isChecked ? 'x' : ' ';
          return `${indent}- [${mark}] ${text}`;
        }
      }

      return match;
    }
  );
}

function upsertFrontmatterField(
  content: string,
  field: string,
  value: string
): string {
  const fmEnd = content.indexOf('\n---', 4);
  if (fmEnd === -1) return content;

  const frontmatter = content.slice(0, fmEnd);
  const body = content.slice(fmEnd);

  const fieldRegex = new RegExp(`(\\s+)${field}:\\s*.+`);

  if (fieldRegex.test(frontmatter)) {
    return frontmatter.replace(fieldRegex, `$1${field}: ${value}`) + body;
  }

  // Insert after issue_id inside the jira block
  const updated = frontmatter.replace(
    /(jira:\n(?:[\s\S]*?issue_id:\s*"?\d+"?))/,
    `$1\n  ${field}: ${value}`
  );
  return updated + body;
}

function applyJiraUpdate(
  localFile: LocalFile,
  jiraIssue: JiraSearchResult
): { updated: boolean; content: string } {
  let content = localFile.rawContent;
  let changed = false;

  // Update status
  const status = jiraIssue.fields.status.name;
  const statusQuoted = `"${status}"`;
  if (!content.includes(`status: ${statusQuoted}`)) {
    content = upsertFrontmatterField(content, 'status', statusQuoted);
    changed = true;
  }

  // Update assignee
  const assignee = jiraIssue.fields.assignee?.displayName ?? '';
  if (assignee) {
    const assigneeQuoted = `"${assignee}"`;
    if (!content.includes(`assignee: ${assigneeQuoted}`)) {
      content = upsertFrontmatterField(content, 'assignee', assigneeQuoted);
      changed = true;
    }
  }

  // Update resolution
  const resolution = jiraIssue.fields.resolution?.name ?? '';
  if (resolution) {
    const resolutionQuoted = `"${resolution}"`;
    if (!content.includes(`resolution: ${resolutionQuoted}`)) {
      content = upsertFrontmatterField(content, 'resolution', resolutionQuoted);
      changed = true;
    }
  }

  // Sync checkboxes from ADF description
  if (jiraIssue.fields.description) {
    const jiraChecks = extractAdfCheckboxes(jiraIssue.fields.description);
    if (jiraChecks.size > 0) {
      const before = content;
      content = updateCheckboxes(content, jiraChecks);
      if (content !== before) changed = true;
    }
  }

  return { updated: changed, content };
}

async function main(): Promise<void> {
  console.log('Jira Sync: Download & Update Local Tasks');
  console.log('='.repeat(50));
  console.log(`  Label:      ${LABEL}`);
  console.log(`  Result dir: ${RESULT_DIR}`);
  console.log(`  Jira:       ${JIRA_BASE_URL}`);

  if (!JIRA_API_TOKEN) {
    console.error('\nMissing JIRA_API_TOKEN. Export it before running:');
    console.error('  export JIRA_API_TOKEN="your-token"');
    process.exit(1);
  }

  console.log(`\nSearching Jira for label="${LABEL}"...`);
  const jiraIssues = await searchJiraIssues(LABEL);
  console.log(`  Found ${jiraIssues.length} issues in Jira.`);

  if (jiraIssues.length === 0) {
    console.log('Nothing to sync.');
    return;
  }

  console.log(`\nScanning ${RESULT_DIR} for markdown files...`);
  const localFiles = scanLocalFiles(RESULT_DIR);
  console.log(`  Found ${localFiles.length} files with issue keys.`);

  const localByKey = new Map<string, LocalFile>();
  for (const file of localFiles) {
    localByKey.set(file.issueKey, file);
  }

  let updatedCount = 0;
  let skippedCount = 0;
  let unmatchedJira = 0;

  console.log('\nSyncing...\n');
  console.log(
    '  ' +
      'Key'.padEnd(12) +
      'Status'.padEnd(18) +
      'Assignee'.padEnd(22) +
      'Result'
  );
  console.log('  ' + '-'.repeat(64));

  for (const issue of jiraIssues) {
    const status = issue.fields.status.name;
    const assignee = issue.fields.assignee?.displayName ?? '-';
    const local = localByKey.get(issue.key);

    if (!local) {
      console.log(
        '  ' +
          issue.key.padEnd(12) +
          status.padEnd(18) +
          assignee.padEnd(22) +
          'no local file'
      );
      unmatchedJira++;
      continue;
    }

    const { updated, content } = applyJiraUpdate(local, issue);

    if (updated) {
      fs.writeFileSync(local.filePath, content, 'utf-8');
      const relativePath = path.relative(RESULT_DIR, local.filePath);
      console.log(
        '  ' +
          issue.key.padEnd(12) +
          status.padEnd(18) +
          assignee.padEnd(22) +
          `UPDATED  ${relativePath}`
      );
      updatedCount++;
    } else {
      console.log(
        '  ' +
          issue.key.padEnd(12) +
          status.padEnd(18) +
          assignee.padEnd(22) +
          'up to date'
      );
      skippedCount++;
    }
  }

  console.log('\n' + '='.repeat(50));
  console.log('SYNC COMPLETE');
  console.log(`  Updated:   ${updatedCount} files`);
  console.log(`  Unchanged: ${skippedCount} files`);
  if (unmatchedJira > 0) {
    console.log(`  Unmatched: ${unmatchedJira} Jira issues (no local file)`);
  }
  console.log('='.repeat(50));
}

main().catch(err => {
  console.error('Fatal:', err.message || err);
  process.exit(1);
});
