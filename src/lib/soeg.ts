import type { WorkType } from '@/lib/supabase'
import { harAarstal } from '@/lib/aarstal'

// ── Søgeindeks (leveres af /api/soeg) ─────────────────────────────────────────

export type AlmanakPost = {
  segment: 'almanak'
  id: string
  date: string // YYYY-MM-DD
  title: string
  people: string[]
  body: string
}

export type HjoernePost = {
  segment: 'hjoernet'
  id: string
  slug: string
  title: string
  type: WorkType
  year: number | null
  latest: string | null // seneste afsnitsdato
  people: string[]
  body: string
}

export type SoegePost = AlmanakPost | HjoernePost

export type Segment = SoegePost['segment']

export type Treffer = { post: SoegePost; score: number }

export const TYPE_NAVNE: Record<WorkType, string> = {
  bog: 'Bog',
  digt: 'Digt',
  sang: 'Sang',
  essay: 'Essay/artikel',
  brev: 'Besked/brev',
  andet: 'Andet',
}

export function langDato(date: string) {
  return new Date(date + 'T00:00:00').toLocaleDateString('da-DK', {
    day: 'numeric',
    month: 'long',
    year: harAarstal(date) ? 'numeric' : undefined,
  })
}

// ── Normalisering ─────────────────────────────────────────────────────────────
// "Århus" og "Aarhus" skal finde det samme, og "é" skal findes med "e".

function foldTegn(tegn: string): string {
  const t = tegn.toLowerCase()
  if (t === 'å') return 'aa'
  if (t === 'æ') return 'ae'
  if (t === 'ø') return 'oe'
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function fold(tekst: string): string {
  return Array.from(tekst.normalize('NFC'), foldTegn).join('')
}

const ORDTEGN = /[\p{L}\p{N}]/u

export function soegeord(query: string): string[] {
  return Array.from(new Set(fold(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean)))
}

// Korte ord (1-2 tegn) skal ramme starten af et ord, ellers matcher alt.
function find(foldet: string, ord: string, fra = 0): { pos: number; start: boolean } | null {
  let indeni = -1
  let pos = foldet.indexOf(ord, fra)
  while (pos !== -1) {
    if (pos === 0 || !ORDTEGN.test(foldet[pos - 1])) return { pos, start: true }
    if (indeni === -1) indeni = pos
    pos = foldet.indexOf(ord, pos + 1)
  }
  return indeni !== -1 && ord.length > 2 ? { pos: indeni, start: false } : null
}

// ── Søgning ───────────────────────────────────────────────────────────────────

type Foldet = { title: string; people: string; body: string; meta: string }
const cache = new WeakMap<SoegePost, Foldet>()

function foldet(post: SoegePost): Foldet {
  let f = cache.get(post)
  if (!f) {
    const meta =
      post.segment === 'almanak'
        ? langDato(post.date)
        : `${TYPE_NAVNE[post.type]} ${post.year ?? ''}`
    f = {
      title: fold(post.title),
      people: fold(post.people.join(' | ')),
      body: fold(post.body),
      meta: fold(meta),
    }
    cache.set(post, f)
  }
  return f
}

function point(tekst: string, ord: string, vedStart: number, indeni: number) {
  const hit = find(tekst, ord)
  if (!hit) return 0
  return hit.start ? vedStart : indeni
}

/** Alle ord skal findes et sted i posten. Titel og navne vejer tungest. */
export function soeg(poster: SoegePost[], query: string): Treffer[] {
  const ord = soegeord(query)
  if (ord.length === 0) return []

  const treffere: Treffer[] = []
  for (const post of poster) {
    const f = foldet(post)
    let score = 0
    let alle = true
    for (const o of ord) {
      const p = Math.max(
        point(f.title, o, 10, 6),
        point(f.people, o, 9, 5),
        point(f.meta, o, 8, 0),
        point(f.body, o, 3, 1),
      )
      if (p === 0) {
        alle = false
        break
      }
      score += p
    }
    if (alle) treffere.push({ post, score })
  }

  return treffere.sort(
    (a, b) => b.score - a.score || a.post.title.localeCompare(b.post.title, 'da'),
  )
}

export function harAlleOrd(tekst: string, query: string): boolean {
  const f = fold(tekst)
  return soegeord(query).every((o) => find(f, o) !== null)
}

export type PersonForslag = { navn: string; almanak: number; hjoernet: number }

/** Navne der passer til det, man er ved at skrive. */
export function personForslag(poster: SoegePost[], query: string, max = 4): PersonForslag[] {
  const ord = soegeord(query)
  if (ord.join('').length < 2) return []

  const personer = new Map<string, PersonForslag>()
  for (const post of poster) {
    for (const raa of new Set(post.people)) {
      const navn = raa.trim()
      const key = fold(navn)
      if (!ord.every((o) => find(key, o)?.start)) continue
      const p = personer.get(key) ?? { navn, almanak: 0, hjoernet: 0 }
      p[post.segment] += 1
      personer.set(key, p)
    }
  }
  const alle = Array.from(personer.values())
  // Navnet er allerede skrevet helt ud: så er der intet at foreslå
  if (alle.length === 1 && fold(alle[0].navn) === fold(query.trim())) return []

  return alle
    .sort(
      (a, b) =>
        b.almanak + b.hjoernet - (a.almanak + a.hjoernet) || a.navn.localeCompare(b.navn, 'da'),
    )
    .slice(0, max)
}

// ── Fremhævning ───────────────────────────────────────────────────────────────

export type Stykke = { tekst: string; hit: boolean }

function hitTegn(tekst: string, ord: string[]) {
  const tegn = Array.from(tekst.normalize('NFC'))
  // Kobl hver position i den foldede tekst tilbage til det oprindelige tegn
  const kilde: number[] = []
  let f = ''
  tegn.forEach((t, i) => {
    const x = foldTegn(t)
    for (let k = 0; k < x.length; k++) kilde.push(i)
    f += x
  })
  const hits = new Array<boolean>(tegn.length).fill(false)
  for (const o of ord) {
    let fra = 0
    while (fra < f.length) {
      const pos = f.indexOf(o, fra)
      if (pos === -1) break
      const start = pos === 0 || !ORDTEGN.test(f[pos - 1])
      if (start || o.length > 2) {
        for (let k = pos; k < pos + o.length; k++) hits[kilde[k]] = true
      }
      fra = pos + o.length
    }
  }
  return { tegn, hits }
}

function saml(tegn: string[], hits: boolean[]): Stykke[] {
  const stykker: Stykke[] = []
  tegn.forEach((t, i) => {
    const sidste = stykker[stykker.length - 1]
    if (sidste && sidste.hit === hits[i]) sidste.tekst += t
    else stykker.push({ tekst: t, hit: hits[i] })
  })
  return stykker
}

export function fremhaev(tekst: string, query: string): Stykke[] {
  const { tegn, hits } = hitTegn(tekst, soegeord(query))
  return saml(tegn, hits)
}

/** Kort uddrag omkring første træf i brødteksten, eller null uden træf. */
export function uddrag(tekst: string, query: string, laengde = 130): Stykke[] | null {
  const { tegn, hits } = hitTegn(tekst.replace(/\s+/g, ' ').trim(), soegeord(query))
  const foerste = hits.indexOf(true)
  if (foerste === -1) return null

  let fra = Math.max(0, foerste - 40)
  while (fra > 0 && fra < foerste && tegn[fra - 1] !== ' ') fra++
  let til = Math.min(tegn.length, fra + laengde)
  while (til < tegn.length && til > foerste + 20 && tegn[til] !== ' ') til--

  const stykker = saml(tegn.slice(fra, til), hits.slice(fra, til))
  if (fra > 0) stykker.unshift({ tekst: '… ', hit: false })
  if (til < tegn.length) stykker.push({ tekst: ' …', hit: false })
  return stykker
}
