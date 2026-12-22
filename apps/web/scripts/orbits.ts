/**
 * Updates the orbit snapshot. Usage: node scripts/orbits.ts [FILE]
 * Leaves the file as it was and exits with an error when the new data is not usable.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { updateSnapshot } from './updateSnapshot.ts'

const file =
  process.argv[2] ?? fileURLToPath(new URL('../public/data/orbits/stations.json', import.meta.url))
const previous = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
  if (error.code === 'ENOENT') return undefined
  throw error
})
const next = await updateSnapshot(previous, Date.now(), fetch)
if (next === undefined) console.log('The snapshot is less than two hours old. Nothing to do.')
else {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, next)
  console.log(`Updated ${file}\n${next}`)
}
