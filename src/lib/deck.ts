/**
 * Swipe to decide: what's in my deck.
 *
 * - Ideas waiting for a yes that I haven't swiped on (not bookings or
 *   tickets with a date: those are a yes/no in Ideas, not a matter of taste).
 * - Places on our list my partner is keen on and I haven't said either way.
 */
import { app, me, partner } from './state.svelte'
import type { Cat, Idea, Place } from './types'

export interface Card {
  type: 'idea' | 'place'
  id: string
  name: string
  cat: Cat
  area: string | null
  blurb: string | null
  lat: number | null
  lng: number | null
  other: 'keen' | 'nah' | 'unknown' // what my partner said
  from: string | null
}

export function swipeDeck(): Card[] {
  const mine = new Set(app.data.myVotes.map((v) => v.target))
  const meId = me()?.id
  const them = partner()
  const ideas = app.data.ideas
    .filter((i) => i.status === 'new' && !i.date && !mine.has(`idea:${i.id}`))
    .map((i: Idea): Card => {
      const theirs = them ? i.votes.find((v) => v.userId === them.id) : undefined
      return {
        type: 'idea',
        id: i.id,
        name: i.title,
        cat: i.cat,
        area: i.area,
        blurb: i.caption,
        lat: i.lat,
        lng: i.lng,
        other: theirs ? (theirs.keen ? 'keen' : 'nah') : 'unknown',
        from: i.handle,
      }
    })
  const places = them && meId
    ? app.data.places
        .filter((p) => !p.tried && p.keen.includes(them.id) && !p.keen.includes(meId) && !mine.has(`place:${p.id}`))
        .map((p: Place): Card => ({ type: 'place', id: p.id, name: p.name, cat: p.cat, area: p.area, blurb: p.note, lat: p.lat, lng: p.lng, other: 'keen', from: null }))
    : []
  return [...places, ...ideas]
}
