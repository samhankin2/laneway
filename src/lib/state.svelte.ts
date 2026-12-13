import { api, ApiError, type PlanInput } from './api'
import { getToken, setToken } from './auth'
import { dayLabel, isDay, today } from './dates'
import type { Day, LanewayState, MealResult, Member, Place, Plan, Sit, User } from './types'

/* ------------------------------------------------------------------ */
/* Routing: #/near, #/list, #/cal/2026-12-16, #/deals, #/ideas/mail,    */
/* #/meals, #/share?url=...                                             */
/* ------------------------------------------------------------------ */

export type Tab = 'near' | 'list' | 'cal' | 'deals' | 'ideas' | 'meals'
export type Route =
  | { name: 'near' }
  | { name: 'list' }
  | { name: 'cal'; day: Day }
  | { name: 'deals' }
  | { name: 'ideas'; src: 'ig' | 'mail' }
  | { name: 'meals' }
  | { name: 'share'; url: string; text: string }

function parseHash(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const parts = path.split('/').filter(Boolean)
  switch (parts[0]) {
    case 'list':
      return { name: 'list' }
    case 'cal':
      return { name: 'cal', day: parts[1] && isDay(parts[1]) ? parts[1] : '' }
    case 'deals':
      return { name: 'deals' }
    case 'ideas':
      return { name: 'ideas', src: parts[1] === 'mail' ? 'mail' : 'ig' }
    case 'meals':
      return { name: 'meals' }
    case 'share': {
      const q = new URLSearchParams(query)
      return { name: 'share', url: q.get('url') ?? '', text: [q.get('title'), q.get('text')].filter(Boolean).join('\n') }
    }
    default:
      return { name: 'near' }
  }
}

/**
 * The share target (manifest) opens `./?title=&text=&url=`. Hash routing
 * can't see a query string, so turn it into #/share?... and tidy the URL.
 */
function adoptShareTarget(): void {
  const q = new URLSearchParams(window.location.search)
  if (!q.has('url') && !q.has('text') && !q.has('title')) return
  const keep = new URLSearchParams()
  for (const k of ['url', 'text', 'title']) if (q.get(k)) keep.set(k, q.get(k)!)
  window.history.replaceState(null, '', `${window.location.pathname}#/share?${keep}`)
}
adoptShareTarget()

let current = $state<Route>(parseHash(window.location.hash))
window.addEventListener('hashchange', () => {
  current = parseHash(window.location.hash)
  ui.place = null
})

export const route = (): Route => current
export const navigate = (path: string): void => {
  window.location.hash = path
}

/* ------------------------------------------------------------------ */
/* Data                                                                 */
/* ------------------------------------------------------------------ */

const EMPTY: LanewayState = { members: [], settings: { mealSync: true }, places: [], sits: [], plans: [], ideas: [], accounts: [], myVotes: [] }

export const app = $state({
  status: 'loading' as 'loading' | 'signed-out' | 'ready',
  user: null as User | null,
  error: '',
  data: EMPTY as LanewayState,
  loadError: '',
})

export async function refresh(): Promise<void> {
  try {
    const s = await api.state()
    app.data = { members: s.members, settings: s.settings, places: s.places, sits: s.sits, plans: s.plans, ideas: s.ideas, accounts: s.accounts, myVotes: s.myVotes }
    app.loadError = ''
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return signedOut()
    app.loadError = err instanceof Error ? err.message : String(err)
  }
}

function signedOut(): void {
  setToken(null)
  app.user = null
  app.status = 'signed-out'
}

export async function start(): Promise<void> {
  if (!getToken()) {
    app.status = 'signed-out'
    return
  }
  try {
    app.user = (await api.me()).user
    await refresh()
    if (app.status !== 'signed-out') app.status = 'ready'
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return signedOut()
    // Offline at boot: show the app with an error rather than the sign-in page.
    app.loadError = err instanceof Error ? err.message : String(err)
    app.status = 'ready'
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  const r = await api.login({ email, password })
  setToken(r.token)
  app.user = r.user
  await refresh()
  app.status = 'ready'
}

export async function signOut(): Promise<void> {
  try {
    await api.logout()
  } catch {
    /* signing out locally is enough */
  }
  signedOut()
}

// Back to the app after a while: the other person may have changed things.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && app.status === 'ready') void refresh()
})

/* ------------------------------------------------------------------ */
/* People                                                               */
/* ------------------------------------------------------------------ */

export const me = (): Member | undefined => app.data.members.find((m) => m.me)
export const partner = (): Member | undefined => app.data.members.find((m) => !m.me)
export const nameOf = (id: string): string => app.data.members.find((m) => m.id === id)?.name ?? 'Someone'
export const bothKeen = (p: Place): boolean => app.data.members.length === 2 && app.data.members.every((m) => p.keen.includes(m.id))

export function keenText(p: Place): string {
  if (bothKeen(p)) return 'Both keen'
  if (p.keen.length === 1) return `${nameOf(p.keen[0])} keen`
  return ''
}

/** "Sam & Chloe's Melbourne list" */
export function listTitle(): string {
  // Me first: "Sam & Chloe's" on Sam's phone, "Chloe & Sam's" on Chloe's.
  const names = [...app.data.members].sort((a, b) => Number(b.me) - Number(a.me)).map((m) => m.name)
  if (names.length === 2) return `${names.join(' & ')}'s Melbourne list`
  return 'Our Melbourne list'
}

/* ------------------------------------------------------------------ */
/* Overlays and messages                                                */
/* ------------------------------------------------------------------ */

export type Overlay = null | 'add' | 'loc' | 'pick' | 'swipe' | 'date' | 'share-help' | { plan: string } | { sit: string | 'new' } | { newPlan: Day }

export const ui = $state({
  place: null as string | null, // the open place sheet
  overlay: null as Overlay,
  toast: '',
  confirm: null as null | { message: string; yes: string; no: string; onYes: () => void | Promise<void> },
})

let toastTimer = 0
export function toast(message: string): void {
  ui.toast = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (ui.toast = ''), message.length > 60 ? 5000 : 2600)
}

/** Run an action, refresh, and show its error as a toast. */
export async function act<T>(fn: () => Promise<T>, done?: string): Promise<T | undefined> {
  try {
    const out = await fn()
    await refresh()
    if (done) toast(done)
    return out
  } catch (err) {
    toast(err instanceof Error ? err.message : String(err))
    return undefined
  }
}

/* ------------------------------------------------------------------ */
/* Plans and the meal plan                                              */
/* ------------------------------------------------------------------ */

/** A meal is planned that night: ask before swapping it for eating out. */
function askAboutMeal(plan: Plan, meal: MealResult | null | undefined): void {
  if (meal?.status !== 'conflict') return
  ui.confirm = {
    message: `${meal.planned ?? 'A meal'} is planned for dinner on ${dayLabel(plan.date)}. Swap it for eating out in the meal plan?`,
    yes: 'Eat out instead',
    no: 'Keep the meal',
    onYes: async () => {
      await act(() => api.updatePlan(plan.id, { replaceMeal: true }), 'Meal plan says eating out')
    },
  }
}

export async function addPlan(body: PlanInput, done?: string): Promise<Plan | undefined> {
  const r = await act(() => api.addPlan(body), done ?? (body.date ? `Added to ${dayLabel(body.date)}` : undefined))
  if (r) askAboutMeal(r.plan, r.meal)
  return r?.plan
}

export async function updatePlan(id: string, body: PlanInput, done?: string): Promise<void> {
  const r = await act(() => api.updatePlan(id, body), done)
  if (r) askAboutMeal(r.plan, r.meal)
}

export async function acceptIdea(id: string, done: string): Promise<void> {
  const r = await act(() => api.acceptIdea(id), done)
  if (r?.plan) askAboutMeal(r.plan, r.meal)
}

export const plansFor = (placeId: string): Plan[] => app.data.plans.filter((p) => p.placeId === placeId && p.date >= today())
export const sitOn = (d: Day): Sit | undefined => app.data.sits.find((s) => d >= s.start && d <= s.end)
