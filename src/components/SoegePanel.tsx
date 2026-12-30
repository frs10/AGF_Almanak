'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Search, User, X } from 'lucide-react'
import WorkTypeIcon from '@/components/hjoernet/WorkTypeIcon'
import { aarstal } from '@/lib/aarstal'
import {
  fremhaev,
  harAlleOrd,
  langDato,
  personForslag,
  soeg,
  uddrag,
  TYPE_NAVNE,
  type Segment,
  type SoegePost,
  type Stykke,
} from '@/lib/soeg'

type Filter = 'alle' | Segment

const SEGMENT_NAVNE: Record<Segment, string> = {
  almanak: 'Almanakken',
  hjoernet: 'Hjørnet',
}
const MAX_PR_SEGMENT = 6

// Indekset hentes én gang og deles på tværs af sider
let indeks: Promise<SoegePost[]> | null = null
function hentIndeks() {
  if (!indeks) {
    indeks = fetch('/api/soeg')
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.json()
      })
      .then((d) => d.poster as SoegePost[])
    indeks.catch(() => {
      indeks = null // prøv igen næste gang
    })
  }
  return indeks
}

function Tekst({ stykker }: { stykker: Stykke[] }) {
  return (
    <>
      {stykker.map((s, i) =>
        s.hit ? (
          <mark key={i} className="bg-transparent text-agf-gold-light">
            {s.tekst}
          </mark>
        ) : (
          <span key={i}>{s.tekst}</span>
        ),
      )}
    </>
  )
}

export default function SoegePanel() {
  const pathname = usePathname()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listeRef = useRef<HTMLDivElement>(null)

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('alle')
  const [poster, setPoster] = useState<SoegePost[] | null>(null)
  const [fejl, setFejl] = useState(false)

  function indlaes() {
    setFejl(false)
    hentIndeks().then(setPoster, () => setFejl(true))
  }

  function aabn() {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    document.documentElement.style.overflow = 'hidden'
    inputRef.current?.focus()
    inputRef.current?.select()
    indlaes()
  }

  function luk() {
    dialogRef.current?.close()
  }

  // "/" åbner søgningen, medmindre man er ved at skrive i et felt
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el?.closest('input, textarea, select, [contenteditable="true"]')) return
      e.preventDefault()
      aabn()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.documentElement.style.overflow = ''
    }
  }, [])

  const treffere = useMemo(() => soeg(poster ?? [], query), [poster, query])
  const personer = useMemo(() => personForslag(poster ?? [], query), [poster, query])

  const grupper: Record<Segment, SoegePost[]> = {
    almanak: treffere.filter((t) => t.post.segment === 'almanak').map((t) => t.post),
    hjoernet: treffere.filter((t) => t.post.segment === 'hjoernet').map((t) => t.post),
  }
  // Segmentet med det bedste træf står øverst
  const raekkefoelge: Segment[] =
    treffere[0]?.post.segment === 'hjoernet' ? ['hjoernet', 'almanak'] : ['almanak', 'hjoernet']
  const synlige = raekkefoelge.filter((s) => filter === 'alle' || filter === s)
  const antalSynlige = synlige.reduce((sum, s) => sum + grupper[s].length, 0)
  const harQuery = query.trim() !== ''

  const filtre: { key: Filter; navn: string; antal: number }[] = [
    { key: 'alle', navn: 'Alle', antal: treffere.length },
    { key: 'almanak', navn: SEGMENT_NAVNE.almanak, antal: grupper.almanak.length },
    { key: 'hjoernet', navn: SEGMENT_NAVNE.hjoernet, antal: grupper.hjoernet.length },
  ]

  function skrivQuery(q: string) {
    setQuery(q)
    listeRef.current?.scrollTo({ top: 0 })
  }

  // Pil op/ned flytter mellem felt og resultater. Enter følger linket.
  function onKeyDown(e: React.KeyboardEvent) {
    const links = Array.from(
      listeRef.current?.querySelectorAll<HTMLElement>('[data-resultat]') ?? [],
    )
    const nu = links.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      links[Math.min(nu + 1, links.length - 1)]?.focus()
    } else if (e.key === 'ArrowUp' && nu !== -1) {
      e.preventDefault()
      if (nu === 0) inputRef.current?.focus()
      else links[nu - 1].focus()
    }
  }

  function vaelg(post: SoegePost) {
    luk()
    // Står man allerede på datoen, sker der ingen navigation: rul derhen selv
    if (
      post.segment === 'almanak' &&
      pathname === '/almanak' &&
      new URLSearchParams(window.location.search).get('dato') === post.date
    ) {
      document
        .querySelector(`[data-dato="${post.date}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={aabn}
        onPointerEnter={() => void hentIndeks().catch(() => {})}
        aria-label="Søg"
        aria-haspopup="dialog"
        title="Søg ( / )"
        className="w-10 md:w-11 -mr-2.5 md:-mr-3 flex items-center justify-center text-white/70 hover:text-white transition-colors"
      >
        <Search size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Søg på hele siden"
        onClose={() => {
          document.documentElement.style.overflow = ''
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) luk()
        }}
        onKeyDown={onKeyDown}
        className="m-0 md:mx-auto md:mt-[10vh] p-0 w-full max-w-none md:max-w-[680px] h-[100dvh] md:h-fit max-h-none md:max-h-[76vh] bg-agf-blue text-white md:rounded-2xl border-0 md:border md:border-solid md:border-white/20 overflow-hidden backdrop:bg-black/60 md:shadow-2xl"
      >
        <div className="flex flex-col h-full md:h-auto md:max-h-[76vh]">
          {/* Søgefelt */}
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              listeRef.current?.querySelector<HTMLElement>('a[data-resultat]')?.click()
            }}
            className="shrink-0 flex items-center gap-3 pl-5 pr-2 h-16 border-b border-white/10"
          >
            <Search size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-white/60" />
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Søg i Almanakken og Det Litterære Hjørne"
              placeholder="Søg efter navn, titel eller årstal"
              value={query}
              onChange={(e) => skrivQuery(e.target.value)}
              className="flex-1 min-w-0 h-full border-0 bg-transparent text-white text-base md:text-lg outline-none focus-visible:outline-none placeholder:text-white/50"
            />
            <button
              type="button"
              onClick={luk}
              aria-label="Luk søgning"
              className="shrink-0 w-11 h-11 flex items-center justify-center rounded-lg text-white/70 hover:text-white transition-colors"
            >
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </form>

          {/* Segmentfilter */}
          {harQuery && poster && (
            <div
              role="group"
              aria-label="Vis resultater fra"
              className="shrink-0 flex gap-2 px-5 py-3 border-b border-white/10"
            >
              {filtre.map(({ key, navn, antal }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => {
                    setFilter(key)
                    listeRef.current?.scrollTo({ top: 0 })
                  }}
                  className={[
                    'h-9 px-3.5 rounded-full border text-sm whitespace-nowrap transition-colors',
                    filter === key
                      ? 'bg-white text-agf-blue border-white font-medium'
                      : 'bg-transparent text-white/80 border-white/30 hover:border-white/60',
                  ].join(' ')}
                >
                  {navn} <span className="tabular-nums opacity-70">{antal}</span>
                </button>
              ))}
            </div>
          )}

          <p className="sr-only" role="status">
            {harQuery && poster ? `${antalSynlige} resultater` : ''}
          </p>

          {/* Resultater */}
          <div ref={listeRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-3">
            {fejl ? (
              <p className="px-5 py-6 text-sm text-white/70">
                Søgningen kunne ikke hentes.{' '}
                <button type="button" onClick={indlaes} className="underline text-white">
                  Prøv igen
                </button>
              </p>
            ) : !poster ? (
              <p className="px-5 py-6 text-sm text-white/60">Henter …</p>
            ) : !harQuery ? (
              <p className="px-5 py-6 text-sm text-white/60">
                Søg i {poster.filter((p) => p.segment === 'almanak').length} datoer og{' '}
                {poster.filter((p) => p.segment === 'hjoernet').length} værker.
              </p>
            ) : (
              <>
                {personer.length > 0 && (
                  <div className="px-5 pt-4 pb-1 flex flex-wrap gap-2">
                    {personer.map((p) => (
                      <button
                        key={p.navn}
                        type="button"
                        onClick={() => {
                          skrivQuery(p.navn)
                          setFilter('alle')
                          inputRef.current?.focus()
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-white/20 text-sm text-white/85 hover:border-white/50 hover:text-white transition-colors"
                      >
                        <User size={14} strokeWidth={1.75} aria-hidden="true" className="text-white/60" />
                        {p.navn}
                        <span className="text-white/60 tabular-nums">{p.almanak + p.hjoernet}</span>
                      </button>
                    ))}
                  </div>
                )}

                {antalSynlige === 0 && (
                  <p className="px-5 py-6 text-sm text-white/70">
                    Ingen træf på “{query.trim()}”
                    {filter !== 'alle' && ` i ${SEGMENT_NAVNE[filter]}`}.{' '}
                    {filter !== 'alle' && treffere.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setFilter('alle')}
                        className="underline text-white"
                      >
                        Vis alle {treffere.length}
                      </button>
                    )}
                  </p>
                )}

                {synlige.map((segment) => {
                  const alle = grupper[segment]
                  if (alle.length === 0) return null
                  const vist = filter === 'alle' ? alle.slice(0, MAX_PR_SEGMENT) : alle
                  return (
                    <section key={segment} aria-label={SEGMENT_NAVNE[segment]} className="pt-4">
                      <h2 className="px-5 pb-1 m-0 text-[13px] font-medium text-white/60">
                        {SEGMENT_NAVNE[segment]}
                      </h2>
                      <ul className="m-0 p-0 list-none">
                        {vist.map((post) => (
                          <li key={post.id}>
                            <Resultat post={post} query={query} onVaelg={() => vaelg(post)} />
                          </li>
                        ))}
                      </ul>
                      {vist.length < alle.length && (
                        <button
                          type="button"
                          data-resultat
                          onClick={() => {
                            setFilter(segment)
                            listeRef.current?.scrollTo({ top: 0 })
                            inputRef.current?.focus()
                          }}
                          className="w-full text-left px-5 min-h-[44px] text-sm text-white/70 hover:text-white hover:bg-white/5 focus-visible:-outline-offset-2 transition-colors"
                        >
                          Vis alle {alle.length} i {SEGMENT_NAVNE[segment]}
                        </button>
                      )}
                    </section>
                  )
                })}
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  )
}

function Resultat({
  post,
  query,
  onVaelg,
}: {
  post: SoegePost
  query: string
  onVaelg: () => void
}) {
  const almanak = post.segment === 'almanak'
  // Uddraget vises kun, når titel og navne ikke selv forklarer træffet
  const tekst = harAlleOrd(`${post.title} ${post.people.join(' ')}`, query)
    ? null
    : uddrag(post.body, query)
  const people = post.people.join(', ')

  return (
    <Link
      data-resultat
      href={almanak ? `/almanak?dato=${post.date}` : `/hjoernet/vaerk/${post.slug}`}
      prefetch={false}
      onClick={onVaelg}
      className="flex gap-3.5 px-5 py-3 no-underline text-white hover:bg-white/5 focus-visible:bg-white/10 focus-visible:-outline-offset-2 transition-colors"
    >
      <span className="shrink-0 w-11 pt-0.5 text-[13px] text-white/60 tabular-nums">
        {almanak ? (
          <Tekst stykker={fremhaev(aarstal(post.date), query)} />
        ) : (
          <WorkTypeIcon type={post.type} size={18} />
        )}
      </span>
      <span className="min-w-0 flex-1 flex flex-col gap-0.5">
        <span className="text-[15px] font-medium leading-snug">
          <Tekst stykker={fremhaev(post.title, query)} />
        </span>
        <span className="text-[13px] leading-snug text-white/60">
          {almanak ? langDato(post.date).replace(/ \d{4}$/, '') : TYPE_NAVNE[post.type]}
          {people && (
            <>
              {' · '}
              <Tekst stykker={fremhaev(people, query)} />
            </>
          )}
          {!almanak && post.year && ` · ${post.year}`}
        </span>
        {tekst && (
          <span className="text-[13px] leading-snug text-white/60">
            <Tekst stykker={tekst} />
          </span>
        )}
      </span>
    </Link>
  )
}
