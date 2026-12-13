import { getToken } from './auth'
import type { Day, Draft, Idea, LanewayState, MealResult, Night, Place, Plan, Sit, User, Want } from './types'

declare global {
  interface Window {
    APP_API_BASE?: string
  }
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** The HealthLog API origin(s). A comma-separated list is a failover list (HealthLog SPEC §8): the first is used. */
function baseUrl(): string {
  const configured = window.APP_API_BASE?.split(',')[0]?.trim()
  return (configured || window.location.origin).replace(/\/+$/, '')
}

/** The only fetch in the app. Talks to the HealthLog API. */
async function request<T>(path: string, init: { method?: string; body?: unknown } = {}, timeoutMs = 20_000): Promise<T> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort('timeout'), timeoutMs)
  const headers = new Headers(init.body === undefined ? undefined : { 'Content-Type': 'application/json' })
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  try {
    const response = await fetch(`${baseUrl()}/api${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
    })
    const payload = response.status === 204 ? null : await response.json().catch(() => null)
    if (!response.ok) {
      const message = payload && typeof payload.error === 'string' ? payload.error : `Request failed (${response.status})`
      throw new ApiError(message, response.status)
    }
    return payload as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (controller.signal.aborted) throw new ApiError('That took too long. Please try again.', 0)
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0)
  } finally {
    window.clearTimeout(timeout)
  }
}

interface Ok {
  ok: true
}

const e = encodeURIComponent

export type PlaceInput = Partial<Omit<Place, 'id' | 'tried' | 'triedAt' | 'createdBy' | 'createdAt' | 'geo'>> & { tried?: boolean }
export type PlanInput = { date?: Day; time?: string | null; title?: string; placeId?: string | null; label?: string | null; dinnerOut?: boolean; note?: string | null; replaceMeal?: boolean }

export const api = {
  login: (credentials: { email: string; password: string }): Promise<Ok & { token: string; user: User }> =>
    request('/auth/login', { method: 'POST', body: credentials }),
  logout: (): Promise<Ok> => request('/auth/logout', { method: 'POST' }),
  me: (): Promise<Ok & { user: User }> => request('/auth/me'),

  state: (): Promise<Ok & LanewayState> => request('/laneway/state'),
  setSettings: (body: { mealSync: boolean }): Promise<Ok & { settings: { mealSync: boolean }; marked: number }> =>
    request('/laneway/settings', { method: 'PUT', body }),

  addPlace: (body: PlaceInput): Promise<Ok & { place: Place }> => request('/laneway/places', { method: 'POST', body }),
  updatePlace: (id: string, body: PlaceInput): Promise<Ok & { place: Place }> => request(`/laneway/places/${e(id)}`, { method: 'PUT', body }),
  removePlace: (id: string): Promise<Ok> => request(`/laneway/places/${e(id)}`, { method: 'DELETE' }),

  addSit: (body: Partial<Sit>): Promise<Ok & { sit: Sit }> => request('/laneway/sits', { method: 'POST', body }),
  updateSit: (id: string, body: Partial<Sit>): Promise<Ok & { sit: Sit }> => request(`/laneway/sits/${e(id)}`, { method: 'PUT', body }),
  removeSit: (id: string): Promise<Ok> => request(`/laneway/sits/${e(id)}`, { method: 'DELETE' }),

  addPlan: (body: PlanInput): Promise<Ok & { plan: Plan; meal: MealResult }> => request('/laneway/plans', { method: 'POST', body }),
  updatePlan: (id: string, body: PlanInput): Promise<Ok & { plan: Plan; meal: MealResult }> => request(`/laneway/plans/${e(id)}`, { method: 'PUT', body }),
  removePlan: (id: string): Promise<Ok> => request(`/laneway/plans/${e(id)}`, { method: 'DELETE' }),

  acceptIdea: (id: string, body: { keen?: string[]; replaceMeal?: boolean } = {}): Promise<Ok & { idea: Idea; place: Place | null; plan: Plan | null; meal: MealResult | null }> =>
    request(`/laneway/ideas/${e(id)}/accept`, { method: 'POST', body }),
  ignoreIdea: (id: string): Promise<Ok & { idea: Idea }> => request(`/laneway/ideas/${e(id)}/ignore`, { method: 'POST' }),
  swipe: (body: { type: 'idea' | 'place'; id: string; keen: boolean }): Promise<Ok & { match: boolean; place: Place | null }> =>
    request('/laneway/swipes', { method: 'POST', body }),

  addAccount: (handle: string): Promise<Ok & { accounts: string[] }> => request('/laneway/accounts', { method: 'POST', body: { handle } }),
  removeAccount: (handle: string): Promise<Ok & { accounts: string[] }> => request(`/laneway/accounts/${e(handle.replace(/^@/, ''))}`, { method: 'DELETE' }),

  unfurl: (body: { url?: string; text?: string }): Promise<Ok & { draft: Draft }> => request('/laneway/unfurl', { method: 'POST', body }, 15_000),

  /* HealthLog's meal plan (the mealplan app's API) */
  nights: (start: Day, days = 7): Promise<Ok & { week: { entries: Night[] } }> => request(`/planner/week?start=${start}&days=${days}`),
  wants: (): Promise<Ok & { wants: Want[] }> => request('/planner/wants'),
  addWant: (text: string): Promise<Ok & { want: Want }> => request('/planner/wants', { method: 'POST', body: { text, level: 2 } }),
}
