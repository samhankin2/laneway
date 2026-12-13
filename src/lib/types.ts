export type Day = string // YYYY-MM-DD, local calendar
export type Cat = 'food' | 'activity' | 'event'

export interface User {
  id: string
  email: string
  displayName: string | null
}

export interface Member {
  id: string
  name: string
  me: boolean
}

export interface Deal {
  title: string
  when: string | null
  days: number[] // 0 = Monday
  ends: string | null
  until: Day | null
  source: string | null
  url: string | null
}

export interface Place {
  id: string
  name: string
  cat: Cat
  drinks: boolean
  area: string | null
  address: string | null
  lat: number | null
  lng: number | null
  geo: string | null
  link: string | null
  note: string | null
  source: string
  keen: string[]
  tried: boolean
  triedAt: string | null
  rating: number | null
  deal: Deal | null
  eventDate: Day | null
  eventTime: string | null
  createdBy: string | null
  createdAt: string
}

export interface Sit {
  id: string
  name: string
  address: string | null
  lat: number | null
  lng: number | null
  start: Day
  end: Day
  note: string | null
}

export interface Plan {
  id: string
  date: Day
  time: string | null
  title: string
  placeId: string | null
  label: string | null
  dinnerOut: boolean
  inMealPlan: boolean
  note: string | null
  createdBy: string | null
}

export interface Idea {
  id: string
  source: 'instagram' | 'gmail' | 'share' | 'claude' | 'deal'
  kind: 'post' | 'booking' | 'tickets' | 'newsletter' | 'offer'
  handle: string | null
  subject: string | null
  title: string
  caption: string | null
  cat: Cat
  drinks: boolean
  area: string | null
  address: string | null
  lat: number | null
  lng: number | null
  url: string | null
  date: Day | null
  time: string | null
  deal: Deal | null
  placeId: string | null
  status: 'new' | 'saved' | 'ignored'
  createdAt: string
  votes: { userId: string; keen: boolean }[]
}

export interface MealResult {
  status: 'set' | 'already' | 'conflict' | 'off' | 'none'
  planned?: string
}

export interface LanewayState {
  members: Member[]
  settings: { mealSync: boolean }
  places: Place[]
  sits: Sit[]
  plans: Plan[]
  ideas: Idea[]
  accounts: string[]
  myVotes: { target: string; keen: boolean }[]
}

export interface Draft {
  url: string | null
  name: string | null
  area: string | null
  address: string | null
  caption: string | null
  handle: string | null
  lat: number | null
  lng: number | null
  cat: Cat
  drinks: boolean
  source: string
}

/** A night in HealthLog's meal plan. */
export interface Night {
  id: string
  date: Day
  kind: 'dish' | 'out' | 'leftovers' | 'takeaway' | 'freezer'
  raw: string | null
  note: string | null
}

export interface Want {
  id: string
  text: string
  level: number
  done: boolean
}
