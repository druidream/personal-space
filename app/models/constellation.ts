import { parseThoughtVersions, type ThoughtVersions } from './thought.ts'
import { characterCount } from './writingStats.ts'

export type SkySource = {
  id: string
  body: string
  versions: unknown
  createdAt: string
}

export type SkyStar = {
  id: string
  body: string
  versions: ThoughtVersions
  createdAt: string
  /** Stable point in the sky, from the thought id alone. */
  x: number
  y: number
  radius: number
  halo: number
  multilingual: boolean
  /** 0–1, used only to stagger a slow glow. */
  phase: number
}

const MARGIN_X = 0.07
const MARGIN_Y = 0.1

/** Same id always returns the same point. A new thought cannot move the others. */
export function starPoint(id: string): { x: number; y: number } {
  return {
    x: MARGIN_X + unitHash(`${id}:x`) * (1 - MARGIN_X * 2),
    y: MARGIN_Y + unitHash(`${id}:y`) * (1 - MARGIN_Y * 2),
  }
}

export function starRadius(characters: number): number {
  const t = Math.min(Math.log1p(Math.max(characters, 0)) / Math.log1p(600), 1)
  return 1.7 + t * 2.1
}

export function starHalo(characters: number): number {
  return starRadius(characters) * 5.5
}

export function placeStars(rows: readonly SkySource[]): SkyStar[] {
  return rows.flatMap((row) => {
    if (!row.id || typeof row.body !== 'string') {
      return []
    }
    const versions = parseThoughtVersions(row.versions)
    const characters =
      characterCount(row.body) +
      Object.values(versions).reduce((sum, text) => sum + characterCount(text ?? ''), 0)
    const point = starPoint(row.id)
    return [
      {
        id: row.id,
        body: row.body,
        versions,
        createdAt: row.createdAt,
        x: point.x,
        y: point.y,
        radius: starRadius(characters),
        halo: starHalo(characters),
        multilingual: Object.keys(versions).length > 0,
        phase: unitHash(`${row.id}:phase`),
      },
    ]
  })
}

/** FNV-1a, mapped to 0–1. Stable across sessions. */
export function unitHash(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) / 4294967295
}
