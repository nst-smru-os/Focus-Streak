const { test } = await import(process.env.VITEST ? 'vitest' : 'node:test')
import assert from 'node:assert/strict'
import { checkBody, checkIssue, isMaintainer, missingTrailers } from './pr-policy.mjs'

const good = `## What changed
Added a timer.
## Why
To track work.
## Linked issue
Closes #12
## Screenshot
No UI change
## How I tested it
Ran checks.
## AI usage
- [x] None
- [ ] Assisted (AI helped)
- [ ] Mostly generated (AI wrote most)
Tool and model:
What the AI did:
What I did myself:
- [x] I have read every line in this PR and can explain it.
`
test('valid None and assisted disclosures', () => {
  assert.deepEqual(checkBody(good), { failures: [], issueNumber: 12 })
  const assisted = good.replace('[x] None', '[ ] None').replace('[ ] Assisted', '[x] Assisted').replace('Tool and model:', 'Tool and model: Cursor and Claude').replace('What the AI did:', 'What the AI did: drafted a helper').replace('What I did myself:', 'What I did myself: tested it')
  assert.deepEqual(checkBody(assisted).failures, [])
  assert.ok(checkBody(assisted.replace('Tool and model: Cursor and Claude', 'Tool and model:')).failures.some((f) => f.includes('Tool and model')))
})
test('empty, placeholders, comments and unchecked template are rejected', () => {
  assert.ok(checkBody('').failures.length)
  for (const text of ['<!-- wrote code -->', 'TODO', '- [ ] explain change']) assert.ok(checkBody(good.replace('Added a timer.', text)).failures.some((f) => f.includes('What changed')))
  assert.ok(checkBody(good.replace('[x] None', '[ ] None')).failures.some((f) => f.includes('exactly one AI')))
  assert.ok(checkBody(good.replace('[x] I have read', '[ ] I have read')).failures.some((f) => f.includes('explain every line')))
  assert.ok(checkBody(good.replace('[ ] Assisted', '[x] Assisted')).failures.some((f) => f.includes('exactly one AI')))
})
test('closure references are unique, local and outside examples', () => {
  for (const ref of ['Closes #12, #13', 'Closes #12 and #13', 'Closes #12 Fixes #13', 'Closes owner/repo#12', 'Closes #12 and owner/repo#13', 'Closes #12\nFixes #12', 'Closes https://github.com/a/b/issues/12']) assert.equal(checkBody(good.replace('Closes #12', ref)).issueNumber, null, ref)
  assert.equal(checkBody(good.replace('Closes #12', '<!-- Closes #12 -->')).issueNumber, null)
  assert.equal(checkBody(good.replace('Closes #12', '```text\nCloses #12\n```')).issueNumber, null)
  assert.equal(checkBody(good.replace('Closes #12', '    Closes #12')).issueNumber, null)
  assert.equal(checkBody(good.replace('Closes #12', '```text\nCloses #12')).issueNumber, null)
  assert.equal(checkBody(good.replace('Closes #12', 'Closes #12\n<!-- Fixes #13 -->\n```\nFixes #14\n```')).issueNumber, 12)
})
test('headings must be exact and ordered', () => {
  assert.ok(checkBody(good.replace('## Why', '## Reason')).failures.some((f) => f.includes('headings')))
})
test('issue verification closes unclaimed issues but not missing issues or PR references', () => {
  assert.equal(checkIssue(null, 'student').close, false)
  assert.equal(checkIssue({ pull_request: {} }, 'student').close, false)
  assert.equal(checkIssue({ assignees: [] }, 'student').close, true)
  assert.equal(checkIssue({ assignees: [{ login: 'other' }] }, 'student').close, true)
  assert.equal(checkIssue({ assignees: [{ login: 'Student' }] }, 'student').failure, null)
})
test('AI disclosure accepts multiline answers from the template', () => {
  const assisted = good.replace('[x] None', '[ ] None').replace('[ ] Assisted', '[x] Assisted')
    .replace('Tool and model:', 'Tool and model:\n\nCodex, GPT 6.1 Terra')
    .replace('What the AI did:', 'What the AI did:\n\nDrafted a helper')
    .replace('What I did myself:', 'What I did myself:\n\nReviewed and tested the helper')
  assert.deepEqual(checkBody(assisted).failures, [])
  assert.ok(checkBody(assisted.replace('Codex, GPT 6.1 Terra', '<!-- fill this in -->')).failures.some((f) => f.includes('Tool and model')))
})
test('bypass is restricted to maintainers, admins or explicit label', () => {
  for (const permission of ['read', 'write', 'triage', 'none', undefined]) assert.equal(isMaintainer({ permission }), false)
  assert.equal(isMaintainer({ permission: 'maintain' }), true)
  assert.equal(isMaintainer({ permission: 'admin' }), true)
  assert.equal(isMaintainer({ labels: ['maintainer'] }), true)
})
test('commit disclosure is warning data', () => {
  assert.deepEqual(missingTrailers([{ sha: 'abcdef123', commit: { message: 'change\n\nAI-Assisted: no' } }, { sha: '123456789', commit: { message: 'change' } }]), ['1234567'])
})
