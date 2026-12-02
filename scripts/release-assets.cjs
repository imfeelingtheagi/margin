const { createHash } = require('node:crypto')
const { createReadStream } = require('node:fs')
const { copyFile, lstat, mkdir, readdir, writeFile } = require('node:fs/promises')
const path = require('node:path')
const manifest = require('../package.json')
const lockfile = require('../package-lock.json')

const targets = {
  'mac-arm64': ['mac-arm64.dmg', 'mac-arm64.zip'],
  'mac-x64': ['mac-x64.dmg', 'mac-x64.zip'],
  'win-x64': ['win-x64.exe'],
  'linux-x64': ['linux-x86_64.AppImage', 'linux-amd64.deb'],
}

function releaseVersion(tag, version = manifest.version, rootLockVersion = lockfile.version, packageLockVersion = lockfile.packages[''].version) {
  const match = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:\.(0|[1-9][0-9]*))?$/.exec(tag)
  if (!match || match[0] !== tag) throw new Error('Expected a release tag vMAJOR.MINOR or vMAJOR.MINOR.PATCH.')
  const expected = `${match[1]}.${match[2]}.${match[3] ?? '0'}`
  if (expected !== version || expected !== rootLockVersion || expected !== packageLockVersion) {
    throw new Error(`Tag ${tag} requires package.json and both root lockfile versions to be ${expected}.`)
  }
  return expected
}

function assetNames(target) {
  if (target !== undefined && !Object.hasOwn(targets, target)) throw new Error(`Unknown release target: ${target}`)
  const suffixes = target === undefined ? Object.values(targets).flat() : targets[target]
  return suffixes.map((suffix) => `${manifest.build.productName}-${manifest.version}-${suffix}`).sort()
}

async function requireAsset(file) {
  const stat = await lstat(file).catch((error) => {
    if (error.code === 'ENOENT') throw new Error(`Missing expected release asset: ${path.basename(file)}`)
    throw error
  })
  if (!stat.isFile() || !stat.size) throw new Error(`Expected a nonempty regular asset: ${path.basename(file)}`)
}

async function stage(target, buildDir, artifactDir) {
  const names = assetNames(target)
  for (const name of names) await requireAsset(path.join(buildDir, name))
  await mkdir(artifactDir, { recursive: true })
  if ((await readdir(artifactDir)).length) throw new Error('Release staging directory must be empty.')
  for (const name of names) await copyFile(path.join(buildDir, name), path.join(artifactDir, name))
  return names
}

async function checksums(directory) {
  const names = assetNames()
  const expected = new Set(names)
  const extra = (await readdir(directory)).filter((name) => !expected.has(name))
  if (extra.length) throw new Error(`Unexpected release asset(s): ${extra.join(', ')}`)
  for (const name of names) await requireAsset(path.join(directory, name))
  const lines = []
  for (const name of names) {
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(path.join(directory, name))) hash.update(chunk)
    lines.push(`${hash.digest('hex')}  ${name}`)
  }
  await writeFile(path.join(directory, 'SHA256SUMS.txt'), `${lines.join('\n')}\n`, { flag: 'wx' })
  return names
}

async function main(args) {
  const [command, ...values] = args
  if (command === 'validate-tag' && values.length === 1) console.log(releaseVersion(values[0]))
  else if (command === 'stage' && values.length === 3) console.log((await stage(...values)).join('\n'))
  else if (command === 'checksums' && values.length === 1) console.log((await checksums(values[0])).join('\n'))
  else throw new Error('Usage: release-assets.cjs validate-tag TAG | stage TARGET BUILD_DIR OUTPUT_DIR | checksums DIRECTORY')
}

if (require.main === module) main(process.argv.slice(2)).catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})

module.exports = { releaseVersion, assetNames, stage, checksums }
