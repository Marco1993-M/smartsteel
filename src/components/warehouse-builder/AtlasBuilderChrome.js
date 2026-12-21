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
        <p data-solar-price className="text-lg font-bold tabular-nums text-[#001d2e]">{price}</p>
      </div>
      <AtlasBuilderQuoteButton onClick={onQuote} />
    </div>
  )
}

export function AtlasBuilderMobileQuote({ price, summary, onQuote, children, trackWarehousePrice = false }) {
  return (
    <div className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-50 xl:hidden">
      <div className="relative isolate mx-auto flex max-w-xl items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#a6bfff] bg-[#edf3ff] p-2.5 pl-4 shadow-[0_12px_32px_-8px_rgba(0,43,158,0.36)]">
        <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 -z-10 h-40 w-40 rotate-45 rounded-3xl border border-[#0043f3]/10 before:absolute before:inset-3 before:rounded-2xl before:border before:border-[#0043f3]/10 after:absolute after:inset-6 after:rounded-xl after:border after:border-[#0043f3]/10" />
        <div className="min-w-0">
          <p data-solar-price data-warehouse-guide-price={trackWarehousePrice ? "" : undefined} aria-live="polite" className="text-lg font-bold leading-tight tracking-tight tabular-nums text-[#001d2e]"><span className="whitespace-nowrap">{price}</span> <span className="inline-block whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-600">excl. VAT</span></p>
          {children || <p className="mt-0.5 truncate text-[11px] text-slate-600">{summary}</p>}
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
