"use client"

import Image from "next/image"

export function AtlasBuilderHeader({ title, summary, children, sticky = false }) {
  return (
    <header className={`relative z-30 flex items-center justify-between gap-4 border-b border-slate-200 pb-4 pt-2 after:absolute after:-bottom-px after:left-0 after:h-0.5 after:w-10 after:rounded-full after:bg-[#0043f3] ${sticky ? "xl:sticky xl:top-3 xl:backdrop-blur" : ""}`}>
      <div className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
        <Image src="/atlas/atlas-logo-horizontal-dark.png" alt="Atlas by Smart Steel" width={240} height={48} className="h-6 w-auto shrink-0 object-contain sm:h-7" priority />
        <div className="min-w-0 sm:border-l sm:border-slate-200 sm:pl-4">
          <h1 className="text-xl font-bold leading-tight tracking-tight text-[#001d2e] sm:text-2xl">{title}</h1>
          <p className="mt-1 text-xs font-medium tabular-nums text-slate-600">{summary}</p>
        </div>
      </div>
      {children}
    </header>
  )
}

export function AtlasBuilderQuoteButton({ onClick }) {
  return (
    <button type="button" onClick={onClick} className="min-h-11 shrink-0 rounded-xl bg-[#0043f3] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#073c8d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0043f3] sm:px-4">
      Get my quote
    </button>
  )
}

export function AtlasBuilderDesktopQuote({ price, onQuote }) {
  return (
    <div className="hidden shrink-0 items-center gap-4 border-l border-slate-200 pl-4 xl:flex">
      <div>
        <p className="text-xs font-medium text-slate-600">Live guide excl. VAT</p>
        <p className="text-lg font-bold tabular-nums text-[#001d2e]">{price}</p>
      </div>
      <AtlasBuilderQuoteButton onClick={onQuote} />
    </div>
  )
}

export function AtlasBuilderMobileQuote({ price, summary, onQuote, children }) {
  return (
    <div className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-50 xl:hidden">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-2.5 pl-4 shadow-[0_20px_55px_-20px_rgba(15,23,42,0.5)] backdrop-blur">
        <div className="min-w-0">
          <p aria-live="polite" className="text-sm font-semibold tabular-nums text-slate-950">{price} <span className="whitespace-nowrap text-[9px] uppercase tracking-[0.08em] text-slate-500">excl. VAT</span></p>
          {children || <p className="truncate text-[11px] text-slate-500">{summary}</p>}
        </div>
        <AtlasBuilderQuoteButton onClick={onQuote} />
      </div>
    </div>
  )
}

export function AtlasBuilderContactOption({ isWhatsApp, onSwitch, disabled }) {
  return (
    <button type="button" disabled={disabled} onClick={onSwitch} className="inline-flex min-h-8 items-center text-sm font-semibold text-[#0043f3] underline-offset-4 hover:underline disabled:opacity-50">
      {isWhatsApp ? "Request a quote by email" : "Continue via WhatsApp"}
    </button>
  )
}
