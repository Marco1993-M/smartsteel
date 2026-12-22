"use client"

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
  PanelsTopLeft,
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
  lsf: PanelsTopLeft,
  partners: Handshake,
  rolodex: ContactRound,
  manufacturing: Factory,
  analytics: BarChart3,
  settings: Settings,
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
  const isResidential = pathname === "/os/lsf/pricing"
  const isDashboard = pathname === "/os"
  // Clip horizontal overflow without creating a scroll container for the sticky memo toolbar.
  const shellOverflow = ["/os/memos", "/os/lsf/pricing"].includes(pathname) ? "overflow-x-clip" : "overflow-x-hidden"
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

  if (loading) return <OsLoader />

  if (!user) return null

  return (
    <div className={`os-shell min-h-screen w-full min-w-0 max-w-[100vw] ${shellOverflow} bg-[linear-gradient(180deg,_#ffffff_0%,_#f8fafc_24%,_#eef3f7_100%)] text-slate-900`}>
      <div className={`os-shell-grid grid min-h-screen w-full min-w-0 max-w-full transition-[grid-template-columns] duration-300 ${
        sidebarCollapsed
          ? "lg:grid-cols-[84px_minmax(0,1fr)]"
          : "lg:grid-cols-[260px_minmax(0,1fr)]"
      }`}>
        <aside className={`os-shell-sidebar w-full min-w-0 max-w-full overflow-hidden border-b border-white/10 bg-[linear-gradient(180deg,_#0f172a,_#111827)] text-white lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:h-dvh lg:overflow-y-auto lg:border-b-0 lg:border-r print:hidden ${
          sidebarCollapsed ? "lg:w-[84px]" : "lg:w-[260px]"
        }`}>
          <div className={`flex items-center justify-between gap-4 px-4 py-3 ${sidebarCollapsed ? "lg:flex-col lg:px-3 lg:py-5" : "lg:block lg:p-6"}`}>
            <Link href="/os" className={sidebarCollapsed ? "block lg:text-center" : "block"} onClick={() => setMobileNavOpen(false)}>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-200">
                <span className={sidebarCollapsed ? "lg:hidden" : ""}>Smart Steel OS</span>
                <span className={sidebarCollapsed ? "hidden lg:inline" : "hidden"}>SS</span>
              </p>
              <h1 className={`mt-1.5 hidden text-xl font-bold tracking-tight lg:text-2xl ${sidebarCollapsed ? "" : "lg:block"}`}>Operating System</h1>
              <p className="mt-1 text-sm font-semibold text-white lg:hidden">{activeSection.label}</p>
              <p className={`mt-1.5 hidden text-sm leading-6 text-slate-300 ${sidebarCollapsed ? "" : "lg:block"}`}>
                Dashboard-first operating surface for CRM, product systems, partners, and manufacturing.
              </p>
            </Link>
            <button
              type="button"
              onClick={toggleSidebar}
              className={`hidden border border-white/15 bg-white/10 text-slate-200 transition hover:bg-white/15 hover:text-white lg:inline-flex ${
                sidebarCollapsed
                  ? "h-10 w-10 items-center justify-center rounded-xl"
                  : "mt-5 items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold"
              }`}
              aria-label={sidebarCollapsed ? "Expand OS navigation" : "Collapse OS navigation"}
              title={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={17} /> : <><PanelLeftClose size={16} /> Collapse menu</>}
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((current) => !current)}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15 lg:hidden"
              aria-expanded={mobileNavOpen}
              aria-controls="os-mobile-navigation"
            >
              {mobileNavOpen ? "Close" : "OS menu"}
            </button>
          </div>

          <nav id="os-mobile-navigation" className={`${mobileNavOpen ? "grid" : "hidden"} min-w-0 max-w-full grid-cols-2 gap-2 px-3 pb-3 lg:block lg:space-y-1 lg:overflow-visible lg:px-4 lg:pb-6`}>
            {OS_SECTIONS.map((section) => {
              const isActive =
                pathname === section.href || (section.href !== "/os" && pathname?.startsWith(`${section.href}/`))
              const SectionIcon = SECTION_ICONS[section.key] || LayoutDashboard
              const showPartnerCue = section.key === "partners" && newPartnerOpportunityCount > 0

              return (
                <Link
                  key={section.key}
                  href={section.href}
                  onClick={() => setMobileNavOpen(false)}
                  title={sidebarCollapsed ? `${section.label}${showPartnerCue ? ` · ${newPartnerOpportunityCount} new` : ""}` : undefined}
                  className={`relative min-w-0 rounded-xl px-3 py-2.5 transition lg:block lg:rounded-2xl lg:py-3 ${
                    sidebarCollapsed ? "lg:px-3" : "lg:px-4"
                  } ${
                    isActive
                      ? "bg-white text-slate-950 shadow-sm"
                      : "bg-white/5 text-slate-200 hover:bg-white/10"
                  }`}
                >
                  <div className={`flex items-center gap-3 ${sidebarCollapsed ? "lg:justify-center" : "justify-between"}`}>
                    <div className="flex min-w-0 items-center gap-3">
                      {section.key === "atlas" ? (
                        <span
                          className={`grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-[0.45rem] border ${
                            isActive
                              ? "border-[#c1d9e5] bg-[#c1d9e5]"
                              : "border-white/20 bg-white"
                          }`}
                          aria-hidden="true"
                        >
                          <Image
                            src="/atlas/atlas-mark-dark.png"
                            alt=""
                            width={24}
                            height={25}
                            className="h-5 w-5 object-contain"
                          />
                        </span>
                      ) : (
                        <SectionIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <p className={`text-sm font-semibold whitespace-nowrap ${sidebarCollapsed ? "lg:hidden" : ""}`}>{section.label}</p>
                    </div>
                  </div>
                  {showPartnerCue ? (
                    <span className={`absolute right-2 top-2 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black leading-4 text-slate-950 shadow-sm ring-2 ${isActive ? "ring-white" : "ring-slate-900"}`}>
                      {newPartnerOpportunityCount > 99 ? "99+" : newPartnerOpportunityCount}
                      <span className="sr-only"> new partner opportunities</span>
                    </span>
                  ) : null}
                  <p className={`mt-1 hidden text-xs leading-5 ${sidebarCollapsed ? "" : "lg:block"} ${isActive ? "text-slate-600" : "text-slate-400"}`}>
                    {section.description}
                  </p>
                </Link>
              )
            })}
          </nav>
        </aside>

        <main className={`os-shell-main w-full min-w-0 max-w-full ${shellOverflow} bg-slate-50 lg:col-start-2 print:overflow-visible print:bg-white`}>
          <div className={`os-shell-header px-4 sm:px-6 print:hidden ${compactHeader ? "relative z-20 pb-2.5 pt-[1.625rem] sm:pt-[2.125rem]" : "border-b border-slate-200 bg-white py-2.5 shadow-sm sm:py-4"}`}>
            <div className={`flex min-w-0 flex-wrap justify-between ${compactHeader ? "items-center gap-x-5 gap-y-2" : "items-start gap-4"}`}>
              <div className="min-w-0">
                {!compactHeader ? <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{activeSection.label}</p> : null}
                {isResidential ? (
                  <h1 className="flex items-center gap-3 text-lg font-bold tracking-tight sm:text-2xl">
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className="h-6 w-1.5 rounded-full bg-[#ff5b36]" />
                      Pequeño
                    </span>
                    <span className="border-l border-slate-300 pl-3 text-sm font-medium tracking-normal text-slate-600">Residential quote</span>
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
              {isResidential || isPartnersSection || isRolodexSection || isManufacturingSection ? (
                <div id={`os-${activeSection.key}-header-tools`} className="min-w-0 basis-full lg:flex-1 lg:basis-auto" />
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
