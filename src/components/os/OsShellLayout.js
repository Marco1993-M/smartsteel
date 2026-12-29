"use client"

import PequenoLoader from "./PequenoLoader"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useVisiblePolling } from "../../lib/useVisiblePolling"
import { useCallback, useEffect, useState } from "react"
import {
  BarChart3,
  Boxes,
  ContactRound,
  Factory,
  FileText,
  FolderKanban,
  Handshake,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UsersRound,
} from "lucide-react"
import { useSupabaseAuth } from "../../lib/supabaseAuth"
import { getOsAuthHeaders } from "../../lib/osClientAuth"
import { OS_SECTIONS, OS_STATUS_META, getOsSection } from "../../lib/osNavigation"

const SECTION_ICONS = {
  dashboard: LayoutDashboard,
  crm: UsersRound,
  memos: FileText,
  projects: FolderKanban,
  atlas: Boxes,
  partners: Handshake,
  rolodex: ContactRound,
  manufacturing: Factory,
  analytics: BarChart3,
  settings: Settings,
}

function PequenoMark({ header = false }) {
  return (
    <svg aria-hidden="true" viewBox={header ? "36 0 108 180" : "0 0 180 180"}
      className={header ? "h-5 w-3 text-[#ff5b36] sm:h-[25px] sm:w-[15px]" : "size-5"}>
      <path fill="currentColor" fillRule="evenodd" d="M36 14 140 1 143 20 39 34Z M38 55H142V180H38Z M56 73V162H124V73Z" />
    </svg>
  )
}

function OsNavigation({ sidebarCollapsed, toggleSidebar, mobileNavOpen, setMobileNavOpen, activeSection, pathname, newPartnerOpportunityCount }) {
  const Toggle = sidebarCollapsed ? PanelLeftOpen : PanelLeftClose
  return (
    <aside className={`os-shell-sidebar ss-nav ${sidebarCollapsed ? "ss-compact" : ""}`}>
      <style>{`
        .ss-nav { background:#101924; color:white; padding:0 14px; min-width:0; font:500 14px/1.3 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif }
        .ss-nav a,.ss-nav button { display:flex; align-items:center; gap:13px; text-decoration:none; color:inherit; border-radius:13px; min-height:44px; cursor:pointer }
        .ss-nav button { justify-content:center; color:#b5c3d0; width:40px; min-height:40px }
        .ss-nav a:focus-visible,.ss-nav button:focus-visible { outline:2px solid #fff; outline-offset:2px }
        .ss-nav header { display:flex; justify-content:space-between; align-items:center; min-height:74px }
        .ss-nav .ss-brand { font-size:18px; font-weight:700; letter-spacing:-.7px; white-space:nowrap; gap:11px }
        .ss-brand small { display:block; font-size:12px; font-weight:500; letter-spacing:0; color:#b5c3d0; margin-top:2px }
        .ss-brand em { font-style:normal; color:#acbbca; font-weight:400 }
        .ss-nav .ss-toggle { display:none }
        .ss-nav .ss-menu { width:auto; padding:0 14px; border:1px solid #ffffff26; color:white; font-size:13px }
        .ss-nav nav { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px; padding-bottom:16px }
        .ss-nav nav[data-open=false] { display:none }
        .ss-nav nav a { position:relative; color:#beccdb; padding:0 12px; font-size:13px; gap:9px }
        .ss-nav nav svg { flex:none }
        .ss-nav nav a:hover,.ss-nav button:hover { background:#ffffff0e; color:white }
        .ss-nav nav a[aria-current] { color:white; background:#ffffff14; font-weight:650 }
        .ss-nav nav a[aria-current]::before { content:''; position:absolute; left:0; top:50%; transform:translateY(-50%); height:20px; width:3px; background:#ff3751; border-radius:3px }
        .ss-nav nav a[data-pequeno][aria-current]::before { background:#ff5b36 }
        .ss-nav sup { margin-left:auto; font:bold 10px/17px Arial; top:auto; background:#ffca59; color:#101924; padding:0 5px; border-radius:10px }
        @media (min-width:64rem) {
          .ss-nav { position:fixed; inset:0 auto 0 0; z-index:40; width:260px; overflow-y:auto; scrollbar-width:none; display:flex; flex-direction:column }
          .ss-nav header { min-height:88px; padding-left:12px }
          .ss-nav .ss-toggle { display:flex }
          .ss-nav .ss-menu,.ss-brand small { display:none }
          .ss-nav nav,.ss-nav nav[data-open=false] { display:flex; flex:1; flex-direction:column; padding:0 0 16px }
          .ss-nav nav a { padding:0 14px; gap:14px; font-size:14px }
          .ss-nav nav a:last-child { margin-top:auto }
          .ss-nav nav a[data-break] { margin-top:19px }
          .ss-nav nav a[data-break]::after { content:''; position:absolute; height:1px; top:-12px; left:12px; right:12px; background:#ffffff1f }
          .ss-compact { width:84px; padding:0 18px }
          .ss-compact header { flex-direction:column; padding:14px 0 10px; min-height:116px }
          .ss-compact nav a { justify-content:center; padding:0 }
          .ss-compact span { display:none }
          .ss-compact sup { position:absolute; right:-4px; top:0 }
        }
        @media (max-width:380px) { .ss-nav nav a { font-size:12px; gap:6px; padding:0 6px } }
        @media (prefers-reduced-motion:no-preference) {
          .ss-nav { transition:width .3s ease }
          .ss-nav nav a,.ss-nav button { transition:background .18s,color .18s }
          .ss-nav svg { transition:transform .2s }
          .ss-nav a:hover svg { transform:translateY(-1px) }
          .ss-nav a[aria-current]::before { animation:ss-select .24s ease-out }
          @keyframes ss-select { from { transform:translateY(-50%) scaleY(.15) } }
        }
        @media print { .ss-nav { display:none } }
      `}</style>
      <header>
        <Link href="/os" className="ss-brand" aria-label="Smart Steel OS home" onClick={() => setMobileNavOpen(false)}>
          <svg width="25" height="32" viewBox="0 0 62 80" aria-hidden="true">
            <path fill="white" d="M0 0H34L0 38Z M62 80H28L62 42Z" />
            <path fill="white" d="M0 51 46 0H62V29L16 80H0Z" />
          </svg>
          <span>Smart Steel <em>OS</em><small>{activeSection.label}</small></span>
        </Link>
        <button type="button" className="ss-toggle" onClick={toggleSidebar} aria-expanded={!sidebarCollapsed} aria-label={sidebarCollapsed ? "Expand OS navigation" : "Collapse OS navigation"} title={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}>
          <Toggle size={18} />
        </button>
        <button type="button" className="ss-menu" onClick={() => setMobileNavOpen(!mobileNavOpen)} aria-expanded={mobileNavOpen} aria-controls="os-mobile-navigation">{mobileNavOpen ? "Close" : "OS menu"}</button>
      </header>
      <nav id="os-mobile-navigation" data-open={mobileNavOpen} aria-label="Smart Steel OS">
        {OS_SECTIONS.map(({key, href, label}) => {
          const Icon = SECTION_ICONS[key] || LayoutDashboard
          // Keep the section prefix for active links, but skip the legacy LSF redirect.
          const destination = key === "lsf" ? "/os/lsf/pricing" : href
          const current = pathname === href || (href !== "/os" && pathname?.startsWith(href + "/"))
          const badge = key === "partners" && newPartnerOpportunityCount > 0
          const name = badge ? `${label} · ${newPartnerOpportunityCount} new partner opportunities` : label
          return (
            <Link key={key} href={destination} aria-label={name} aria-current={current ? "page" : undefined}
              data-pequeno={key === "lsf" ? "" : undefined}
              data-break={key === "atlas" || key === "manufacturing" ? "" : undefined}
              title={sidebarCollapsed ? name : undefined} onClick={() => setMobileNavOpen(false)}>
              {key === "atlas" ? (
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                  <path fill="currentColor" d="M1 18 6.3 4.4C7.5 1 12.5 1 13.7 4.4L19 18H14L10 5.2 6 18Z" />
                </svg>
              ) : key === "lsf" ? (
                <PequenoMark />
              ) : <Icon size={19} strokeWidth={1.8} aria-hidden="true" />}
              <span>{label}</span>
              {badge && <sup>{newPartnerOpportunityCount > 99 ? "99+" : newPartnerOpportunityCount}</sup>}
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}

function OsLoader() {
  return (
    <>
      <style>{`
      .os-loader {
        min-height: 100vh;
        min-height: 100dvh;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 18px;
        background: radial-gradient(ellipse at 50% 42%, white 12%, #f6f9fc 60%, #e9eff6);
        color: #001d2e;
        font: 700 23px/1.2 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
        letter-spacing: -.045em;
      }
      .os-loader span { font-weight: 400; color: #62748a }
      .os-track { width: 144px; height: 3px; overflow: hidden; border-radius: 4px; background: #dce5ee }
      .os-track::after { content: ""; display: block; width: 38%; height: 100%; border-radius: inherit; background: #e31837 }
      @media (prefers-reduced-motion: no-preference) {
        .os-corner { animation: os-assemble 2.8s cubic-bezier(.22,.7,.25,1) infinite }
        .os-bottom { --shift: 9px }
        .os-glint { animation: os-polish 2.8s ease-in-out infinite }
        .os-track::after { animation: os-travel 1.4s ease-in-out infinite alternate }
      }
      @keyframes os-assemble {
        0%, 100% { transform: translate(var(--shift, -9px), var(--shift, -9px)) }
        20%, 78% { transform: translate(0, 0) }
      }
      @keyframes os-polish {
        0%, 20% { transform: translateX(0) }
        60%, 100% { transform: translateX(110px) }
      }
      @keyframes os-travel { to { transform: translateX(163%) } }
      `}</style>
      <div className="os-loader" role="status" aria-label="Loading Smart Steel OS">
        <svg aria-hidden="true" width="88" height="96" viewBox="-14 -10 90 100">
          <defs>
            <clipPath id="os-steel-band">
              <path d="M0 51 46 0H62V29L16 80H0Z" />
            </clipPath>
            <linearGradient id="os-steel-glint">
              <stop stopColor="white" stopOpacity="0" />
              <stop offset=".5" stopColor="white" stopOpacity=".6" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path className="os-corner" fill="#e31837" d="M0 0H34L0 38Z" />
          <g clipPath="url(#os-steel-band)">
            <rect width="62" height="80" fill="#45484c" />
            <rect className="os-glint" x="-44" y="-10" width="36" height="100" fill="url(#os-steel-glint)" />
          </g>
          <path className="os-corner os-bottom" fill="#e31837" d="M62 80H28L62 42Z" />
        </svg>
        <div aria-hidden="true">Smart Steel <span>OS</span></div>
        <div aria-hidden="true" className="os-track" />
      </div>
    </>
  )
}

export default function OsShellLayout({ children }) {
  const pathname = usePathname()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [newPartnerOpportunityCount, setNewPartnerOpportunityCount] = useState(0)
  const { user, loading } = useSupabaseAuth(
    `/login?redirect=${encodeURIComponent(pathname || "/os")}`
  )
  const activeSection = getOsSection(pathname)
  const isCrmSection = activeSection.key === "crm"
  const isAnalyticsHome = pathname === "/os/analytics"
  const isMemosSection = activeSection.key === "memos"
  const isAtlasSection = activeSection.key === "atlas"
  const isPartnersSection = activeSection.key === "partners"
  const isRolodexSection = activeSection.key === "rolodex"
  const isManufacturingSection = activeSection.key === "manufacturing"
  const isConcept = pathname === "/os/lsf/concept"
  const isResidential = isConcept || pathname === "/os/lsf/pricing"
  const hideNavigation = isResidential && !mobileNavOpen
  const isDashboard = pathname === "/os"
  // Clip horizontal overflow without creating a scroll container for the sticky memo toolbar.
  const shellOverflow = ["/os/memos", "/os/lsf/pricing", "/os/lsf/concept"].includes(pathname) ? "overflow-x-clip" : "overflow-x-hidden"
  const compactHeader = isResidential || isDashboard || isCrmSection || isAnalyticsHome || isMemosSection || isAtlasSection || isPartnersSection || isRolodexSection || isManufacturingSection
  const compactTitles = { analytics: "Analytics", memos: "Memos", partners: "Partners", rolodex: "Rolodex", manufacturing: "Manufacturing", dashboard: "Dashboard" }

  useEffect(() => {
    setSidebarCollapsed(window.localStorage.getItem("smartsteel-os-sidebar") === "collapsed")
  }, [])

  const refreshPartnerCue = useCallback(async (signal) => {
    try {
      const response = await fetch("/api/os/partner-notifications", {
        cache: "no-store",
        headers: await getOsAuthHeaders(),
        signal,
      })
      if (!response.ok) return
      const payload = await response.json()
      if (!signal.aborted) setNewPartnerOpportunityCount(Number(payload.newOpportunityCount || 0))
    } catch {
      // A navigation cue should never interrupt the main OS workspace.
    }
  }, [])
  useVisiblePolling(refreshPartnerCue, 5 * 60_000, Boolean(user) && !loading)

  function toggleSidebar() {
    setSidebarCollapsed((current) => {
      const next = !current
      window.localStorage.setItem("smartsteel-os-sidebar", next ? "collapsed" : "expanded")
      return next
    })
  }

  if (pathname === "/os/lsf") return <><PequenoLoader />{children}</>
  if (loading) return isResidential ? <PequenoLoader /> : <OsLoader />

  if (!user) return null

  return (
    <div className={`os-shell min-h-screen w-full min-w-0 max-w-[100vw] ${shellOverflow} bg-[linear-gradient(180deg,_#ffffff_0%,_#f8fafc_24%,_#eef3f7_100%)] text-slate-900`}>
      <div className={`os-shell-grid grid min-h-screen w-full min-w-0 max-w-full transition-[grid-template-columns] duration-300 ${
        hideNavigation ? "grid-cols-1" : sidebarCollapsed
          ? "lg:grid-cols-[84px_minmax(0,1fr)]"
          : "lg:grid-cols-[260px_minmax(0,1fr)]"
      }`}>
        {!hideNavigation && <OsNavigation {...{ sidebarCollapsed, toggleSidebar, mobileNavOpen, setMobileNavOpen, activeSection, pathname, newPartnerOpportunityCount }} />}

        <main className={`os-shell-main w-full min-w-0 max-w-full ${shellOverflow} bg-slate-50 ${hideNavigation ? "" : "lg:col-start-2"} print:overflow-visible print:bg-white`}>
          <div className={`os-shell-header px-4 print:hidden ${isResidential ? "bg-white sm:px-8" : "sm:px-6"} ${compactHeader ? "relative z-20 pb-2.5 pt-[1.625rem] sm:pt-[2.125rem]" : "border-b border-slate-200 bg-white py-2.5 shadow-sm sm:py-4"}`}>
            <div className={`flex min-w-0 flex-wrap justify-between ${compactHeader ? "items-center gap-x-5 gap-y-2" : "items-start gap-4"}`}>
              <div className="min-w-0">
                {!compactHeader ? <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{activeSection.label}</p> : null}
                {isResidential ? (
                  <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight sm:text-2xl">
                    <PequenoMark header />
                    Pequeño
                  </h1>
                ) : isAtlasSection ? (
                  <h2>
                    <Image src="/atlas/atlas-logo-horizontal-dark.png" alt="Atlas System by Smart Steel"
                      width={190} height={45} className="h-8 w-auto object-contain object-left" />
                  </h2>
                ) : (
                  <h2 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:mt-1 sm:text-2xl">
                    {compactHeader && compactTitles[activeSection.key] ? compactTitles[activeSection.key] : activeSection.label === "Dashboard" ? "Smart Steel OS Dashboard" : `${activeSection.label} Workspace`}
                  </h2>
                )}
                {!compactHeader ? <p className="mt-1.5 hidden max-w-3xl text-sm leading-6 text-slate-600 sm:block">{activeSection.description}</p> : null}
              </div>
              {isCrmSection ? <div id="os-crm-header-tools" className="min-w-0 basis-full lg:flex-1 lg:basis-auto" /> : null}
              {isAnalyticsHome ? <div id="os-analytics-header-tools" className="min-w-0 basis-full xl:flex-1 xl:basis-auto" /> : null}
              {isMemosSection ? <div id="os-memos-header-tools" className="min-w-0 basis-full sm:flex-1 sm:basis-auto" /> : null}
              {isAtlasSection ? <div id="os-atlas-header-tools" className="min-w-0 basis-full lg:flex-1 lg:basis-auto empty:hidden" /> : null}
              {isResidential && (
                <button type="button" aria-expanded={!hideNavigation}
                  aria-controls={hideNavigation ? undefined : "os-mobile-navigation"}
                  onClick={() => setMobileNavOpen(open => !open)}
                  className="ml-auto inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-[#ff5b36]">
                  {hideNavigation ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
                  {hideNavigation ? "OS menu" : "Hide menu"}
                </button>
              )}
              {isResidential || isPartnersSection || isRolodexSection || isManufacturingSection ? (
                <div id={`os-${activeSection.key}-header-tools`} className={`min-w-0 basis-full lg:flex-1 lg:basis-auto ${isResidential ? "empty:hidden" : ""}`} />
              ) : null}
              {isDashboard ? <div id="os-dashboard-header-stats" className="order-last min-w-0 basis-full empty:hidden xl:order-none xl:flex-1 xl:basis-auto" /> : null}
              {isDashboard ? (
                <nav aria-label="Dashboard quick actions" className="ml-auto flex flex-wrap justify-end gap-2">
                  <Link href="/os/crm" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">Open CRM</Link>
                  <a href="#weekly-note-board" onClick={() => window.dispatchEvent(new Event("os:add-reminder"))}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">Add reminder</a>
                  <Link href="/os/crm?newLead=1" className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700">+ New Lead</Link>
                </nav>
              ) : null}
              {!isDashboard && !isResidential && activeSection.status && !["analytics", "partners", "crm", "memos", "atlas", "rolodex", "manufacturing"].includes(activeSection.key) ? (
                <span
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${OS_STATUS_META[activeSection.status]?.badgeClassName}`}
                >
                  {OS_STATUS_META[activeSection.status]?.label}
                </span>
              ) : null}
            </div>
          </div>
          <div>{children}</div>
        </main>
      </div>
    </div>
  )
}
