import type { Cat } from './types'

export const CATS: Cat[] = ['food', 'activity', 'event']
export const CAT_LABEL: Record<Cat, string> = { food: 'Food', activity: 'Activity', event: 'Event' }
export const CAT_PLURAL: Record<Cat, string> = { food: 'Food', activity: 'Activities', event: 'Events' }
/** Card header colours for swipe, from the chips. */
export const CAT_COLOURS: Record<Cat, { bg: string; fg: string }> = {
  food: { bg: '#F7E1D6', fg: '#8A3A17' },
  activity: { bg: '#DCEDE6', fg: '#0F5C4A' },
  event: { bg: '#DDE6F6', fg: '#2A4F94' },
}
/** Sit bands on the calendar, in order of the sit's start. */
export const SIT_COLOURS = ['#8E6CC0', '#2F7FC1', '#C9772F', '#3F8F5A', '#B5487A', '#8C8A84']

/** Deal runs on that weekday (0 = Monday) and day, and hasn't ended. A deal with no days isn't tied to a night. */
export function dealOn(deal: { days: number[]; until: string | null } | null, weekdayIdx: number, day: string): boolean {
  if (!deal) return false
  if (deal.until && day > deal.until) return false
  return deal.days.includes(weekdayIdx)
}
