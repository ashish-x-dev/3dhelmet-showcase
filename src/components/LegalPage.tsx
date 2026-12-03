import { useEffect } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { ScrollSmoother } from '../lib/gsap'
import { closeLegal, useRoute } from '../lib/route'
import { Logo } from './Logo'


const TERMS: [string, string][] = [
  ['1. About this site', 'APEX is a showcase and demo storefront. Products, prices, editions and the checkout are shown for demonstration only. No real order is placed and no payment is taken.'],
  ['2. Demo checkout', 'Card, address and contact details typed into the bag are not sent or stored anywhere. Do not enter real payment details. Connect a real payment provider before selling anything.'],
  ['3. Products and prices', 'Specifications, safety ratings (such as ECE 22.06) and prices are illustrative. Nothing on this site is a safety guarantee. Always buy and wear a certified helmet that fits you properly.'],
  ['4. Impact Lab', 'The Impact Lab is a simplified visual simulation. Its numbers come from a basic formula and are not a crash test or a certification result.'],
  ['5. Intellectual property', 'The APEX name, logo, design, text, code and visuals belong to Ashish Chaudhary. You may use the source code under the MIT License (see License). Brand name and logo are not licensed for use as your own brand.'],
  ['6. Acceptable use', 'Do not misuse the site, try to break it, or copy it while removing the copyright notice.'],
  ['7. No warranty', 'The site is provided "as is" with no warranties of any kind. We are not liable for any loss arising from use of the site or from relying on its content.'],
  ['8. Changes', 'These terms may be updated at any time. Continued use of the site means you accept the current version.'],
  ['9. Contact', 'Questions about these terms can be sent to Ashish Chaudhary, the owner of this project.'],
]

const LICENSE = `MIT License

Copyright (c) 2026 Ashish Chaudhary

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`

/** Terms & Conditions and License, shown full-screen over the site at #/terms and #/license. */
export function LegalPage() {
  const route = useRoute()
  const open = route === 'terms' || route === 'license'

  useEffect(() => {
    const s = ScrollSmoother.get()
    s?.paused(open)
    document.documentElement.style.overflow = open ? 'hidden' : ''
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && open && closeLegal()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null
  const terms = route === 'terms'

  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto overscroll-contain bg-ink text-bone" role="dialog" aria-modal="true" aria-label={terms ? 'Terms and Conditions' : 'License'} data-lenis-prevent>
      <header className="sticky top-0 z-10 border-b border-line bg-ink/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <button onClick={closeLegal} className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-bone/70 transition hover:text-bone">
            <ArrowLeft size={16} /> Back
          </button>
          <Logo />
          <button onClick={closeLegal} className="grid h-10 w-10 place-items-center rounded-full border border-line transition hover:border-apex" aria-label="Close">
            <X size={16} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:pt-16">
        <p className="eyebrow">Legal</p>
        <h1 className="display mt-3 text-[clamp(2.4rem,6vw,4.5rem)]">{terms ? 'Terms & Conditions' : 'License'}</h1>

        {terms ? (
          <>
            <p className="mono mt-4 text-[10px] uppercase text-mute">Last updated {new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>
            <div className="mt-10 space-y-8">
              {TERMS.map(([h, t]) => (
                <section key={h}>
                  <h2 className="display-wide text-lg">{h}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-bone/70 sm:text-base">{t}</p>
                </section>
              ))}
            </div>
            <p className="mt-12 text-sm text-bone/60">
              Source code license:{' '}
              <button onClick={() => (window.location.hash = '/license')} className="underline underline-offset-2 hover:text-bone">
                MIT License
              </button>
            </p>
          </>
        ) : (
          <>
            <p className="mt-4 text-sm leading-relaxed text-bone/70 sm:text-base">
              The source code of this project is released under the MIT License, © Ashish Chaudhary. Anyone who copies, forks or builds on it must keep this notice.
            </p>
            <pre className="mono mt-8 overflow-x-auto whitespace-pre-wrap rounded-2xl border border-line bg-carbon p-5 text-[11px] normal-case leading-relaxed text-bone/80 sm:text-xs">{LICENSE}</pre>
          </>
        )}
      </main>
    </div>
  )
}
