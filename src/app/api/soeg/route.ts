import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import type { SoegePost } from '@/lib/soeg'

export const dynamic = 'force-static'
export const revalidate = 300 // bagstopper; admin nulstiller via /api/revalidate

// Hele søgeindekset. Det er så lille, at browseren selv søger i det.
export async function GET() {
  const [dates, works] = await Promise.all([
    supabase.from('dates').select('id, date, title, description, persons'),
    supabase.from('works').select(`
      id, slug, title, type, published_year, notes,
      work_authors ( persons ( name ) ),
      appearances ( episode_date, extra_info )
    `),
  ])

  // Kast fejlen, så et tomt indeks aldrig bliver cachet som et gyldigt svar
  if (dates.error) throw new Error(dates.error.message)
  if (works.error) throw new Error(works.error.message)

  const poster: SoegePost[] = []

  for (const d of dates.data ?? []) {
    if (!d.date) continue
    poster.push({
      segment: 'almanak',
      id: d.id,
      date: d.date,
      title: d.title ?? '',
      people: d.persons ?? [],
      body: d.description ?? '',
    })
  }

  for (const w of (works.data ?? []) as any[]) {
    const appearances: any[] = w.appearances ?? []
    // Supabase kan returnere persons som liste eller enkelt objekt
    const people = (w.work_authors ?? [])
      .flatMap((wa: any) => wa.persons ?? [])
      .map((p: any) => p.name)
      .filter(Boolean)
    poster.push({
      segment: 'hjoernet',
      id: w.id,
      slug: w.slug,
      title: w.title,
      type: w.type,
      year: w.published_year,
      latest: appearances.map((a) => a.episode_date).sort().at(-1) ?? null,
      people,
      body: [w.notes, ...appearances.map((a) => a.extra_info)].filter(Boolean).join(' '),
    })
  }

  return NextResponse.json({ poster })
}
