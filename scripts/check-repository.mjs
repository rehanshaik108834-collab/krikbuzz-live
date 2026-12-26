// Run from a Git checkout. Only inspect tracked files, without following remote links.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {posix as path} from 'node:path'

const files = execFileSync('git', ['ls-files', '-z'], {encoding:'utf8'}).split('\0').filter(Boolean)
assert.equal(new Set(files.map(file => file.toLowerCase())).size, files.length, 'Case collision in tracked paths')
const paths = new Set(files)
const text = new Map()
const decoder = new TextDecoder('utf-8', {fatal:true})
for (const file of files) {
  for (let dir = path.dirname(file); dir !== '.'; dir = path.dirname(dir)) paths.add(dir)
  const data = readFileSync(file)
  assert.ok(data.length, file + ' is empty')
  if (file.endsWith('.png')) {
    assert.equal(data.subarray(0,8).toString('hex'), '89504e470d0a1a0a', file)
    const size = Number(file.match(/icon-(\d+)\.png$/)?.[1])
    for (const offset of [16,20]) {
      const dimension = data.readUInt32BE(offset)
      assert.ok(size ? dimension === size : dimension > 0, file)
    }
    continue
  }
  try {
    const body = decoder.decode(data)
    assert.doesNotMatch(body, /^(?:<<<<<<< |>>>>>>> )/m)
    if (/\.(json|webmanifest)$/.test(file)) JSON.parse(body)
    if (file.endsWith('.jsonl')) for (const line of body.trim().split('\n')) JSON.parse(line)
    text.set(file, body)
  } catch (error) {
    throw new Error(file + ' failed validation', {cause:error})
  }
}

let links = 0
for (const [file, body] of text) {
  if (!file.endsWith('.md')) continue
  for (const [,url] of body.matchAll(/(?:\]\(|(?:src|href)=")([^)"\s]+)/g)) {
    if (/^(?:\w+:|\/\/)/.test(url)) continue
    const [relative, fragment] = url.split('#')
    const target = relative ? path.join(path.dirname(file), decodeURIComponent(relative)) : file
    assert.ok(paths.has(target), file + ' links to missing path ' + target)
    if (fragment && target.endsWith('.md')) {
      const headings = Array.from(text.get(target).matchAll(/^#+ (.+)/gm),
        m => m[1].trim().toLowerCase().replace(/[^\p{L}0-9_ -]/gu,'').replaceAll(' ', '-'))
      assert.ok(headings.includes(decodeURIComponent(fragment)), file + ' has broken anchor ' + url)
    }
    links++
  }
}
console.log(files.length, 'tracked files checked,', links, 'local documentation links resolved')
