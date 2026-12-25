import { readFileSync, writeFileSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")

const files = [
  "app/admin/cards/page.tsx",
  "app/admin/loans/page.tsx",
  "app/admin/funding/page.tsx",
  "app/admin/crypto/page.tsx",
  "app/admin/accounts/page.tsx",
  "app/admin/receipts/page.tsx",
]

const OLD = "â€”"
const NEW = "—"
let total = 0

for (const rel of files) {
  const path = join(root, rel)
  const original = readFileSync(path, "utf8")
  let count = 0
  const fixed = original.replaceAll(OLD, () => {
    count++
    return NEW
  })
  if (count > 0) {
    writeFileSync(path, fixed, "utf8")
    console.log(`${rel}: replaced ${count} occurrence(s)`)
  } else {
    console.log(`${rel}: no matches`)
  }
  total += count
}
console.log(`fix-mojibake: done, ${total} total replacement(s)`)

for (const rel of files) {
  const path = join(root, rel)
  const text = readFileSync(path, "utf8")
  if (text.charCodeAt(0) === 0xfeff) console.log(`${rel}: BOM preserved`)
}

const remaining = files.filter((rel) => readFileSync(join(root, rel), "utf8").includes(OLD))
if (remaining.length) {
  console.error("FAIL: remaining mojibake in:", remaining)
  process.exit(1)
}
console.log("fix-mojibake: zero mojibake remain")