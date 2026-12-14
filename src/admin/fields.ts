// The text fields of content.json: every string, found by its path of keys. Only strings are
// edited; numbers, true/false and the shape of the file stay as they are.

export type Field = { path: string[]; value: string }

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

export function fieldsOf(data: Json, path: string[] = []): Field[] {
  if (typeof data === 'string') return [{ path, value: data }]
  if (data === null || typeof data !== 'object') return []
  const out: Field[] = []
  const entries = Array.isArray(data) ? data.map((v, i) => [String(i), v] as const) : Object.entries(data)
  for (const [key, value] of entries) out.push(...fieldsOf(value, [...path, key]))
  return out
}

export function withField(data: Json, path: string[], value: string): Json {
  if (path.length === 0) return typeof data === 'string' ? value : data
  if (data === null || typeof data !== 'object') return data
  const [head, ...rest] = path
  if (Array.isArray(data)) {
    const i = Number(head)
    return data.map((v, k) => (k === i ? withField(v, rest, value) : v))
  }
  if (!Object.prototype.hasOwnProperty.call(data, head)) return data
  const copy: { [key: string]: Json } = {}
  for (const [k, v] of Object.entries(data)) copy[k] = k === head ? withField(v, rest, value) : v
  return copy
}

// The file as the repo keeps it: two-space indent, LF, a final newline.
export function textOf(data: Json): string {
  return JSON.stringify(data, null, 2) + '\n'
}

// "marchhold › gameplay › bronze › title" → a heading and the field's own name.
const SECTION_NAMES: Record<string, string> = { marchhold: 'Main page' }

export function sectionOf(path: string[]): string {
  const parts = path.slice(0, -1).map((p) => SECTION_NAMES[p] ?? p)
  return parts.join(' › ') || 'Top'
}

export function labelOf(path: string[]): string {
  const key = path[path.length - 1] ?? ''
  return key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase())
}

export type { Json }
