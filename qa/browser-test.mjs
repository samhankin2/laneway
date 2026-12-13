#!/usr/bin/env node
/**
 * Laneway browser test: headless Edge (or Chromium) against a local HealthLog
 * API serving this app's dist/ (same origin, like Pages). Run `npm run build` first.
 *
 *   node qa/browser-test.mjs                         # HEALTHLOG_DIR defaults to ../healthlog
 *   SHOT_DIR=qa/shots node qa/browser-test.mjs       # phone screenshots of every screen
 *   EDGE_PATH=/path/to/chromium node qa/browser-test.mjs
 *
 * Seeds two linked accounts (Sam and Chloe) with sits, places, ideas and a
 * meal plan shaped like the mock-up, then drives every screen at 390 x 844.
 */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HEALTHLOG = path.resolve(process.env.HEALTHLOG_DIR || path.join(ROOT, '..', 'healthlog'))
const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'

let passCount = 0
let failCount = 0
function ok(name, condition, detail = '') {
  if (condition) {
    passCount++
    console.log(`PASS  ${name}`)
  } else {
    failCount++
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const port = 24000 + Math.floor(Math.random() * 2000)
const cdpPort = port + 1
const BASE = `http://127.0.0.1:${port}`
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laneway-qa-'))
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laneway-edge-'))
const env = {
  ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dataDir, DIST_DIR: path.join(ROOT, 'dist'),
  RATE_LIMIT: 'off', AI_MOCK: '1', OPENCODE_API_KEY: '', GARMIN: 'off', ACCESS_LOG: 'off', BACKUPS: 'off', CRONOMETER_SYNC_HOUR: '99',
  GEOCODE_URL: 'off',
}
const server = spawn(process.execPath, [path.join(HEALTHLOG, 'server', 'index.js')], { env, stdio: 'ignore' })
const edge = spawn(EDGE, [...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), '--headless=new', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profileDir}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' })

async function http(method, route, token, body) {
  const res = await fetch(`${BASE}${route}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(`${method} ${route}: ${json.error}`)
  return json
}

/* ---------- CDP ---------- */
let ws
let seq = 0
const waiting = new Map()
const errors = []
function send(method, params = {}) {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }))
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}
async function until(expr, ms = 8000) {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await evaluate(`return Boolean(${expr})`).catch(() => false)) return true
    await sleep(150)
  }
  return false
}
const type = (selector, value) => evaluate(`
  const el = document.querySelector(${JSON.stringify(selector)})
  if (!el) throw new Error('no input ' + ${JSON.stringify(selector)})
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)})
  el.dispatchEvent(new Event('input', { bubbles: true })); return true`)
const click = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click(); return true`)
/** Click the first button (or link) whose text matches. */
const clickText = (re, scope = 'document') =>
  evaluate(`const b = [...${scope}.querySelectorAll('button, a')].find((x) => ${re}.test(x.innerText)); if (!b) throw new Error('no button ' + ${JSON.stringify(String(re))}); b.click(); return true`)
const text = (selector) => evaluate(`return document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`)
const bodyHas = (re) => until(`${re}.test(document.body.innerText)`)
const overflow = () => evaluate('return document.documentElement.scrollWidth - window.innerWidth')
const go = (hash) => evaluate(`location.hash = ${JSON.stringify(hash)}; window.scrollTo(0, 0); return true`)
async function shot(name) {
  if (!process.env.SHOT_DIR) return
  fs.mkdirSync(process.env.SHOT_DIR, { recursive: true })
  await sleep(250)
  const s = await send('Page.captureScreenshot', { format: 'png' })
  fs.writeFileSync(path.join(process.env.SHOT_DIR, name), Buffer.from(s.data, 'base64'))
}

const plusDays = (offset) => {
  const t = new Date()
  t.setDate(t.getDate() + offset)
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}
const weekdayOf = (d) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7

/* ---------- seed: Sam and Chloe's Melbourne, around today ---------- */
async function seed(sam, chloe, ids) {
  const both = [ids.sam, ids.chloe]
  // Sits: the one we're on (Brunswick) started yesterday; a gap; St Kilda; Richmond.
  await http('POST', '/api/laneway/sits', sam, { name: 'Northcote', address: 'High St, Northcote', start: plusDays(-11), end: plusDays(-2), lat: -37.7699, lng: 144.9997 })
  await http('POST', '/api/laneway/sits', sam, { name: 'Brunswick', address: 'Sydney Rd, Brunswick', start: plusDays(-1), end: plusDays(5), lat: -37.7665, lng: 144.9605 })
  await http('POST', '/api/laneway/sits', chloe, { name: 'St Kilda', address: 'Acland St, St Kilda', start: plusDays(7), end: plusDays(14), lat: -37.8676, lng: 144.9801 })
  await http('POST', '/api/laneway/sits', chloe, { name: 'Richmond', address: 'Swan St, Richmond', start: plusDays(16), end: plusDays(22), lat: -37.8253, lng: 144.9982 })

  const add = (body, token = sam) => http('POST', '/api/laneway/places', token, body).then((r) => r.place)
  const wdNow = weekdayOf(plusDays(0))
  const places = {}
  places.lune = await add({ name: 'Lune Croissanterie', cat: 'food', area: 'Fitzroy', lat: -37.7987, lng: 144.9784, keen: both, note: 'Go early, the queue builds fast.' })
  places.a1 = await add({ name: 'A1 Bakery', cat: 'food', area: 'Brunswick, Sydney Rd', lat: -37.7637, lng: 144.9616, keen: both, note: 'Cheap lunch a short walk from the sit.' })
  places.ceres = await add({ name: 'CERES park and cafe', cat: 'activity', area: 'Brunswick East', lat: -37.7672, lng: 144.9842, keen: [ids.chloe], note: 'Gardens, market stalls and a cafe.' }, chloe)
  places.leo = await add({ name: "Leonardo's Pizza Palace", cat: 'food', area: 'Carlton North', lat: -37.7856, lng: 144.9711, keen: [ids.sam], deal: { title: 'Half-price pizzas', days: [1], when: 'Tuesdays, all night', source: 'Seen on their Instagram' } })
  places.tipo = await add({ name: 'Tipo 00', cat: 'food', area: 'CBD, Little Bourke St', lat: -37.8126, lng: 144.9629, keen: [ids.chloe], note: 'Book ahead for dinner.', deal: { title: 'Early table: 40% off food', days: [0, 1, 2, 3], when: 'Mon to Thu, 5:30 pm sitting', ends: 'Until 23 Dec', source: 'Booking app' } }, chloe)
  places.pell = await add({ name: "Pellegrini's Espresso Bar", cat: 'food', area: 'CBD, Bourke St', lat: -37.8113, lng: 144.9713, keen: both, note: 'Get the watermelon granita.', rating: 5 })
  places.monarch = await add({ name: 'Monarch Cakes', cat: 'food', area: 'St Kilda, Acland St', lat: -37.8676, lng: 144.9801, keen: [ids.chloe], deal: { title: 'Last-hour cakes at half price', days: [0, 1, 2, 3, 4, 5, 6], when: 'Every day after 4 pm', source: 'Local Facebook group' } }, chloe)
  places.pho = await add({ name: 'I Love Pho', cat: 'food', area: 'Richmond, Victoria St', lat: -37.8107, lng: 145.0024, keen: both, deal: { title: 'Lunch combo: pho and iced coffee', days: [0, 1, 2, 3, 4], when: 'Weekdays, 11 am to 3 pm', source: 'Sign in the window' } })
  places.rooftop = await add({ name: 'Rooftop bar on Sydney Rd', cat: 'food', drinks: true, area: 'Brunswick', lat: -37.768, lng: 144.9605, keen: [ids.sam], deal: { title: 'Happy hour: half-price spritzes', days: [wdNow], when: 'Today, 4 to 6 pm', source: '@eatdrinkmelb' } })
  places.penguins = await add({ name: 'Penguins at St Kilda Pier', cat: 'activity', area: 'St Kilda', lat: -37.8634, lng: 144.9665, keen: both, note: 'Best around sunset.' })
  places.gardens = await add({ name: 'Royal Botanic Gardens', cat: 'activity', area: 'South Yarra', lat: -37.8304, lng: 144.9796, keen: both, rating: 4, note: 'Picnic by the lake was lovely.' })
  places.hosier = await add({ name: 'Hosier Lane street art', cat: 'activity', area: 'CBD', lat: -37.8162, lng: 144.9692, keen: [ids.chloe] }, chloe)
  places.rose = await add({ name: "Rose Street Artists' Market", cat: 'activity', area: 'Fitzroy', lat: -37.7983, lng: 144.9795, keen: [ids.sam], note: 'Weekends only.' })
  places.market = await add({ name: 'Queen Vic summer night market', cat: 'event', area: 'CBD', lat: -37.8076, lng: 144.9568, keen: both, note: 'Wednesday nights over summer. Dinner sorted.', eventDate: plusDays(3), eventTime: '17:00' })
  places.ngv = await add({ name: 'NGV Triennial', cat: 'event', area: 'Southbank', lat: -37.8226, lng: 144.9689, keen: both, note: 'With our visitor from the UK.' })
  places.nye = await add({ name: "New Year's Eve fireworks", cat: 'event', area: 'City, Birrarung Marr', lat: -37.8183, lng: 144.9727, keen: both, note: 'Find a spot early.', eventDate: '2026-12-31', eventTime: '21:30' })

  // Our calendar: the night market (dinner out), the UK friend.
  await http('POST', '/api/laneway/plans', sam, { date: plusDays(3), time: '17:00', placeId: places.market.id, dinnerOut: true })
  await http('POST', '/api/laneway/plans', chloe, { date: plusDays(16), title: 'UK friend arrives, here till the 31st' })
  await http('POST', '/api/laneway/plans', chloe, { date: plusDays(16), time: '11:00', placeId: places.ngv.id })

  // The meal plan (HealthLog): dinners typed for the week.
  const meals = ['Kangaroo burgers', 'Kangaroo chilli', 'Fish poke bowls', 'Gochujang fried rice', 'Homemade pizza']
  for (let i = 0; i < meals.length; i++) {
    const d = plusDays(1 + i)
    if (d === plusDays(3)) continue // the night market night is out
    await http('PUT', `/api/planner/slots/${d}/text`, chloe, { text: meals[i] })
  }
  await http('POST', '/api/planner/wants', sam, { text: 'Almond croissants like Lune' })

  // Ideas from Instagram (Claude found them in the accounts we follow) and Gmail.
  for (const h of ['eatdrinkmelb', 'melbweekender', 'lanewayeats', 'whatsonvic']) await http('POST', '/api/laneway/accounts', sam, { handle: h })
  const idea = (body) => http('POST', '/api/laneway/ideas', sam, body).then((r) => r.idea)
  const ideas = {}
  ideas.hoppers = await idea({ source: 'instagram', handle: '@eatdrinkmelb', title: 'Sri Lankan hoppers pop-up on Sydney Rd', caption: 'Weekend-only hoppers and curries, BYO.', cat: 'food', area: 'Brunswick', lat: -37.7612, lng: 144.9609, url: 'https://www.instagram.com/p/qa-hoppers/' })
  ideas.cinema = await idea({ source: 'instagram', handle: '@melbweekender', title: 'Rooftop cinema summer season', caption: 'Films on a city rooftop, deckchairs and a bar.', cat: 'event', area: 'CBD, Swanston St', lat: -37.8117, lng: 144.9655, url: 'https://www.instagram.com/p/qa-cinema/' })
  ideas.softserve = await idea({ source: 'instagram', handle: '@lanewayeats', title: 'Soft serve worth the walk on Acland St', caption: 'A new flavour every week this summer.', cat: 'food', area: 'St Kilda', lat: -37.8679, lng: 144.9795, url: 'https://www.instagram.com/p/qa-softserve/' })
  ideas.golf = await idea({ source: 'claude', title: 'Warehouse mini golf', caption: 'Eighteen glow-in-the-dark holes and a bar.', cat: 'activity', area: 'Brunswick', lat: -37.7731, lng: 144.9617 })
  ideas.booking = await idea({ source: 'gmail', kind: 'booking', handle: 'Booking app', subject: 'Your table for 2 is confirmed', title: 'Tipo 00', placeId: places.tipo.id, date: plusDays(6), time: '19:00', caption: 'Matches Tipo 00 on our list.', externalKey: 'qa-msg-1' })
  ideas.tickets = await idea({ source: 'gmail', kind: 'tickets', handle: 'Ticket site', subject: 'Your e-tickets for Rooftop cinema', title: 'Rooftop cinema', cat: 'event', date: plusDays(5), time: '20:30', caption: '2 tickets. Not on our calendar yet.', externalKey: 'qa-msg-2' })
  ideas.offer = await idea({ source: 'gmail', kind: 'offer', handle: 'Trattoria mailing list', subject: 'This week only', title: 'Trattoria on Lygon St', cat: 'food', area: 'Carlton', lat: -37.7997, lng: 144.9669, caption: 'Free dessert with any main, until Sunday.', deal: { title: 'Free dessert with any main', days: [0, 1, 2, 3, 4, 5, 6], when: 'Every day this week', source: 'Email offer' }, externalKey: 'qa-msg-3' })
  // Chloe has already swiped keen on the mini golf.
  await http('POST', '/api/laneway/swipes', chloe, { type: 'idea', id: ideas.golf.id, keen: true })
  return { places, ideas }
}

try {
  if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) throw new Error('run npm run build first')
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${BASE}/api/health`)).ok) break } catch { /* booting */ } await sleep(150) }
  const invite = () => spawnSync(process.execPath, [path.join(HEALTHLOG, 'server', 'cli.js'), 'invite', 'create', '--note', 'qa'], { env, encoding: 'utf8' }).stdout.trim()
  const sam = await http('POST', '/api/auth/register', undefined, { email: 'sam@example.com', password: 'go-somewhere-1', inviteCode: invite(), displayName: 'Sam' })
  const chloe = await http('POST', '/api/auth/register', undefined, { email: 'chloe@example.com', password: 'go-somewhere-2', inviteCode: invite(), displayName: 'Chloe' })
  await http('PUT', '/api/partner', sam.token, { email: 'chloe@example.com' })
  await http('PUT', '/api/partner', chloe.token, { email: 'sam@example.com' })
  const state0 = await http('GET', '/api/laneway/state', sam.token)
  const ids = { sam: state0.members.find((m) => m.me).id, chloe: state0.members.find((m) => !m.me).id }
  ok('setup: Sam and Chloe share Laneway', state0.members.length === 2)
  const { places, ideas } = await seed(sam.token, chloe.token, ids)

  let target
  for (let i = 0; i < 60 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json()).find((t) => t.type === 'page') } catch { /* starting */ }
    if (!target) await sleep(200)
  }
  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r) => ws.addEventListener('open', r))
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data)
    if (msg.id && waiting.has(msg.id)) { const w = waiting.get(msg.id); waiting.delete(msg.id); msg.error ? w.reject(new Error(msg.error.message)) : w.resolve(msg.result) }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text)
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '))
  })
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  await send('Page.navigate', { url: `${BASE}/` })

  /* ---------- sign in ---------- */
  ok('login: the sign-in form shows', await until(`document.querySelector('input[type=email]')`))
  await shot('00-login.png')
  await type('input[type=email]', 'sam@example.com')
  await type('input[type=password]', 'go-somewhere-1')
  await click('form button[type="submit"]')

  /* ---------- Nearby ---------- */
  ok('nearby: the list title names us both', await until(`/Sam & Chloe's Melbourne list/.test(document.body.innerText)`, 15000), JSON.stringify(await evaluate('return document.body.innerText.slice(0, 200)')))
  ok('nearby: location follows today\'s sit', /Sitting in Brunswick/.test(await text('.where')), await text('.where'))
  const firstClosest = await evaluate(`return document.querySelector('main section .card .name')?.innerText`)
  ok('nearby: closest untried first (Rooftop bar or A1 Bakery)', /Rooftop bar|A1 Bakery/.test(firstClosest), firstClosest)
  ok('nearby: tried places are left out', !/Pellegrini/.test(await text('main section')))
  ok('nearby: coming up shows the night market', /Queen Vic summer night market/.test(await text('main')))
  ok('nearby: a deal tonight near the sit', /[1-9] deals? near the Brunswick sit tonight/.test(await text('main')), await text('.banner.deals'))
  ok('nearby: ideas teaser counts', /4 ideas from Instagram, 3 from Gmail/.test(await text('main')), await text('.banner.ideas'))
  ok('phone: no horizontal overflow on Nearby', (await overflow()) <= 0, String(await overflow()))
  await shot('01-nearby.png')
  await evaluate('window.scrollTo(0, 700); return true')
  await shot('01b-nearby-lower.png')
  await evaluate('window.scrollTo(0, 0); return true')

  /* ---------- Where are we ---------- */
  await click('.where')
  ok('location: sheet lists our sits', await bodyHas(/St Kilda sit/))
  await shot('02-where.png')
  await clickText(/St Kilda sit/, "document.querySelector('[role=radiogroup]')")
  ok('location: picked St Kilda by hand', await until(`/Sitting in St Kilda/.test(document.querySelector('.where')?.innerText)`), `${await text('.where')} | overlay open: ${await evaluate("return Boolean(document.querySelector('[role=radiogroup]'))")} | mode ${await evaluate("return localStorage.getItem('laneway:where')")}`)
  ok('location: Monarch Cakes is closest from St Kilda', await until(`/Monarch Cakes|Penguins/.test(document.querySelector('main section .card .name')?.innerText)`))
  await click('.where')
  await clickText(/Follow our sit calendar/, "document.querySelector('[role=radiogroup]')")
  ok('location: back to following the calendar', await until(`/Sitting in Brunswick/.test(document.querySelector('.where')?.innerText)`))

  /* ---------- Our list ---------- */
  await go('#/list')
  ok('list: shows places to try', await until(`document.querySelectorAll('main .card').length >= 10`))
  ok('list: distances shown', /\d\.\d km/.test(await text('main')))
  await shot('03-list.png')
  await clickText(/^Both keen$/, "document.querySelector('.seg')")
  ok('list: Both keen filter', await until(`[...document.querySelectorAll('main .card .name')].every((n) => !/Tipo 00|CERES/.test(n.innerText))`))
  await clickText(/^Tried$/, "document.querySelector('.seg')")
  ok('list: Tried shows the rated ones', await until(`/Pellegrini/.test(document.querySelector('main').innerText) && /rated 5 of 5/.test(document.querySelector('main').innerText)`))
  await clickText(/^To try$/, "document.querySelector('.seg')")
  await clickText(/^Activities$/)
  ok('list: Activities only', await until(`[...document.querySelectorAll('main .card .chip:first-child')].every((c) => c.innerText === 'Activity')`))
  await clickText(/^All$/)

  /* ---------- A place: plan it on a night with a meal planned ---------- */
  await evaluate(`[...document.querySelectorAll('main .card')].find((c) => /Tipo 00/.test(c.innerText)).click(); return true`)
  ok('place: sheet opens', await until(`document.querySelector('[role=dialog] h2')?.innerText === 'Tipo 00'`))
  ok('place: shows the deal', /Early table: 40% off food/.test(await text('[role=dialog]')))
  await shot('04-place.png')
  const burgerDay = plusDays(1)
  await evaluate(`[...document.querySelectorAll('[role=dialog] .pill')].find((b) => /^${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][weekdayOf(burgerDay)]} ${Number(burgerDay.slice(8))}/.test(b.innerText)).click(); return true`)
  ok('meal plan: asks before swapping a planned meal', await until(`/Kangaroo burgers is planned for dinner/.test(document.querySelector('[role=alertdialog]')?.innerText ?? '')`))
  await shot('05-meal-conflict.png')
  await clickText(/Eat out instead/, "document.querySelector('[role=alertdialog]')")
  await until(`!document.querySelector('[role=alertdialog]')`)
  const night = (await http('GET', `/api/planner/week?start=${burgerDay}&days=1`, chloe.token)).week.entries[0]
  ok('meal plan: Chloe sees eating out at Tipo 00', night?.kind === 'out' && night?.raw === 'Out: Tipo 00', JSON.stringify(night))
  // Who's keen, rate it
  await clickText(/^Sam\?$/, "document.querySelector('[role=dialog]')")
  ok('place: Sam keen too', await until(`/Sam is keen/.test(document.querySelector('[role=dialog]').innerText)`))
  await clickText(/Try cooking it at home/, "document.querySelector('[role=dialog]')")
  ok('wants: added to HealthLog', await until(`/want-to-make/.test(document.querySelector('.toast')?.innerText ?? '')`))
  const wants = (await http('GET', '/api/planner/wants', chloe.token)).wants
  ok('wants: Chloe sees it on the list', wants.some((w) => /Tipo 00/.test(w.text)), JSON.stringify(wants.map((w) => w.text)))
  await clickText(/^Mark as tried$/, "document.querySelector('[role=dialog]')")
  ok('place: marked tried', await until(`/Tried it/.test(document.querySelector('[role=dialog]').innerText)`))
  await evaluate(`document.querySelector('[role=dialog] .stars button:nth-child(4)').click(); return true`)
  ok('place: rated 4', await until(`document.querySelectorAll('[role=dialog] .stars button[aria-pressed=true]').length === 4`))
  await click('[role=dialog] button[aria-label=Close]')

  /* ---------- Calendar ---------- */
  await go(`#/cal/${plusDays(6)}`)
  ok('calendar: month grid', await until(`document.querySelectorAll('.day').length >= 28`))
  ok('calendar: sit bands in the legend', /Brunswick/.test(await text('.legend')) && /St Kilda/.test(await text('.legend')))
  ok('calendar: a free day between sits', /Free day, no sit booked/.test(await text('main section')), await text('main section'))
  ok('calendar: free day suggestions', await until(`/Make it count/.test(document.querySelector('main').innerText)`))
  await shot('06-calendar-free-day.png')
  await go(`#/cal/${plusDays(3)}`)
  ok('calendar: the night market on its day', await until(`/Queen Vic summer night market/.test(document.querySelector('main section').innerText)`))
  await clickText(/Add a plan/)
  ok('plan: new plan sheet', await until(`document.querySelector('[role=dialog] select')`))
  await type('[role=dialog] input[placeholder="UK friend arrives"]', 'Laundry run')
  await click('[role=dialog] button[type=submit]')
  ok('plan: added to the day', await until(`/Laundry run/.test(document.querySelector('main section').innerText)`))
  await shot('07-calendar-day.png')
  await clickText(/\+ Add a sit/)
  await type('[role=dialog] input[placeholder=Brunswick]', 'Carlton')
  await evaluate(`const [a, b] = document.querySelectorAll('[role=dialog] input[type=date]'); for (const [el, v] of [[a, '${plusDays(30)}'], [b, '${plusDays(33)}']]) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) } return true`)
  await click('[role=dialog] button[type=submit]')
  ok('sit: added (no address lookups in this test, so it says no distances)', await until(`/Sit added|couldn't find that address/.test(document.querySelector('.toast')?.innerText ?? '')`))
  ok('sit: on the calendar for both of us', (await http('GET', '/api/laneway/state', chloe.token)).sits.some((s) => s.name === 'Carlton'))

  /* ---------- Deals ---------- */
  await go('#/deals')
  ok('deals: on our list', await until(`/Half-price pizzas/.test(document.querySelector('main').innerText)`))
  await shot('08-deals.png')
  await clickText(/^Tonight$/, "document.querySelector('.seg')")
  ok('deals: tonight has the rooftop happy hour', await until(`/Happy hour: half-price spritzes/.test(document.querySelector('main').innerText)`))
  await clickText(/^New$/, "document.querySelector('.seg')")
  ok('deals: new from Gmail', await until(`/Free dessert with any main/.test(document.querySelector('main').innerText)`))
  await shot('09-deals-new.png')

  /* ---------- Ideas: Instagram and Gmail ---------- */
  await go('#/ideas')
  ok('ideas: accounts we follow', await until(`/@eatdrinkmelb/.test(document.querySelector('.accounts')?.innerText ?? '')`))
  ok('ideas: near our sit', /Near our Brunswick sit/.test(await text('main')))
  await shot('10-ideas.png')
  await evaluate(`[...document.querySelectorAll('main .box')].find((c) => /hoppers/.test(c.innerText)).querySelector('.btn.primary').click(); return true`)
  ok('ideas: Save puts it on our list', await until(`/Saved to our list/.test([...document.querySelectorAll('main .box')].find((c) => /hoppers/.test(c.innerText))?.innerText ?? '')`))
  ok('ideas: saved place exists', (await http('GET', '/api/laneway/state', chloe.token)).places.some((p) => /hoppers/.test(p.name)))
  await go('#/ideas/mail')
  ok('gmail: finds listed', await until(`/Your table for 2 is confirmed/.test(document.querySelector('main').innerText)`))
  await shot('11-gmail.png')
  await evaluate(`[...document.querySelectorAll('main .box')].find((c) => /e-tickets/.test(c.innerText)).querySelector('.btn.primary').click(); return true`)
  ok('gmail: tickets go on our calendar', await until(`/On our calendar for/.test([...document.querySelectorAll('main .box')].find((c) => /e-tickets/.test(c.innerText))?.innerText ?? '')`))
  ok('gmail: plan exists with the ticket time', (await http('GET', '/api/laneway/state', sam.token)).plans.some((p) => p.title === 'Rooftop cinema' && p.time === '20:30' && p.label === 'Tickets'))
  await evaluate(`[...document.querySelectorAll('main .box')].find((c) => /Trattoria/.test(c.innerText)).querySelectorAll('.btn')[1].click(); return true`)
  ok('gmail: ignore', await until(`/Ignored/.test([...document.querySelectorAll('main .box')].find((c) => /Trattoria/.test(c.innerText))?.innerText ?? '')`))

  /* ---------- Swipe to decide ---------- */
  await go('#/near')
  await clickText(/Swipe to decide/)
  ok('swipe: a card to decide on', await until(`document.querySelector('.deck[role=group]')`))
  await shot('12-swipe.png')
  // Swipe through until the mini golf (Chloe already said keen), keen on everything.
  for (let i = 0; i < 6; i++) {
    const name = await evaluate(`return document.querySelector('.deck[role=group] .name')?.innerText ?? ''`)
    if (!name) break
    await clickText(/^Keen$/)
    await until(`(document.querySelector('.deck[role=group] .name')?.innerText ?? '') !== ${JSON.stringify(name)}`)
    if (name === 'Warehouse mini golf') break
  }
  ok('swipe: both keen is a match', await until(`/It's a match! You're both keen on Warehouse mini golf/.test(document.body.innerText)`))
  await shot('13-swipe-match.png')
  ok('swipe: the match is on our list, both keen', (await http('GET', '/api/laneway/state', chloe.token)).places.some((p) => p.name === 'Warehouse mini golf' && p.keen.length === 2))
  await click('[role=dialog][aria-label="Swipe to decide"] button[aria-label=Close]')

  /* ---------- Date night ---------- */
  await clickText(/Date night builder/)
  ok('date night: three stops', await until(`document.querySelectorAll('.stop').length === 3`))
  ok('date night: a drink from our list', /Rooftop bar on Sydney Rd/.test(await text('[aria-label="Date night builder"]')))
  await shot('14-date-night.png')
  await evaluate(`[...document.querySelectorAll('[aria-label="Date night builder"] .pill')][2].click(); return true`)
  await clickText(/Put it on our calendar/)
  ok('date night: on the calendar', await until(`location.hash.startsWith('#/cal/') && /Date night is on our calendar/.test(document.body.innerText)`))
  const datePlans = (await http('GET', '/api/laneway/state', sam.token)).plans.filter((p) => p.label === 'Date')
  ok('date night: three plans, dinner out at 6:30', datePlans.length === 3 && datePlans.some((p) => p.time === '18:30' && p.dinnerOut), JSON.stringify(datePlans))
  if (await until(`document.querySelector('[role=alertdialog]')`, 1500)) {
    await shot('15-date-night-meal.png')
    await clickText(/Keep the meal/, "document.querySelector('[role=alertdialog]')")
  }

  /* ---------- Pick for us ---------- */
  await go('#/near')
  await clickText(/Pick for us/)
  ok('pick: suggests something', await until(`/How about/.test(document.querySelector('[aria-label="Pick for us"]')?.innerText ?? '')`))
  await shot('16-pick.png')
  await clickText(/Let's do it/)
  ok('pick: opens the place', await until(`document.querySelector('[role=dialog] h2')`))
  await click('[role=dialog] button[aria-label=Close]')

  /* ---------- Meals ---------- */
  await go('#/meals')
  ok('meals: the week from HealthLog', await until(`/Kangaroo chilli/.test(document.querySelector('main').innerText)`))
  ok('meals: dinners out show as eating out', /Eating out: Tipo 00/.test(await text('main')) && /Eating out: Queen Vic summer night market/.test(await text('main')), await text('.nights'))
  ok('meals: want-to-make list', /Almond croissants like Lune/.test(await text('main')))
  await shot('17-meals.png')
  await click('.switch')
  ok('meals: link paused', await until(`/Paused/.test(document.querySelector('.link').innerText)`))
  ok('meals: saved for both', (await http('GET', '/api/laneway/state', chloe.token)).settings.mealSync === false)
  await click('.switch')
  await until(`/show up in the meal plan/.test(document.querySelector('.link').innerText)`)

  /* ---------- Share from Instagram / Maps (share target) ---------- */
  const mapsUrl = "https://www.google.com/maps/place/Pidapipo+Gelateria,+299+Lygon+St,+Carlton/@-37.7977,144.9670,17z"
  await evaluate(`location.href = ${JSON.stringify(`${BASE}/?url=${encodeURIComponent(mapsUrl)}&title=Pidapipo`)}; return true`)
  ok('share: target turns into #/share', await until(`location.hash.startsWith('#/share') && !location.search`))
  ok('share: name read from the link', await until(`document.querySelector('main input[maxlength="120"]')?.value === 'Pidapipo Gelateria'`), await evaluate(`return document.querySelector('main input[maxlength="120"]')?.value`))
  ok('share: guessed food from the name', await evaluate("return document.querySelector('main .pill[aria-pressed=true]')?.innerText") === 'Food')
  await shot('18-share.png')
  await click('main form button[type=submit]')
  ok('share: saved', await until(`/Saved to our list/.test(document.querySelector('main h1')?.innerText ?? '')`))
  ok('share: has a distance from the link\'s coordinates', /km from the Brunswick sit/.test(await text('main')), await text('main'))
  await shot('19-share-saved.png')

  /* ---------- + Save something ---------- */
  await go('#/near')
  await click('header .add')
  ok('add: sheet', await until(`/Save something to try/.test(document.querySelector('[role=dialog]')?.innerText ?? '')`))
  await type('[role=dialog] input[maxlength="120"]', 'Rooftop cinema')
  await clickText(/^Event$/, "document.querySelector('[role=dialog]')")
  await shot('20-add.png')
  await click('[role=dialog] button[type=submit]')
  ok('add: saved and showing our list', await until(`location.hash === '#/list' && /Rooftop cinema/.test(document.querySelector('main').innerText)`))

  /* ---------- Chloe's phone ---------- */
  await evaluate(`localStorage.setItem('healthlog:token', ${JSON.stringify(chloe.token)}); location.hash = '#/near'; location.reload(); return true`)
  ok('chloe: sees the same list, her name first', await until(`/Chloe & Sam's Melbourne list/.test(document.body.innerText) && document.querySelector('main section .card')`))
  ok('chloe: no ideas left to swipe', await until(`/All swiped|things? waiting/.test(document.querySelector('main').innerText)`))

  for (const tab of ['#/near', '#/list', '#/cal', '#/deals', '#/ideas', '#/meals']) {
    await go(tab)
    await sleep(300)
    ok(`phone: no horizontal overflow on ${tab}`, (await overflow()) <= 0, String(await overflow()))
  }
  ok('no console errors or exceptions', errors.length === 0, errors.join(' | '))
} catch (err) {
  failCount++
  console.log(`FAIL  run crashed — ${err.stack || err}`)
} finally {
  try { ws?.close() } catch { /* ignore */ }
  edge.kill()
  server.kill()
  await sleep(500)
  fs.rmSync(dataDir, { recursive: true, force: true })
  try { fs.rmSync(profileDir, { recursive: true, force: true }) } catch { /* Edge may still hold it */ }
}
console.log(`\n${passCount} passed, ${failCount} failed`)
process.exit(failCount ? 1 : 0)
