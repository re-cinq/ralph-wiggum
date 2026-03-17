#!/usr/bin/env npx ts-node

import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';

interface JiraFrontmatter {
  type: 'Story' | 'Task' | 'Spike';
  project: string;
  epic: string;
  sprint: number;
  labels: string[];
  story_points: number;
  components: string[];
  parent?: string;
  blocked_by?: string[];
  issue_key?: string;
  issue_id?: string;
}

interface ParsedMarkdownFile {
  filePath: string;
  fileName: string;
  jira: JiraFrontmatter;
  title: string;
  body: string;
  rawContent: string;
}

interface JiraIssue {
  key: string;
  id: string;
}

interface JiraProject {
  key: string;
  name: string;
}

interface CreatedIssueMap {
  [fileName: string]: JiraIssue;
}

const JIRA_BASE_URL = process.env.JIRA_BASE_URL;
const JIRA_EMAIL = process.env.JIRA_EMAIL;
const JIRA_API_TOKEN = process.env.JIRA_API_TOKEN;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function prompt(question: string): Promise<string> {
  return new Promise(resolve => {
    rl.question(question, resolve);
  });
}

function getAuthHeader(): string {
  if (!JIRA_EMAIL || !JIRA_API_TOKEN) {
    throw new Error(
      'JIRA_EMAIL and JIRA_API_TOKEN environment variables are required.\n' +
      'Get API token at: https://id.atlassian.com/manage-profile/security/api-tokens\n' +
      '  export JIRA_API_TOKEN="your-token"'
    );
  }
  return 'Basic ' + Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64');
}

// ---------------------------------------------------------------------------
// Jira API helpers (v3)
// ---------------------------------------------------------------------------

async function fetchJiraProjects(): Promise<JiraProject[]> {
  const response = await fetch(`${JIRA_BASE_URL}/rest/api/3/project`, {
    headers: {
      'Authorization': getAuthHeader(),
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Failed to fetch projects: ${response.status} - ${errorBody}`);
  }

  const data = await response.json();

  if (!Array.isArray(data)) {
    console.warn('Unexpected project response format:', JSON.stringify(data).slice(0, 200));
    return [];
  }

  return data.map((p: { key: string; name: string }) => ({ key: p.key, name: p.name }));
}

async function selectProject(): Promise<string> {
  console.log('\nFetching available Jira projects...');
  const projects = await fetchJiraProjects();

  if (projects.length === 0) {
    throw new Error('No Jira projects found');
  }

  console.log('\nAvailable projects:\n');
  projects.forEach((project, index) => {
    console.log(`  ${index + 1}. ${project.key} - ${project.name}`);
  });

  const selection = await prompt('\nSelect project number (or enter project key directly): ');

  const selectedIndex = parseInt(selection, 10) - 1;
  if (!isNaN(selectedIndex) && selectedIndex >= 0 && selectedIndex < projects.length) {
    return projects[selectedIndex].key;
  }

  const upperSelection = selection.toUpperCase();
  const matchedProject = projects.find(p => p.key.toUpperCase() === upperSelection);
  if (matchedProject) {
    return matchedProject.key;
  }

  throw new Error(`Invalid project selection: ${selection}`);
}

// ---------------------------------------------------------------------------
// Frontmatter parsing
// ---------------------------------------------------------------------------

function parseFrontmatter(content: string): { frontmatter: JiraFrontmatter; body: string } {
  const frontmatterRegex = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;
  const match = content.match(frontmatterRegex);

  if (!match) {
    throw new Error('No valid frontmatter found');
  }

  const yamlContent = match[1];
  const body = match[2].trim();

  const jiraMatch = yamlContent.match(/jira:\n([\s\S]*?)(?=\n[^\s]|$)/);
  if (!jiraMatch) {
    throw new Error('No jira block in frontmatter');
  }

  const jiraYaml = jiraMatch[1];
  const frontmatter: JiraFrontmatter = {
    type: 'Task',
    project: '',
    epic: '',
    sprint: 1,
    labels: [],
    story_points: 0,
    components: [],
  };

  const typeMatch = jiraYaml.match(/type:\s*(\w+)/);
  if (typeMatch) frontmatter.type = typeMatch[1] as JiraFrontmatter['type'];

  const projectMatch = jiraYaml.match(/project:\s*(\w+)/);
  if (projectMatch) frontmatter.project = projectMatch[1];

  const epicMatch = jiraYaml.match(/epic:\s*"?([^"\n]+)"?/);
  if (epicMatch) frontmatter.epic = epicMatch[1].trim();

  const sprintMatch = jiraYaml.match(/sprint:\s*(\d+)/);
  if (sprintMatch) frontmatter.sprint = parseInt(sprintMatch[1], 10);

  const labelsMatch = jiraYaml.match(/labels:\s*\[([^\]]*)\]/);
  if (labelsMatch) {
    frontmatter.labels = labelsMatch[1].split(',').map(l => l.trim());
  }

  const pointsMatch = jiraYaml.match(/story_points:\s*(\d+)/);
  if (pointsMatch) frontmatter.story_points = parseInt(pointsMatch[1], 10);

  const componentsMatch = jiraYaml.match(/components:\s*\[([^\]]*)\]/);
  if (componentsMatch) {
    frontmatter.components = componentsMatch[1].split(',').map(c => c.trim());
  }

  const parentMatch = jiraYaml.match(/parent:\s*"?([^"\n]+)"?/);
  if (parentMatch) frontmatter.parent = parentMatch[1].trim();

  const blockedByMatch = jiraYaml.match(/blocked_by:\s*\[([^\]]*)\]/);
  if (blockedByMatch && blockedByMatch[1].trim()) {
    frontmatter.blocked_by = blockedByMatch[1].split(',').map(b => b.trim().replace(/"/g, ''));
  }

  const issueKeyMatch = jiraYaml.match(/issue_key:\s*(\S+)/);
  if (issueKeyMatch) frontmatter.issue_key = issueKeyMatch[1];

  const issueIdMatch = jiraYaml.match(/issue_id:\s*"?(\d+)"?/);
  if (issueIdMatch) frontmatter.issue_id = issueIdMatch[1];

  return { frontmatter, body };
}

function extractTitle(body: string): string {
  const titleMatch = body.match(/^#\s+(.+)$/m);
  return titleMatch ? titleMatch[1].trim() : 'Untitled';
}

// ---------------------------------------------------------------------------
// Markdown → Wiki Markup (for CSV export only)
// ---------------------------------------------------------------------------

function markdownToWikiMarkup(markdown: string): string {
  let wiki = markdown;

  wiki = wiki.replace(/^######\s+(.+)$/gm, 'h6. $1');
  wiki = wiki.replace(/^#####\s+(.+)$/gm, 'h5. $1');
  wiki = wiki.replace(/^####\s+(.+)$/gm, 'h4. $1');
  wiki = wiki.replace(/^###\s+(.+)$/gm, 'h3. $1');
  wiki = wiki.replace(/^##\s+(.+)$/gm, 'h2. $1');
  wiki = wiki.replace(/^#\s+(.+)$/gm, 'h1. $1');

  wiki = wiki.replace(/\*\*(.+?)\*\*/g, '*$1*');
  wiki = wiki.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '_$1_');
  wiki = wiki.replace(/~~(.+?)~~/g, '-$1-');
  wiki = wiki.replace(/`([^`\n]+)`/g, '{{$1}}');

  wiki = wiki.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const language = lang || 'none';
    return `{code:${language}}\n${code.trim()}\n{code}`;
  });

  wiki = wiki.replace(/^(\s*)- \[ \]\s+(.+)$/gm, '$1(/) $2');
  wiki = wiki.replace(/^(\s*)- \[x\]\s+(.+)$/gm, '$1(x) $2');

  wiki = wiki.replace(/^(\s*)[-*]\s+(.+)$/gm, (_, indent, content) => {
    const level = Math.floor(indent.length / 2) + 1;
    return '*'.repeat(level) + ' ' + content;
  });

  wiki = wiki.replace(/^(\s*)\d+\.\s+(.+)$/gm, (_, indent, content) => {
    const level = Math.floor(indent.length / 2) + 1;
    return '#'.repeat(level) + ' ' + content;
  });

  wiki = wiki.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '[$1|$2]');
  wiki = wiki.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '!$2!');
  wiki = wiki.replace(/^>\s*(.+)$/gm, '{quote}$1{quote}');
  wiki = wiki.replace(/^[-*]{3,}$/gm, '----');

  wiki = wiki.replace(/^\|(.+)\|$/gm, (_, content) => {
    const cells = content.split('|').map((c: string) => c.trim());
    return '||' + cells.join('||') + '||';
  });
  wiki = wiki.replace(/^\|\|[-:\s|]+\|\|$/gm, '');

  return wiki;
}

// ---------------------------------------------------------------------------
// Markdown → Atlassian Document Format (for Jira v3 API)
// ---------------------------------------------------------------------------

interface AdfNode {
  type: string;
  version?: number;
  attrs?: Record<string, unknown>;
  content?: AdfNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

let adfNodeId = 0;

function markdownToAdf(markdown: string): AdfNode {
  adfNodeId = 0;
  const lines = markdown.split('\n');
  const content: AdfNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') { i++; continue; }

    // Horizontal rule
    if (/^[-*_]{3,}\s*$/.test(line.trim())) {
      content.push({ type: 'rule' });
      i++; continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      content.push({
        type: 'heading',
        attrs: { level: headingMatch[1].length },
        content: parseAdfInline(headingMatch[2]),
      });
      i++; continue;
    }

    // Code blocks
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim() || undefined;
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const node: AdfNode = {
        type: 'codeBlock',
        content: codeLines.length > 0 ? [{ type: 'text', text: codeLines.join('\n') }] : [],
      };
      if (lang) node.attrs = { language: lang };
      content.push(node);
      continue;
    }

    // Blockquotes
    if (line.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].startsWith('> ')) {
        quoteLines.push(lines[i].slice(2));
        i++;
      }
      content.push({
        type: 'blockquote',
        content: [{ type: 'paragraph', content: parseAdfInline(quoteLines.join(' ')) }],
      });
      continue;
    }

    // Checkboxes (task lists)
    if (/^\s*- \[[ x]\]\s/.test(line)) {
      const items: AdfNode[] = [];
      while (i < lines.length && /^\s*- \[[ x]\]\s/.test(lines[i])) {
        const m = lines[i].match(/^\s*- \[([ x])\]\s+(.+)$/);
        if (m) {
          items.push({
            type: 'taskItem',
            attrs: { localId: String(++adfNodeId), state: m[1] === 'x' ? 'DONE' : 'TODO' },
            content: parseAdfInline(m[2]),
          });
        }
        i++;
      }
      content.push({
        type: 'taskList',
        attrs: { localId: String(++adfNodeId) },
        content: items,
      });
      continue;
    }

    // Unordered lists
    if (/^\s*[-*]\s/.test(line) && !/^\s*[-*]{3,}/.test(line)) {
      const items: AdfNode[] = [];
      while (i < lines.length && /^\s*[-*]\s/.test(lines[i]) && !/^\s*[-*]{3,}/.test(lines[i])) {
        const m = lines[i].match(/^\s*[-*]\s+(.+)$/);
        if (m) {
          items.push({
            type: 'listItem',
            content: [{ type: 'paragraph', content: parseAdfInline(m[1]) }],
          });
        }
        i++;
      }
      content.push({ type: 'bulletList', content: items });
      continue;
    }

    // Ordered lists
    if (/^\s*\d+\.\s/.test(line)) {
      const items: AdfNode[] = [];
      while (i < lines.length && /^\s*\d+\.\s/.test(lines[i])) {
        const m = lines[i].match(/^\s*\d+\.\s+(.+)$/);
        if (m) {
          items.push({
            type: 'listItem',
            content: [{ type: 'paragraph', content: parseAdfInline(m[1]) }],
          });
        }
        i++;
      }
      content.push({ type: 'orderedList', content: items });
      continue;
    }

    // Tables
    if (line.startsWith('|')) {
      const tableRows: string[] = [];
      while (i < lines.length && lines[i].startsWith('|')) {
        tableRows.push(lines[i]);
        i++;
      }
      const table = parseAdfTable(tableRows);
      if (table) content.push(table);
      continue;
    }

    // Paragraph
    const paraLines: string[] = [line];
    i++;
    while (i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines[i])) {
      paraLines.push(lines[i]);
      i++;
    }
    content.push({
      type: 'paragraph',
      content: parseAdfInline(paraLines.join(' ')),
    });
  }

  return {
    type: 'doc',
    version: 1,
    content: content.length > 0 ? content : [{ type: 'paragraph', content: [{ type: 'text', text: '' }] }],
  };
}

function isBlockStart(line: string): boolean {
  return /^#{1,6}\s/.test(line) ||
    line.startsWith('```') ||
    line.startsWith('> ') ||
    /^\s*[-*]\s/.test(line) ||
    /^\s*\d+\.\s/.test(line) ||
    /^[-*_]{3,}\s*$/.test(line.trim()) ||
    line.startsWith('|') ||
    /^\s*- \[[ x]\]\s/.test(line);
}

function parseAdfInline(text: string): AdfNode[] {
  const nodes: AdfNode[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    let m: RegExpMatchArray | null;

    m = remaining.match(/^\*\*(.+?)\*\*/);
    if (m) { nodes.push({ type: 'text', text: m[1], marks: [{ type: 'strong' }] }); remaining = remaining.slice(m[0].length); continue; }

    m = remaining.match(/^`([^`]+)`/);
    if (m) { nodes.push({ type: 'text', text: m[1], marks: [{ type: 'code' }] }); remaining = remaining.slice(m[0].length); continue; }

    m = remaining.match(/^~~(.+?)~~/);
    if (m) { nodes.push({ type: 'text', text: m[1], marks: [{ type: 'strike' }] }); remaining = remaining.slice(m[0].length); continue; }

    m = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
    if (m) { nodes.push({ type: 'text', text: m[1], marks: [{ type: 'link', attrs: { href: m[2] } }] }); remaining = remaining.slice(m[0].length); continue; }

    m = remaining.match(/^\*([^*]+?)\*/);
    if (m) { nodes.push({ type: 'text', text: m[1], marks: [{ type: 'em' }] }); remaining = remaining.slice(m[0].length); continue; }

    m = remaining.match(/^([^*`~\[]+)/);
    if (m) { nodes.push({ type: 'text', text: m[1] }); remaining = remaining.slice(m[0].length); continue; }

    nodes.push({ type: 'text', text: remaining[0] });
    remaining = remaining.slice(1);
  }

  return nodes.length > 0 ? nodes : [{ type: 'text', text: '' }];
}

function parseAdfTable(rows: string[]): AdfNode | null {
  if (rows.length < 2) return null;
  const parseRow = (row: string): string[] => row.split('|').slice(1, -1).map(c => c.trim());
  const isSep = (row: string) => /^\|[\s-:|]+\|$/.test(row);

  const headerCells = parseRow(rows[0]);
  const dataStart = isSep(rows[1]) ? 2 : 1;
  const tableContent: AdfNode[] = [];

  tableContent.push({
    type: 'tableRow',
    content: headerCells.map(cell => ({
      type: 'tableHeader',
      content: [{ type: 'paragraph', content: parseAdfInline(cell) }],
    })),
  });

  for (let i = dataStart; i < rows.length; i++) {
    if (isSep(rows[i])) continue;
    const cells = parseRow(rows[i]);
    tableContent.push({
      type: 'tableRow',
      content: cells.map(cell => ({
        type: 'tableCell',
        content: [{ type: 'paragraph', content: parseAdfInline(cell) }],
      })),
    });
  }

  return { type: 'table', content: tableContent };
}

// ---------------------------------------------------------------------------
// File scanning
// ---------------------------------------------------------------------------

function findResultFolders(baseDir: string): string[] {
  const results: string[] = [];

  function search(dir: string): void {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const fullPath = path.join(dir, entry.name);
          if (entry.name === 'result') {
            results.push(fullPath);
          } else if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
            search(fullPath);
          }
        }
      }
    } catch {
      // Skip directories we can't read
    }
  }

  search(baseDir);
  return results;
}

function parseMarkdownFiles(directory: string): ParsedMarkdownFile[] {
  const files: ParsedMarkdownFile[] = [];

  function scan(dir: string): void {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        scan(fullPath);
      } else if (entry.name.endsWith('.md') && entry.name !== 'progress.md') {
        const rawContent = fs.readFileSync(fullPath, 'utf-8');

        try {
          const { frontmatter, body: rawBody } = parseFrontmatter(rawContent);
          const title = extractTitle(rawBody);
          const body = rawBody.replace(/^#\s+.+\n*/, '').trim();
          const relativePath = path.relative(directory, fullPath);

          files.push({
            filePath: fullPath,
            fileName: relativePath,
            jira: frontmatter,
            title,
            body,
            rawContent,
          });
        } catch {
          // Skip files without proper frontmatter
        }
      }
    }
  }

  scan(directory);
  return files;
}

// ---------------------------------------------------------------------------
// CSV generation (uses wiki markup for offline import)
// ---------------------------------------------------------------------------

function escapeCsvField(value: string): string {
  if (value.includes('"') || value.includes(',') || value.includes('\n')) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}

function generateCsv(
  files: ParsedMarkdownFile[],
  epicKeyMap: Record<string, string>,
  projectKey: string,
  issueKeyMap: Record<string, string> = {}
): string {
  const headers = [
    'Summary',
    'Description',
    'Issue Type',
    'Project',
    'Labels',
    'Story Points',
    'Components',
    'Epic Link',
    'Parent',
    'SourceFile',
    'Issue Key',
  ];

  const rows: string[] = [headers.join(',')];

  for (const file of files) {
    const epicKey = epicKeyMap[file.jira.epic] || '';
    const issueKey = issueKeyMap[file.fileName] || file.jira.issue_key || '';
    const wikiDescription = markdownToWikiMarkup(file.body);

    const row = {
      Summary: file.title,
      Description: wikiDescription,
      'Issue Type': file.jira.type,
      Project: projectKey,
      Labels: file.jira.labels.join(' '),
      'Story Points': file.jira.story_points > 0 ? String(file.jira.story_points) : '',
      Components: file.jira.components.join(','),
      'Epic Link': epicKey,
      Parent: file.jira.parent || '',
      SourceFile: file.fileName,
      'Issue Key': issueKey,
    };

    const csvRow = [
      escapeCsvField(row.Summary),
      escapeCsvField(row.Description),
      escapeCsvField(row['Issue Type']),
      escapeCsvField(row.Project),
      escapeCsvField(row.Labels),
      escapeCsvField(row['Story Points']),
      escapeCsvField(row.Components),
      escapeCsvField(row['Epic Link']),
      escapeCsvField(row.Parent),
      escapeCsvField(row.SourceFile),
      escapeCsvField(row['Issue Key']),
    ].join(',');

    rows.push(csvRow);
  }

  return rows.join('\n');
}

// ---------------------------------------------------------------------------
// File update (write issue_key/issue_id back to markdown)
// ---------------------------------------------------------------------------

function updateFileWithIssueKey(file: ParsedMarkdownFile, issue: JiraIssue): void {
  let content = file.rawContent;

  const hasIssueKey = /issue_key:/.test(content);
  const hasIssueId = /issue_id:/.test(content);

  if (hasIssueKey) {
    content = content.replace(/issue_key:\s*\S+/, `issue_key: ${issue.key}`);
  } else {
    content = content.replace(
      /(jira:\n(?:[\s\S]*?))((?=\n---)|(?=\n[^\s]))/,
      `$1  issue_key: ${issue.key}\n$2`
    );
  }

  if (hasIssueId) {
    content = content.replace(/issue_id:\s*"?\d+"?/, `issue_id: "${issue.id}"`);
  } else {
    content = content.replace(
      /(issue_key:\s*\S+)/,
      `$1\n  issue_id: "${issue.id}"`
    );
  }

  fs.writeFileSync(file.filePath, content, 'utf-8');
}

// ---------------------------------------------------------------------------
// Jira API operations (all v3)
// ---------------------------------------------------------------------------

async function findEpicByName(epicName: string, projectKey: string): Promise<string | null> {
  const jql = `project = ${projectKey} AND issuetype = Epic AND summary ~ "${epicName}"`;
  const response = await fetch(
    `${JIRA_BASE_URL}/rest/api/3/search/jql?jql=${encodeURIComponent(jql)}&maxResults=1&fields=summary`,
    {
      headers: {
        'Authorization': getAuthHeader(),
        'Accept': 'application/json',
      },
    }
  );

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  if (data.issues && data.issues.length > 0) {
    return data.issues[0].key;
  }

  return null;
}

interface ProjectMetadata {
  issueTypes: Set<string>;
  fieldsByIssueType: Record<string, Set<string>>;
  allFields: Set<string>;
}

interface JiraField {
  id: string;
  name: string;
  custom: boolean;
}

interface FieldIdMap {
  epicLink: string | null;
  storyPoints: string | null;
}

async function discoverFieldIds(): Promise<FieldIdMap> {
  const response = await fetch(`${JIRA_BASE_URL}/rest/api/3/field`, {
    headers: {
      'Authorization': getAuthHeader(),
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    console.warn(`Failed to fetch fields: ${response.status}, using default field IDs`);
    return { epicLink: 'customfield_10014', storyPoints: 'customfield_10016' };
  }

  const fields: JiraField[] = await response.json();

  let epicLink: string | null = null;
  let storyPoints: string | null = null;

  console.log('\n  Fields matching story/point/epic:');
  for (const field of fields) {
    const nameLower = field.name.toLowerCase();
    if (nameLower.includes('point') || nameLower.includes('epic') || nameLower.includes('story')) {
      console.log(`    - ${field.id}: "${field.name}" (custom: ${field.custom})`);
    }
  }

  for (const field of fields) {
    const nameLower = field.name.toLowerCase();
    if (nameLower === 'epic link' || nameLower === 'parent link') {
      epicLink = field.id;
    } else if (nameLower === 'story point estimate') {
      storyPoints = field.id;
    } else if (nameLower === 'story points' && !storyPoints) {
      storyPoints = field.id;
    }
  }

  return { epicLink, storyPoints };
}

async function fetchProjectMetadata(projectKey: string): Promise<ProjectMetadata> {
  // v3 createmeta uses separate endpoints for issue types and their fields
  const typeResponse = await fetch(
    `${JIRA_BASE_URL}/rest/api/3/issue/createmeta/${projectKey}/issuetypes`,
    {
      headers: {
        'Authorization': getAuthHeader(),
        'Accept': 'application/json',
      },
    }
  );

  if (!typeResponse.ok) {
    console.warn(`Failed to fetch project metadata: ${typeResponse.status} - skipping validation`);
    return { issueTypes: new Set(), fieldsByIssueType: {}, allFields: new Set() };
  }

  const typeData = await typeResponse.json();
  const issueTypes = new Set<string>();
  const fieldsByIssueType: Record<string, Set<string>> = {};
  const allFields = new Set<string>();

  const issueTypeList = Array.isArray(typeData?.values) ? typeData.values
    : Array.isArray(typeData) ? typeData : [];

  if (issueTypeList.length === 0) {
    console.warn('  No issue types found in createmeta response - skipping validation');
    return { issueTypes, fieldsByIssueType, allFields };
  }

  for (const issueType of issueTypeList) {
    issueTypes.add(issueType.name);

    const fieldResponse = await fetch(
      `${JIRA_BASE_URL}/rest/api/3/issue/createmeta/${projectKey}/issuetypes/${issueType.id}`,
      {
        headers: {
          'Authorization': getAuthHeader(),
          'Accept': 'application/json',
        },
      }
    );

    if (fieldResponse.ok) {
      const fieldData = await fieldResponse.json();
      const fieldList = Array.isArray(fieldData?.values) ? fieldData.values
        : Array.isArray(fieldData) ? fieldData : [];
      const fieldNames = new Set<string>();
      for (const field of fieldList) {
        const fieldId = field.fieldId || field.key || field.id;
        if (fieldId) {
          fieldNames.add(fieldId);
          allFields.add(fieldId);
        }
      }
      fieldsByIssueType[issueType.name] = fieldNames;
    }
  }

  return { issueTypes, fieldsByIssueType, allFields };
}

interface FieldCheck {
  field: string;
  name: string;
  hasData: (f: ParsedMarkdownFile) => boolean;
}

function getOptionalFieldChecks(fieldIds: FieldIdMap): FieldCheck[] {
  const checks: FieldCheck[] = [
    { field: 'labels', name: 'Labels', hasData: f => f.jira.labels.length > 0 },
  ];
  if (fieldIds.epicLink) {
    checks.push({ field: fieldIds.epicLink, name: 'Epic Link', hasData: f => Boolean(f.jira.epic) });
  }
  if (fieldIds.storyPoints) {
    checks.push({ field: fieldIds.storyPoints, name: 'Story Points', hasData: f => f.jira.story_points > 0 });
  }
  return checks;
}

async function validateBeforeUpload(
  files: ParsedMarkdownFile[],
  projectKey: string,
  fieldIds: FieldIdMap
): Promise<{ valid: boolean; warnings: string[]; availableFields: Set<string> }> {
  console.log('\nValidating against Jira project configuration...');

  const metadata = await fetchProjectMetadata(projectKey);

  // If metadata fetch failed, skip validation
  if (metadata.issueTypes.size === 0) {
    console.log('  Skipping validation (could not fetch project metadata)');
    return { valid: true, warnings: [], availableFields: new Set() };
  }

  const warnings: string[] = [];

  if (fieldIds.epicLink) {
    metadata.allFields.add(fieldIds.epicLink);
  }
  if (fieldIds.storyPoints) {
    metadata.allFields.add(fieldIds.storyPoints);
  }

  console.log(`  Available issue types: ${[...metadata.issueTypes].join(', ')}`);

  const requiredTypes = new Set(files.map(f => mapIssueType(f.jira.type)));
  for (const type of requiredTypes) {
    if (!metadata.issueTypes.has(type)) {
      warnings.push(`Issue type "${type}" is not available in project ${projectKey}`);
    }
  }

  const optionalFields = getOptionalFieldChecks(fieldIds);
  for (const check of optionalFields) {
    if (!metadata.allFields.has(check.field)) {
      const affected = files.filter(check.hasData);
      if (affected.length > 0) {
        warnings.push(`${check.name} field (${check.field}) not available - ${affected.length} files affected`);
      }
    }
  }

  console.log(`  Available fields: ${[...metadata.allFields].slice(0, 15).join(', ')}${metadata.allFields.size > 15 ? '...' : ''}`);

  if (warnings.length > 0) {
    console.log('\n  Warnings:');
    warnings.forEach(w => console.log(`    - ${w}`));
  } else {
    console.log('  All validations passed.');
  }

  const hasBlockingIssues = warnings.some(w => w.includes('Issue type'));
  return { valid: !hasBlockingIssues, warnings, availableFields: metadata.allFields };
}

function mapIssueType(type: string): string {
  if (type === 'Spike') return 'Task';
  return type;
}

async function updateIssueFields(
  issueKey: string,
  fieldsToUpdate: Record<string, unknown>,
  silent = false
): Promise<boolean> {
  const response = await fetch(`${JIRA_BASE_URL}/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: {
      'Authorization': getAuthHeader(),
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: fieldsToUpdate }),
  });

  if (!response.ok) {
    if (!silent) {
      const errorBody = await response.text();
      console.error(`Failed to update ${issueKey}: ${response.status} - ${errorBody}`);
    }
    return false;
  }
  return true;
}

async function createJiraIssue(
  file: ParsedMarkdownFile,
  epicKey: string | null,
  parentKey: string | null,
  projectKey: string,
  _availableFields: Set<string>,
  fieldIds: FieldIdMap
): Promise<JiraIssue | null> {
  const issueType = mapIssueType(file.jira.type);

  const fields: Record<string, unknown> = {
    project: { key: projectKey },
    summary: file.title,
    description: markdownToAdf(file.body),
    issuetype: { name: issueType },
  };

  if (file.jira.labels.length > 0) {
    fields.labels = file.jira.labels;
  }

  const response = await fetch(`${JIRA_BASE_URL}/rest/api/3/issue`, {
    method: 'POST',
    headers: {
      'Authorization': getAuthHeader(),
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`Failed to create "${file.title}": ${response.status}`);
    console.error(errorBody);
    return null;
  }

  const data = await response.json();
  const issue: JiraIssue = { key: data.key, id: data.id };

  if (fieldIds.storyPoints && file.jira.story_points > 0) {
    const success = await updateIssueFields(issue.key, { [fieldIds.storyPoints]: file.jira.story_points }, true);
    if (!success) {
      console.warn(`  (Story Points not set - field not editable)`);
    }
  }

  if (fieldIds.epicLink && epicKey) {
    const success = await updateIssueFields(issue.key, { [fieldIds.epicLink]: epicKey }, true);
    if (!success) {
      console.warn(`  (Epic Link not set - field not editable)`);
    }
  }

  if (parentKey) {
    console.log(`  Linking ${issue.key} -> ${parentKey}...`);
    await createIssueLink(issue.key, parentKey, 'Relates');
  }

  return issue;
}

async function updateJiraIssue(file: ParsedMarkdownFile): Promise<boolean> {
  if (!file.jira.issue_key) return false;

  const fields: Record<string, unknown> = {
    summary: file.title,
    description: markdownToAdf(file.body),
    labels: file.jira.labels,
  };

  const response = await fetch(`${JIRA_BASE_URL}/rest/api/3/issue/${file.jira.issue_key}`, {
    method: 'PUT',
    headers: {
      'Authorization': getAuthHeader(),
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`Failed to update ${file.jira.issue_key}: ${response.status}`);
    console.error(errorBody);
    return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// Issue link operations (v3)
// ---------------------------------------------------------------------------

async function fetchLinkTypes(): Promise<string[]> {
  const response = await fetch(`${JIRA_BASE_URL}/rest/api/3/issueLinkType`, {
    headers: {
      'Authorization': getAuthHeader(),
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    console.warn('Failed to fetch link types');
    return [];
  }

  const data = await response.json();
  return data.issueLinkTypes?.map((t: { name: string }) => t.name) || [];
}

async function fetchIssueLinks(issueKey: string): Promise<{ id: string; type: string; linkedIssueKey: string }[]> {
  const response = await fetch(`${JIRA_BASE_URL}/rest/api/3/issue/${issueKey}?fields=issuelinks`, {
    headers: {
      'Authorization': getAuthHeader(),
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    return [];
  }

  const data = await response.json();
  const links: { id: string; type: string; linkedIssueKey: string }[] = [];

  for (const link of data.fields?.issuelinks || []) {
    const linkedKey = link.inwardIssue?.key || link.outwardIssue?.key;
    if (linkedKey) {
      links.push({
        id: link.id,
        type: link.type?.name || '',
        linkedIssueKey: linkedKey,
      });
    }
  }

  return links;
}

async function deleteIssueLink(linkId: string): Promise<void> {
  const response = await fetch(`${JIRA_BASE_URL}/rest/api/3/issueLink/${linkId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': getAuthHeader(),
    },
  });

  if (!response.ok) {
    console.error(`Failed to delete link ${linkId}: ${response.status}`);
  }
}

async function createIssueLink(
  inwardKey: string,
  outwardKey: string,
  linkType: string
): Promise<void> {
  const response = await fetch(`${JIRA_BASE_URL}/rest/api/3/issueLink`, {
    method: 'POST',
    headers: {
      'Authorization': getAuthHeader(),
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      type: { name: linkType },
      inwardIssue: { key: inwardKey },
      outwardIssue: { key: outwardKey },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`Failed to link ${inwardKey} -> ${outwardKey}: ${response.status} - ${errorBody}`);
  }
}

// ---------------------------------------------------------------------------
// Preview
// ---------------------------------------------------------------------------

function printPreview(files: ParsedMarkdownFile[]): void {
  const newFiles = files.filter(f => !f.jira.issue_key);
  const existingFiles = files.filter(f => f.jira.issue_key);

  console.log('\n' + '='.repeat(60));
  console.log('UPLOAD PREVIEW');
  console.log('='.repeat(60));

  if (newFiles.length > 0) {
    console.log(`\nNEW ISSUES TO CREATE (${newFiles.length}):`);
    console.log('-'.repeat(40));

    const byType: Record<string, ParsedMarkdownFile[]> = {};
    for (const f of newFiles) {
      const type = f.jira.type;
      if (!byType[type]) byType[type] = [];
      byType[type].push(f);
    }

    for (const [type, typeFiles] of Object.entries(byType)) {
      console.log(`\n  ${type}s (${typeFiles.length}):`);
      for (const f of typeFiles) {
        const pts = f.jira.story_points > 0 ? ` [${f.jira.story_points}pt]` : '';
        const parent = f.jira.parent ? ` (sub of: ${f.jira.parent})` : '';
        console.log(`    - ${f.title}${pts}${parent}`);
        console.log(`      Labels: ${f.jira.labels.join(', ') || 'none'}`);
      }
    }
  }

  if (existingFiles.length > 0) {
    console.log(`\nEXISTING ISSUES TO UPDATE (${existingFiles.length}):`);
    console.log('-'.repeat(40));
    for (const f of existingFiles) {
      console.log(`    - ${f.jira.issue_key}: ${f.title}`);
    }
  }

  console.log('\n' + '='.repeat(60));
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log('Jira Markdown Uploader');
  console.log('='.repeat(40));

  if (!JIRA_BASE_URL) {
    console.error('\nError: JIRA_BASE_URL environment variable is required');
    console.error('Example: export JIRA_BASE_URL="https://your-domain.atlassian.net"');
    rl.close();
    process.exit(1);
  }

  if (!JIRA_EMAIL || !JIRA_API_TOKEN) {
    console.error('\nError: JIRA_EMAIL and JIRA_API_TOKEN environment variables are required');
    console.error('Get API token at: https://id.atlassian.com/manage-profile/security/api-tokens');
    console.error('  export JIRA_API_TOKEN="your-token"');
    rl.close();
    process.exit(1);
  }

  const isDryRun = process.argv.includes('--dry-run');
  const baseDir = process.argv.slice(2).find(a => !a.startsWith('--')) || './jobs';
  console.log(`\nSearching for result folders in: ${baseDir}`);

  const resultFolders = findResultFolders(baseDir);

  if (resultFolders.length === 0) {
    console.log('No result folders found.');
    rl.close();
    return;
  }

  console.log('\nFound result folders:\n');
  resultFolders.forEach((folder, index) => {
    const relativePath = path.relative(process.cwd(), folder);
    const fileCount = parseMarkdownFiles(folder).length;
    console.log(`  ${index + 1}. ${relativePath} (${fileCount} files)`);
  });

  const selection = await prompt('\nSelect folder number (or "q" to quit): ');

  if (selection.toLowerCase() === 'q') {
    console.log('Bye.');
    rl.close();
    return;
  }

  const selectedIndex = parseInt(selection, 10) - 1;
  if (isNaN(selectedIndex) || selectedIndex < 0 || selectedIndex >= resultFolders.length) {
    console.error('Invalid selection.');
    rl.close();
    process.exit(1);
  }

  const selectedFolder = resultFolders[selectedIndex];
  console.log(`\nSelected: ${path.relative(process.cwd(), selectedFolder)}`);

  const files = parseMarkdownFiles(selectedFolder);

  if (files.length === 0) {
    console.log('No markdown files with Jira frontmatter found.');
    rl.close();
    return;
  }

  const selectedProject = await selectProject();
  console.log(`\nTarget project: ${selectedProject}`);

  console.log('\nDiscovering custom field IDs...');
  const fieldIds = await discoverFieldIds();
  if (fieldIds.epicLink) {
    console.log(`  Epic Link field: ${fieldIds.epicLink}`);
  } else {
    console.log('  Epic Link field: not found');
  }
  if (fieldIds.storyPoints) {
    console.log(`  Story Points field: ${fieldIds.storyPoints}`);
  } else {
    console.log('  Story Points field: not found');
  }

  const linkTypes = await fetchLinkTypes();
  console.log(`  Available link types: ${linkTypes.join(', ')}`);

  const validation = await validateBeforeUpload(files, selectedProject, fieldIds);
  if (!validation.valid) {
    console.error('\nValidation failed. Please fix the issues above before uploading.');
    rl.close();
    process.exit(1);
  }

  if (validation.warnings.length > 0) {
    const proceed = await prompt('\nContinue despite warnings? (y/n): ');
    if (proceed.toLowerCase() !== 'y') {
      console.log('Aborted.');
      rl.close();
      return;
    }
  }

  const sortedFiles = files.sort((a, b) => {
    const typeOrder: Record<string, number> = { Story: 0, Spike: 1, Task: 2 };
    const aOrder = typeOrder[a.jira.type] ?? 3;
    const bOrder = typeOrder[b.jira.type] ?? 3;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return a.jira.sprint - b.jira.sprint;
  });

  printPreview(sortedFiles);

  const epicNames = [...new Set(sortedFiles.map(f => f.jira.epic).filter(Boolean))];
  const epicKeyMap: Record<string, string> = {};

  if (epicNames.length > 0) {
    console.log('\nResolving epic links...');
    for (const epicName of epicNames) {
      const epicKey = await findEpicByName(epicName, selectedProject);
      if (epicKey) {
        epicKeyMap[epicName] = epicKey;
        console.log(`  Found: "${epicName}" -> ${epicKey}`);
      } else {
        console.warn(`  Warning: Epic "${epicName}" not found`);
      }
    }
  }

  const csvPath = path.join(selectedFolder, 'jira-import.csv');
  const initialCsv = generateCsv(sortedFiles, epicKeyMap, selectedProject);
  fs.writeFileSync(csvPath, initialCsv, 'utf-8');
  console.log(`\nCSV generated: ${path.relative(process.cwd(), csvPath)}`);

  if (isDryRun) {
    console.log('\n[DRY RUN] Skipping upload. CSV saved for manual import.');
    rl.close();
    return;
  }

  const confirm = await prompt('\nProceed with upload to Jira? (y/n): ');

  if (confirm.toLowerCase() !== 'y') {
    console.log('CSV saved. You can import it manually via Jira.');
    rl.close();
    return;
  }

  console.log('\nUploading to Jira...\n');

  const createdIssues: CreatedIssueMap = {};

  for (const file of sortedFiles) {
    if (file.jira.issue_key) {
      process.stdout.write(`Updating ${file.jira.issue_key}... `);
      const success = await updateJiraIssue(file);
      console.log(success ? 'OK' : 'FAILED');
      if (success) {
        createdIssues[file.fileName] = { key: file.jira.issue_key, id: file.jira.issue_id || '' };

        if (file.jira.parent) {
          const fileDir = path.dirname(file.fileName);
          const parentRelativePath = fileDir ? path.join(fileDir, file.jira.parent) : file.jira.parent;
          const parentIssue = createdIssues[parentRelativePath];

          if (parentIssue) {
            const existingLinks = await fetchIssueLinks(file.jira.issue_key);
            for (const link of existingLinks) {
              if (link.type === 'Relates') {
                console.log(`  Removing old link to ${link.linkedIssueKey}...`);
                await deleteIssueLink(link.id);
              }
            }
            console.log(`  Linking ${file.jira.issue_key} -> ${parentIssue.key}...`);
            await createIssueLink(file.jira.issue_key, parentIssue.key, 'Relates');
          }
        }
      }
      continue;
    }

    const epicKey = epicKeyMap[file.jira.epic] || null;

    let parentKey: string | null = null;
    if (file.jira.parent) {
      const fileDir = path.dirname(file.fileName);
      const parentRelativePath = fileDir ? path.join(fileDir, file.jira.parent) : file.jira.parent;
      console.log(`  Looking for parent: "${parentRelativePath}"`);
      const parentIssue = createdIssues[parentRelativePath];
      if (parentIssue) {
        parentKey = parentIssue.key;
        console.log(`  Found parent: ${parentKey}`);
      } else {
        console.warn(`  Warning: Parent "${parentRelativePath}" not found for ${file.fileName}`);
      }
    }

    process.stdout.write(`Creating: ${file.title.substring(0, 50)}... `);
    const issue = await createJiraIssue(file, epicKey, parentKey, selectedProject, validation.availableFields, fieldIds);

    if (issue) {
      console.log(issue.key);
      createdIssues[file.fileName] = issue;
      updateFileWithIssueKey(file, issue);
    } else {
      console.log('FAILED');
    }
  }

  const newFilesWithBlockedBy = sortedFiles.filter(
    f => !f.jira.issue_key && f.jira.blocked_by && f.jira.blocked_by.length > 0
  );

  if (newFilesWithBlockedBy.length > 0) {
    console.log('\nCreating blocked_by links...');
    for (const file of newFilesWithBlockedBy) {
      const currentIssue = createdIssues[file.fileName];
      if (!currentIssue) continue;

      for (const blockerFileName of file.jira.blocked_by!) {
        const blockerIssue = createdIssues[blockerFileName];
        if (blockerIssue) {
          await createIssueLink(currentIssue.key, blockerIssue.key, 'Blocks');
          console.log(`  Linked: ${blockerIssue.key} blocks ${currentIssue.key}`);
        }
      }
    }
  }

  const issueKeyMap: Record<string, string> = {};
  for (const [fileName, issue] of Object.entries(createdIssues)) {
    issueKeyMap[fileName] = issue.key;
  }
  const finalCsv = generateCsv(sortedFiles, epicKeyMap, selectedProject, issueKeyMap);
  fs.writeFileSync(csvPath, finalCsv, 'utf-8');

  console.log('\n' + '='.repeat(40));
  console.log('DONE');
  console.log(`Created/Updated: ${Object.keys(createdIssues).length} issues`);
  console.log('Issue keys have been saved to markdown files and CSV.');
  console.log('='.repeat(40));

  rl.close();
}

main().catch(err => {
  console.error(err);
  rl.close();
  process.exit(1);
});
