/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('sizes the linked-habit selector to its footer column', () => {
  const css = readFileSync('src/index.css', 'utf8')
  const rule = css.match(/\.habit-link-control select \{([^}]*)\}/)?.[1]
  expect(rule).toMatch(/\bwidth: 100%;/)
})
