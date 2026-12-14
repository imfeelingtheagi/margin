const { createHash, randomUUID } = require('node:crypto')
const path = require('node:path')
const fs = require('node:fs/promises')

const key = file => createHash('sha256').update(file).digest('hex')
const versionName = /^([a-f0-9]{64})-(\d{13})-([a-f0-9-]{36})\.md$/

// Only opt-in, pre-save copies. Bound storage across the whole profile.
function versionStore(directory, readSnapshot) {
  let pending = Promise.resolve()
  async function list(file) {
    const prefix = file && key(file)
    const entries = await fs.readdir(directory, { withFileTypes: true }).catch(error => {
      if (error.code === 'ENOENT') return []
      throw error
    })
    const results = []
    for (const entry of entries) {
      const match = versionName.exec(entry.name)
      if (!entry.isFile() || !match || (prefix && match[1] !== prefix)) continue
      const stat = await fs.lstat(path.join(directory, entry.name))
      results.push({ id: entry.name, time: Number(match[2]), size: stat.size })
    }
    return results.sort((a,b) => b.time - a.time)
  }
  async function read(file, id) {
    if (typeof id !== 'string' || !versionName.test(id) || !id.startsWith(key(file) + '-')) throw new Error('Invalid revision.')
    const target = path.join(directory, id)
    if (!(await fs.lstat(target)).isFile()) throw new Error('Revision unavailable.')
    const { buffer } = await readSnapshot(target)
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/\r\n?/g, '\n')
  }
  function capture(file, buffer) {
    pending = pending.catch(() => {}).then(async () => {
      await fs.mkdir(directory, { recursive: true, mode: 0o700 })
      const prefix = key(file) + '-'
      const id = prefix + Date.now() + '-' + randomUUID() + '.md'
      await fs.writeFile(path.join(directory, id), buffer, { mode: 0o600, flag: 'wx' })
      let total = 0, count = 0, same = 0
      for (const entry of await list()) {
        if ((entry.id.startsWith(prefix) && ++same > 10) || count >= 100 || total + entry.size > 50 * 1024 * 1024) {
          await fs.unlink(path.join(directory, entry.id))
        } else { count++; total += entry.size }
      }
    })
    return pending
  }
  return { list, read, capture }
}
module.exports = { versionStore }
