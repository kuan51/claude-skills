'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Content only: the skills' rules must stay written down. Behaviour needs a model in the loop.
const PLUGIN = path.join(__dirname, '..');
const ROOT = path.join(PLUGIN, '..', '..');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const has = (text, needles, file) => {
  for (const n of needles) assert.ok(text.includes(n), `${file} must name ${n}`);
};

test('setup asks once, writes the config, and never connects a server', () => {
  has(read(PLUGIN, 'skills', 'setup', 'SKILL.md'), ['AskUserQuestion', '.claude/fabflows.json', 'never runs `claude mcp add`', '"parent"', 'filed under a parent', 'hold child tickets', 'jira_get_issue'], 'setup/SKILL.md');
});

test('ticket names every tool, every template label and each standing rule', () => {
  const tools = [
    'issue_read', 'issue_write', 'add_issue_comment',
    'getJiraIssue', 'createJiraIssue', 'editJiraIssue', 'getTransitionsForJiraIssue', 'transitionJiraIssue',
    'addCommentToJiraIssue', 'addOrEditJiraIssueComment',
    'get_issue', 'save_issue', 'save_comment',
    'parent_issue_number', 'parent_owner',
    'getJiraIssueRemoteIssueLinks', 'jira_create_remote_issue_link', 'jira-work-item-links-jira-work-item-remote-link',
  ];
  const labels = ['## Why', '## Behaviour', '## Check', '## Out of scope', '## Decisions', '## Links'];
  const rules = ['## Parent', 'never re-parents', 'read the parent', '**confirmed**', 'Closes #N', 'Fixes KEY', 'carries `Refs` only', 'edited in place', '## Web link', '| Web link |', 'include: "remote_links"', '`jira_links`', 'skip steps 2 and 3', 'never after a later push', 'as a web link by hand', 'never ask for, read or use an API token', 'add the web link', 'was really created', 'go to step 3', 'rather than replacing the list', 'jira_transition_issue', 'jira_add_comment', 'closest match', 'leave the status alone', 'Never create a status', 'its `to` status', 'never on the transition name', 'Only move a ticket forward', 'none, use in progress', 'Done, Closed or Resolved', 'Wont Fix'];
  has(read(PLUGIN, 'skills', 'ticket', 'SKILL.md'), [...tools, ...labels, ...rules], 'ticket/SKILL.md');
});

test('ticket assigns the PR and the linked ticket to the MCP user', () => {
  const ticket = read(PLUGIN, 'skills', 'ticket', 'SKILL.md');
  const section = (h) => {
    const start = ticket.indexOf(h);
    assert.ok(start >= 0, `ticket/SKILL.md must have ${h}`);
    const end = ticket.indexOf('\n## ', start + h.length);
    return ticket.slice(start, end < 0 ? undefined : end);
  };
  has(section('## Permission'), ['assign the PR, and an unassigned ticket, to the signed-in user'], 'ticket/SKILL.md Permission');
  has(section('## The pull request'), [
    'get_me', 'atlassianUserInfo', 'getJiraIssue', 'issue_read', 'issue_number',
    'gh pr edit <number> --add-assignee @me', 'gh issue edit <number> --add-assignee @me',
    'assignee: { accountId', 'replaces every assignee', 'current assignee first',
    'held by someone else', 'mcp-atlassian', 'never blocks',
  ], 'ticket/SKILL.md The pull request');
});

test('ticket logs actions git cannot see as PLANNED then outcome comments', () => {
  // SKILL.md sits at the compaction cap, so it points at the reference that holds the rules.
  const ticket = read(PLUGIN, 'skills', 'ticket', 'SKILL.md');
  has(ticket, ['## Run log', 'references/run-log.md', 'the only comments are the Run log and one at close'], 'ticket/SKILL.md');
  const RUN_LOG = path.join('skills', 'ticket', 'references', 'run-log.md');
  has(read(PLUGIN, RUN_LOG).replace(/\s+/g, ' '), [
    'action git cannot see', 'deploy', 'data migration', 'credential rotation', 'live system', 'skipped check',
    'one comment starting `PLANNED:`', 'one comment starting `CONFIRMED:`, `FAILED:` or `SKIPPED:`',
    'CONFIRMED and FAILED name the exact command or check in backticks',
    'Standing permission covers these comments on a confirmed link',
    'Spec text, status and progress notes still never go in comments', 'No secrets or PHI in a comment',
  ], RUN_LOG);
});

// The steps brainstorming used to carry, and the section of ticket/SKILL.md that points at them.
const FROM_BRAINSTORMING = path.join('skills', 'ticket', 'references', 'spec-from-brainstorming.md');
const fromBrainstormingSection = () => {
  const ticket = read(PLUGIN, 'skills', 'ticket', 'SKILL.md');
  const start = ticket.indexOf('## Spec from brainstorming');
  assert.ok(start >= 0, 'ticket/SKILL.md must have ## Spec from brainstorming');
  const end = ticket.indexOf('\n## ', start + 1);
  return ticket.slice(start, end < 0 ? undefined : end);
};

test('spec from brainstorming approves and checks the ticket through Write-tool files', () => {
  has(read(PLUGIN, FROM_BRAINSTORMING), ['ticket.js approve', 'ticket.js check', 'written with the Write tool'], FROM_BRAINSTORMING);
  // The security rule stays in the text that is always loaded, not only in the reference file.
  has(fromBrainstormingSection(), ['references/spec-from-brainstorming.md', 'written with the Write tool', 'never inside a shell command'], 'ticket/SKILL.md Spec from brainstorming');
});

test('spec from brainstorming and ticket show the user raw ticket text', () => {
  const review = ['raw diff', 'description only', 'diff -u', 'did not write', 'full raw'];
  const brainstorming = read(PLUGIN, FROM_BRAINSTORMING);
  has(brainstorming, [...review, 'ticket.js status'], FROM_BRAINSTORMING);
  const ticket = read(PLUGIN, 'skills', 'ticket', 'SKILL.md');
  has(ticket, review, 'ticket/SKILL.md');
  const afterMerge = ticket.slice(ticket.indexOf('## After a PR closes'));
  has(afterMerge, ['Refs-only', 'clear --pr'], 'ticket/SKILL.md after-merge paragraph');
});

test('setup asks for compliance frameworks', () => {
  const needles = ['compliance.frameworks', '`soc2`', '`iso27001`', '`iec62304`', 'lowercased', 'leaves compliance off', '**None** leaves compliance off', 'typed `none`', '**None** together with any framework is refused'];
  has(read(PLUGIN, 'skills', 'setup', 'SKILL.md'), needles, 'setup/SKILL.md');
});

test('ticket and spec from brainstorming carry the Compliance section and its labels', () => {
  const ticket = read(PLUGIN, 'skills', 'ticket', 'SKILL.md');
  has(ticket, [
    '## Compliance', '- Controls:', '- Change:', '- Class:', '- Traces:', 'ticket.js labels',
    'never guesses', 'never blocks', 'before `Links`', 'Decisions or Compliance;\n  then re-approve',
    '`editJiraIssue` with `fields: { labels: [...] }`',
  ], 'ticket/SKILL.md');
  has(read(PLUGIN, FROM_BRAINSTORMING), ['Compliance section', 'show the user the refusal'], FROM_BRAINSTORMING);
});

test('trace enriches through MCP, reports flags only and keeps the report out of the repo', () => {
  const needles = [
    'ticket.js trace', '--enrich', 'get_reviews', 'never commits', 'Write tool', 'newest tag',
    '--unshallow', 'Delete the scratch directory', 'outside the repo', 'SHA, PR, key and flags',
    'merge_commit_sha', '$HOME', 'whether or not',
  ];
  has(read(PLUGIN, 'skills', 'trace', 'SKILL.md'), needles, 'trace/SKILL.md');
});

test('no skill or README names the old single state file', () => {
  const files = [
    ['README.md'],
    ...fs.readdirSync(path.join(PLUGIN, 'skills')).map((d) => ['skills', d, 'SKILL.md']),
  ];
  for (const f of files) {
    const text = read(PLUGIN, ...f);
    assert.ok(!/fabflows\/ticket(?!s)/.test(text), `${f.join('/')} names fabflows/ticket`);
  }
});

test('the README names the ticket hook, the ticket skills and raw review', () => {
  const readme = read(PLUGIN, 'README.md');
  const warning = readme.slice(0, readme.indexOf('## Upgrading'));
  has(warning, ['ticket.js'], 'README hook warning');
  const upgrade = readme.slice(readme.indexOf('## Upgrading'), readme.indexOf("## What's included")).replace(/\s+/g, ' ');
  has(upgrade, ['installed and enabled wherever fabflows runs', "project's own plugin settings", 'builds stop', 'no longer checked'], 'README upgrade step');
  const included = readme.slice(readme.indexOf("## What's included"), readme.indexOf('## Tickets'));
  has(included, ['`setup`', '`ticket`'], "README What's included");
  const tickets = readme.slice(readme.indexOf('## Tickets'), readme.indexOf('\n## ', readme.indexOf('## Tickets') + 1));
  has(tickets, ['raw diff', 'per-branch', 'unclosed `<!--`', 'refuses', 'worktree'], 'README Tickets');
});

test('fabflows-tickets documents the trace report and the compliance limits', () => {
  const plugin = JSON.parse(read(PLUGIN, '.claude-plugin', 'plugin.json'));
  const market = JSON.parse(read(ROOT, '.claude-plugin', 'marketplace.json')).plugins.find((p) => p.name === 'fabflows-tickets');
  assert.ok(market, 'marketplace.json must register fabflows-tickets');
  const bullet = read(ROOT, 'README.md').split('\n- **').find((b) => b.startsWith('[fabflows-tickets]'));
  assert.ok(bullet, 'the root README must have a fabflows-tickets bullet');
  for (const [text, file] of [[plugin.description, 'plugin.json'], [market.description, 'marketplace.json'], [bullet, 'root README bullet']]) {
    has(text.replace(/\s+/g, ' '), ['trace report'], file);
  }
  const readme = read(PLUGIN, 'README.md');
  assert.match(readme, /^## Compliance$/m);
  const start = readme.indexOf('\n## Compliance');
  const section = readme.slice(start, readme.indexOf('\n## Tests', start)).replace(/\s+/g, ' ');
  const limits = [
    'Labels are best-effort', 'AI authorship is detected by trailer and author name only',
    'A re-approved ticket marks earlier commits `spec-changed`', 'no proof of review quality',
  ];
  has(section, limits, 'README Compliance');
  has(read(ROOT, 'CHANGELOG.md'), ['fabflows 0.9.0'], 'CHANGELOG.md');
});

test('the current version is documented', () => {
  const { version } = JSON.parse(read(PLUGIN, '.claude-plugin', 'plugin.json'));
  assert.match(read(PLUGIN, 'README.md'), /^## Tickets$/m);
  const log = read(ROOT, 'CHANGELOG.md');
  assert.ok(log.includes(`fabflows-tickets ${version}`), `CHANGELOG.md must name fabflows-tickets ${version}`);
  // The tickets entry, whichever release is current: a later bump adds its own entry.
  const start = log.indexOf('specs can live in the tracker ticket');
  assert.ok(start >= 0, 'CHANGELOG.md must describe the tickets release');
  const entry = log.slice(start, log.indexOf('\n- **', start));
  has(entry, ['raw', 'per-branch'], 'CHANGELOG.md tickets entry');
});
