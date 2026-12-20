import { supabase } from '@/lib/supabase'

// Fortæl serveren at offentlige sider skal bygges forfra.
// Fejler stille: gemningen i databasen er allerede lykkedes, og
// siderne opdateres alligevel senest når revalidate-tiden udløber.
export async function revalidateSite() {
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return
    await fetch('/api/revalidate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    // ignorer
  }
}
