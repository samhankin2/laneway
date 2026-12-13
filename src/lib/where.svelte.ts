/**
 * Where are we: the point distances and suggestions follow.
 *
 * - auto (default): today's sit from our calendar; between sits, the next one.
 * - gps: this phone's location, asked for when chosen.
 * - a sit id: picked by hand.
 *
 * The choice is per phone (localStorage), since Sam and Chloe may be apart.
 */
import { app, sitOn } from './state.svelte'
import { addDays, rangeLabel, today } from './dates'
import type { Place, Sit } from './types'

const KEY = 'laneway:where'

export const where = $state({
  mode: (localStorage.getItem(KEY) ?? 'auto') as string,
  gps: null as { lat: number; lng: number; at: number } | null,
  gpsError: '',
  asking: false,
})

export function setMode(mode: string): void {
  where.mode = mode
  try {
    localStorage.setItem(KEY, mode)
  } catch {
    /* fine for this visit */
  }
  if (mode === 'gps') locate()
}

export function locate(): void {
  if (!('geolocation' in navigator)) {
    where.gpsError = "This phone won't share its location with the browser."
    return
  }
  where.asking = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      where.gps = { lat: pos.coords.latitude, lng: pos.coords.longitude, at: Date.now() }
      where.gpsError = ''
      where.asking = false
    },
    (err) => {
      where.gpsError = err.code === err.PERMISSION_DENIED ? 'Location is turned off for Laneway in this browser.' : "Couldn't get a location fix."
      where.asking = false
    },
    { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 },
  )
}

// GPS chosen on an earlier visit: ask again quietly.
if (where.mode === 'gps') locate()

/** The sit we're at today, else the next one coming up. */
export function currentSit(): { sit: Sit; now: boolean } | null {
  const t = today()
  const now = sitOn(t)
  if (now) return { sit: now, now: true }
  const next = [...app.data.sits].filter((s) => s.start > t).sort((a, b) => a.start.localeCompare(b.start))[0]
  return next ? { sit: next, now: false } : null
}

export interface Here {
  lat: number | null
  lng: number | null
  title: string
  sub: string
  short: string // "the Brunswick sit", "you"
}

export function here(): Here {
  if (where.mode === 'gps') {
    return {
      lat: where.gps?.lat ?? null,
      lng: where.gps?.lng ?? null,
      title: 'Near me',
      sub: where.asking ? 'Finding this phone…' : where.gpsError || (where.gps ? "Using this phone's location" : 'Tap to use this phone\'s location'),
      short: 'you',
    }
  }
  const picked = where.mode !== 'auto' ? app.data.sits.find((s) => s.id === where.mode) : null
  if (picked) {
    return { lat: picked.lat, lng: picked.lng, title: `Sitting in ${picked.name}`, sub: `Picked by hand, ${rangeLabel(picked.start, picked.end)}`, short: `the ${picked.name} sit` }
  }
  const cur = currentSit()
  if (cur) {
    const until = cur.now ? `until ${rangeLabel(cur.sit.end, cur.sit.end)}` : `from ${rangeLabel(cur.sit.start, cur.sit.start)}`
    return {
      lat: cur.sit.lat,
      lng: cur.sit.lng,
      title: cur.now ? `Sitting in ${cur.sit.name}` : `Next sit: ${cur.sit.name}`,
      sub: `From our sit calendar, ${until}${cur.sit.lat == null ? ". Add an address to see distances" : ''}`,
      short: `the ${cur.sit.name} sit`,
    }
  }
  return { lat: null, lng: null, title: 'Where are we?', sub: 'Add a sit to the calendar, or use this phone', short: 'you' }
}

/** Kilometres between two points (haversine). */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const rad = (x: number): number => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

/** Distance from `from` (default: here) or null when either end has no coordinates. */
export function distance(p: { lat: number | null; lng: number | null }, from: Here = here()): number | null {
  if (p.lat == null || p.lng == null || from.lat == null || from.lng == null) return null
  return km({ lat: from.lat, lng: from.lng }, { lat: p.lat, lng: p.lng })
}

export const distText = (d: number | null): string => (d == null ? '' : d < 10 ? `${d.toFixed(1)} km` : `${Math.round(d)} km`)

/** Closest first; places with no location after, newest first. */
export function byDistance<T extends { lat: number | null; lng: number | null }>(list: T[], from: Here = here()): T[] {
  const withD = list.map((x, i) => ({ x, i, d: distance(x, from) }))
  withD.sort((a, b) => (a.d == null ? 1 : 0) - (b.d == null ? 1 : 0) || (a.d ?? 0) - (b.d ?? 0) || a.i - b.i)
  return withD.map((w) => w.x)
}

/** Untried places, closest first, events only if they haven't happened. */
export function untried(): Place[] {
  const t = today()
  return byDistance(app.data.places.filter((p) => !p.tried && (!p.eventDate || p.eventDate >= t)))
}

/** The next day with no sit booked (within two months), if we have any sits at all. */
export function nextFreeDay(): string | null {
  if (!app.data.sits.length) return null
  let d = today()
  for (let i = 0; i < 62; i++, d = addDays(d, 1)) if (!sitOn(d)) return d
  return null
}
