// Check lazy API imports without the project's node_modules masking missing files.
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const dir = mkdtempSync(join(tmpdir(), 'bw-netlify-'))
try {
  cpSync('.netlify/functions-internal/server', dir, { recursive: true, dereference: true })
  const root = join(dir, 'chunks/routes/api')
  const routes = readdirSync(root, { recursive: true }).filter(file => file.endsWith('.mjs'))
  assert(routes.includes('auth/login.post.mjs'))
  for (const route of routes) await import(pathToFileURL(join(root, route)))
  console.log('Loaded all ' + routes.length + ' isolated Netlify API modules')
}
finally {
  rmSync(dir, { recursive: true, force: true })
}
