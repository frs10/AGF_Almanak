'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import SoegePanel from '@/components/SoegePanel'

export default function SiteHeader() {
  const pathname = usePathname()

  const isAlmanak = pathname === '/almanak'
  const isHjoernet =
    pathname === '/hjoernet' ||
    pathname.startsWith('/hjoernet/')

  return (
    <header className="border-b border-white/10">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 min-h-[60px] md:min-h-[72px] flex flex-wrap items-center justify-between gap-x-3 md:gap-x-4">
        {/* Logo */}
        <Link href="/" className="no-underline leading-none">
          <Image
            src="/hvid-rog-logo.png"
            alt="Hvid Røg"
            width={300}
            height={74}
            className="h-7 min-[400px]:h-8 md:h-12 w-auto"
            priority
          />
        </Link>

        {/* Nav */}
        <nav aria-label="Hovedmenu" className="flex items-stretch md:gap-1 self-stretch">
          <Link
            href="/almanak"
            aria-current={isAlmanak ? 'page' : undefined}
            className={[
              'px-2 md:px-[14px] flex items-center text-sm md:text-[15px] no-underline transition-colors',
              isAlmanak
                ? 'text-white shadow-[inset_0_-2px_0_#FFFFFF]'
                : 'text-white/70 hover:text-white',
            ].join(' ')}
          >
            <span className="md:hidden">Almanak</span>
            <span className="hidden md:inline">Almanakken</span>
          </Link>
          <Link
            href="/hjoernet"
            aria-current={isHjoernet ? 'page' : undefined}
            className={[
              'px-2 md:px-[14px] flex items-center text-sm md:text-[15px] no-underline transition-colors',
              isHjoernet
                ? 'text-white shadow-[inset_0_-2px_0_#FFFFFF]'
                : 'text-white/70 hover:text-white',
            ].join(' ')}
          >
            <span className="md:hidden">Hjørnet</span>
            <span className="hidden md:inline">Det Litterære Hjørne</span>
          </Link>
          <SoegePanel />
        </nav>
      </div>
    </header>
  )
}
