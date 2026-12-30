// Databasen kræver en fuld dato. Kender vi kun dag og måned, gemmes posten
// med årstallet 1000, som vises som "Ukendt" på siden.
export const UKENDT_AAR = '1000'

export function harAarstal(date: string) {
  return !date.startsWith(UKENDT_AAR + '-')
}

export function aarstal(date: string) {
  return harAarstal(date) ? date.slice(0, 4) : 'Ukendt'
}
