"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { ArrowUpRight, Banknote, CircleCheck, Eye, Megaphone, MousePointerClick, Search, Users, RefreshCw, ArrowDownToLine, Clock3, MessageSquare, Layers3, BarChart3, Workflow } from "lucide-react"
import AnalyticsPeriodPicker from "./AnalyticsPeriodPicker"
import AnalyticsActivityChart from "./AnalyticsActivityChart"
import { analyticsPeriodQuery } from "../../lib/analyticsPeriods.mjs"
import { getOsAuthHeaders } from "../../lib/osClientAuth"


const TABS = [{ key: 'overview', label: 'Overview', icon: BarChart3 }, { key: 'pipeline', label: 'Pipeline & quotes', icon: Layers3 }, { key: 'builders', label: 'Builder funnels', icon: Workflow }, { key: 'clients', label: 'Clients & feedback', icon: MessageSquare }, { key: 'marketing', label: 'Marketing', icon: Megaphone }]
const money = (value) => value == null ? '—' : new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 0 }).format(value)
const formatCurrency = money
const formatNumber = (value, maximumFractionDigits = 0) => new Intl.NumberFormat('en-ZA', { maximumFractionDigits }).format(value || 0)
const changeLabel = (value) => value == null ? 'No prior baseline' : `${value > 0 ? '+' : ''}${value}%`
const percent = (value) => value == null ? '—' : `${value}%`
const quoteHours = (value) => value == null ? '—' : `${formatNumber(value, 1)} h`
const formatSyncDate = (value) => value ? `Updated ${new Date(value).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Not synced yet'
const panel = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6'
const button = 'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600'

function Heading({ eyebrow, title, detail, aside }) {
  return <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">{eyebrow}</p><h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-950">{title}</h2>{detail && <p className="mt-2 max-w-2xl text-xs leading-5 text-slate-500">{detail}</p>}</div>{aside}</div>
}
function Empty({ children }) { return <p className="rounded-xl border border-dashed border-slate-200 p-6 text-sm leading-6 text-slate-500">{children}</p> }
function Stat({ label, value, note, dark = false }) {
  return <div className={`min-w-0 rounded-2xl border p-5 ${dark ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-950'}`}><p className={`text-[11px] font-semibold ${dark ? 'text-sky-200' : 'text-slate-500'}`}>{label}</p><p className="mt-3 break-words text-3xl font-semibold tracking-tight tabular-nums">{value}</p><p className={`mt-3 text-xs leading-5 ${dark ? 'text-slate-300' : 'text-slate-500'}`}>{note}</p></div>
}
function PerformanceTable({ rows, label }) {
  const [sort, setSort] = useState('wonValue')
  const sorted = [...rows].sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1))
  return <section className={panel}><Heading eyebrow="Acquisition cohort" title={label} detail="Leads created in the selected period, using their current outcome. Open opportunities may still convert." aside={<label className="text-xs text-slate-500">Sort by <select className="ml-2 rounded-lg border border-slate-200 p-2 text-slate-800" value={sort} onChange={(event) => setSort(event.target.value)}><option value="wonValue">Won value</option><option value="leads">Lead volume</option><option value="winRate">Win rate</option></select></label>} />
    {!rows.length ? <Empty>No leads in this period.</Empty> : <div className="overflow-x-auto"><table className="w-full min-w-[540px] text-left text-sm"><thead className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500"><tr>{['Name', 'Leads', 'Quoted', 'Won', 'Win rate', 'Won value'].map((text) => <th key={text} className="px-2 py-3 first:pl-0">{text}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{sorted.map((row) => <tr key={row.label} className="hover:bg-slate-50"><th scope="row" className="max-w-[220px] py-4 pr-3 font-medium text-slate-800">{row.label}</th><td className="px-2 tabular-nums">{row.leads}</td><td className="px-2 tabular-nums">{row.quoted ?? '—'}</td><td className="px-2 tabular-nums">{row.won}</td><td className="px-2"><span className="rounded-md bg-sky-50 px-2 py-1 text-sky-800">{percent(row.winRate)}</span></td><td className="whitespace-nowrap px-2 font-semibold tabular-nums">{money(row.wonValue)}</td></tr>)}</tbody></table></div>}
  </section>
}

function BuilderDeviceBreakdown({ builders, warehouseEntries = [] }) {
  const [selected, setSelected] = useState('warehouse')
  const [entryKey, setEntryKey] = useState('all')
  const builder = builders.find((item) => item.key === selected) ?? builders[0]
  const showFormDetail = builder?.key === 'warehouse'
  const entry = showFormDetail && warehouseEntries.find(item => item.key === entryKey)
  const devices = (entry ? entry.devices : builder?.devices) ?? []
  const fieldLabels = {
    name: 'First name', email: 'Email', phone: 'Phone', projectStage: 'Project stage',
    location: 'Site location', projectUse: 'Project use', photographyPreference: 'Photography preference',
  }
  return <section className={panel}>
    <Heading eyebrow="Device breakdown" title="How visitors progress by device"
      detail="Compare the share of viewed journeys that edited the configuration, opened the quote form, or successfully sent an enquiry. Device is based on browser width at the first recorded view. Small counts can swing percentages."
      aside={<div className="flex flex-wrap gap-3">
        <label className="text-xs text-slate-500">Builder
          <select className="ml-2 rounded-lg border border-slate-200 p-2 text-slate-800" value={builder?.key ?? ''} onChange={(event) => setSelected(event.target.value)}>
            {builders.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        {showFormDetail && warehouseEntries.some(item => item.devices) && <label className="text-xs text-slate-500">Entry path
          <select className="ml-2 rounded-lg border border-slate-200 p-2 text-slate-800" value={entryKey} onChange={(event) => setEntryKey(event.target.value)}>
            <option value="all">All entry paths</option>
            {warehouseEntries.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>}
      </div>} />
    {!devices.length ? <Empty>No device journeys for this builder in the selected period.</Empty> :
      <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
        <thead className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
          <tr>{['Device', 'Views', 'Configuration started', 'Edited configuration', ...(showFormDetail ? ['Guide price in view'] : []), 'Quote form opened', ...(showFormDetail ? ['Form started', 'Blocked', 'Send attempted', 'Fields flagged'] : []), 'Leads', 'View → lead'].map((label) => <th key={label} scope="col" className="px-3 py-3 first:pl-0">{label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{devices.map((row) => {
          const stages = Object.fromEntries(row.stages.map((stage) => [stage.key, stage]))
          const started = stages.configuration_started
          const form = stages.lead_form_viewed
          return <tr key={row.device} className="tabular-nums">
            <th scope="row" className="py-4 pr-3 font-semibold capitalize">{row.device}</th>
            <td className="px-3">{formatNumber(row.journeys)}</td>
            <td className="px-3">{started ? <>{formatNumber(started.value)} <span className="text-slate-500">({percent(started.rate)})</span></> : "—"}</td>
            <td className="px-3">{row.editStarts == null ? '—' : <>{formatNumber(row.editStarts)} <span className="text-slate-500">({percent(row.editStartRate)})</span></>}</td>
            {showFormDetail && <td className="px-3">{row.priceTrackedViews ? <>
              {formatNumber(row.priceSeen)}/{formatNumber(row.priceTrackedViews)} <span className="text-slate-500">({percent(row.priceSeenRate)})</span>
            </> : '—'}</td>}
            <td className="px-3">{formatNumber(form?.value ?? 0)} <span className="text-slate-500">({percent(form?.rate ?? 0)})</span></td>
            {showFormDetail && <>
              <td className="px-3">{row.formStarts ?? '—'}</td>
              <td className="px-3">{row.blockedJourneys ?? '—'}</td>
              <td className="px-3">{row.submittedJourneys ?? '—'}</td>
              <td className="min-w-36 px-3 text-xs text-slate-600">
                {row.blockers?.length ? <ul className="space-y-1">{row.blockers.map(({ field, journeys }) =>
                  <li key={field}>{fieldLabels[field] ?? field} · {journeys}</li>
                )}</ul> : '—'}
              </td>
            </>}
            <td className="px-3">{formatNumber(stages.lead_submit_succeeded?.value ?? 0)}</td>
            <td className="px-3">{percent(row.conversionRate)}</td>
          </tr>
        })}</tbody>
      </table></div>}
    <p className="mt-4 text-xs leading-5 text-slate-500">A start can include opening the quote form with the current layout. New warehouse tracking also counts confirmed homepage sizes as starts and records the first edit even if it comes later. Older data and the solar builders count edits when they were the first recorded start.</p>
    {showFormDetail && <p className="mt-2 text-xs leading-5 text-slate-500">Guide price in view uses only journeys recorded with viewport tracking. Form starts and validation are counted from their tracking update onward. Blocked counts unique journeys, including visitors who later submitted. A journey can flag more than one field. Send attempted counts journeys that passed validation and attempted to send. Leads counts successful submissions.</p>}
  </section>
}

const trafficColumns = ["Builder", "Segment", "Views", "Visible", "10s active", "Engaged", "Edited", "Price seen", "Quote clicks", "Forms", "Leads", "Lead %"]
const trafficValues = r => [r.builder, r.label, r.views, r.visible, r.active, r.engaged, r.edits, r.price, r.clicks, r.forms, r.leads, r.rate]

function TrafficQuality({ rows }) {
  const [group, setGroup] = useState("Audience")
  const groups = ["Audience", "Classification", "Hourly bursts", "Channels", "Devices", "Entry pages", "Landing pages", "Referring domains", "Campaigns", "Placements"]
  const filtered = rows.filter(r => r.group === group && r.builder !== "All builders")
  return <section className={panel}>
    <Heading eyebrow="Traffic quality" title="View to lead" detail="Qualified excludes internal, flagged and unclassified views. Engaged requires an edit, quote click, form start or 10 visible seconds after interaction." />
    <div className="mb-5 grid gap-3 sm:grid-cols-3">
      {["Raw", "Qualified", "Engaged"].map(label => {
        const row = rows.find(r => r.builder === "All builders" && r.label === label)
        return <div className="border-l-2 border-[#0043f3] pl-4" key={label}>
          <p className="text-sm font-semibold">{label}</p>
          <strong className="text-2xl">{percent(row?.rate)}</strong>
          <p className="text-xs text-slate-600">{row ? `${row.leads} leads / ${row.views} views` : "No measured views"}</p>
        </div>
      })}
    </div>
    <select aria-label="Traffic breakdown" value={group} onChange={e => setGroup(e.target.value)} className="mb-3 rounded-lg border border-slate-300 bg-white p-2 text-sm">
      {groups.map(g => <option key={g}>{g}</option>)}
    </select>
    <p className="mb-3 text-xs text-slate-600">{group === "Hourly bursts" ? "30+ raw views per builder, device and hour. Review only, not proof of automation." : group === "Classification" || group === "Audience" ? "Older visits lack quality and engagement signals. Automatic configuration starts do not count as edits." : "Qualified journeys only. Attribution reflects available browser signals."}</p>
    {filtered.length ? <div className="max-h-96 overflow-auto"><table className="w-full whitespace-nowrap text-left text-sm tabular-nums">
      <thead className="sticky top-0 bg-slate-100"><tr>{trafficColumns.map(c => <th key={c} className="p-2">{c}</th>)}</tr></thead>
      <tbody>{filtered.map(r => <tr key={JSON.stringify([r.builder,r.label])} className="border-b border-slate-100">
        {trafficValues(r).map((v,i) => <td className="p-2" key={i}>{v}</td>)}
      </tr>)}</tbody>
    </table></div> : <Empty>No matching journeys for this period.</Empty>}
  </section>
}

function BuilderFunnel({ data }) {
  if (!data?.available) return <section className={panel}><Heading eyebrow="Builder analytics" title="Builder funnel tracking is ready" detail="Apply the builder funnel database migration to begin collecting anonymous journey events." /><Empty>No builder journey data is available yet. Run supabase/smart_steel_builder_funnel_analytics.sql, then publish the site.</Empty></section>

  const hasData = data.journeys > 0
  return <div className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Builder journeys" value={formatNumber(data.journeys)} note={`${changeLabel(data.changes?.journeys)} against the comparison period`} dark />
      <Stat label="Journey → lead" value={percent(data.conversionRate)} note={`${data.changes?.conversionRate > 0 ? '+' : ''}${formatNumber(data.changes?.conversionRate, 1)} percentage points`} />
      <Stat label="WhatsApp handoffs" value={formatNumber(data.whatsappHandoffs)} note="Recorded after a builder journey" />
      <Stat label="Submission failures" value={formatNumber(data.submissionFailures)} note={data.submissionFailures ? "Review failed lead attempts" : "No failed attempts recorded"} />
    </div>
    {hasData && data.traffic && <TrafficQuality rows={data.traffic} />}

    {!hasData ? <section className={panel}><Heading eyebrow="Collection started" title="Waiting for the first complete journeys" detail="Events will appear here as visitors use the three builders." /><Empty>The tracker is connected. Select a later reporting period after production traffic begins flowing.</Empty></section> : <>
      <section className={panel}>
        <Heading eyebrow="All builders · unique journeys" title="From builder visit to enquiry" detail="Each stage counts a journey once and uses builder views as the baseline. A guide price can be visible before a configuration start. The device breakdown shows viewport-based pricing separately for Atlas Warehouse." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.stages.map(stage => {
          return <div key={stage.key} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="mb-3 flex flex-col items-start gap-2 text-sm"><span className="font-semibold text-slate-700">{stage.label}</span><span className="tabular-nums text-slate-500"><strong className="text-slate-950">{formatNumber(stage.value)}</strong> · {percent(stage.rate)} of views</span></div>
            <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#0043f3] transition-[width]" style={{ width: `${Math.min(100, stage.rate)}%` }} /></div>
          </div>
        })}</div>
      </section>

      <section className={panel}>
        <Heading eyebrow="Builder comparison" title="Compare demand and conversion" detail="Use volume and conversion together. Low-volume builders need a longer observation window before making roadmap decisions." />
        <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-sm"><thead className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500"><tr>{['Builder', 'Views', 'Started', 'Pricing', 'Form reached', 'Leads', 'Conversion', 'Failures'].map((label) => <th key={label} className="px-3 py-3 first:pl-0">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{data.builders.map((builder) => {
          const stage = Object.fromEntries(builder.stages.map((item) => [item.key, item.value]))
          return <tr key={builder.key} className="hover:bg-slate-50"><th scope="row" className="py-4 pr-3 font-semibold text-slate-900">{builder.label}</th><td className="px-3 tabular-nums">{builder.journeys}</td><td className="px-3 tabular-nums">{stage.configuration_started || 0}</td><td className="px-3 tabular-nums">{stage.pricing_displayed || 0}</td><td className="px-3 tabular-nums">{stage.lead_form_viewed || 0}</td><td className="px-3 font-semibold tabular-nums">{stage.lead_submit_succeeded || 0}</td><td className="px-3"><span className="rounded-md bg-sky-50 px-2 py-1 font-semibold text-sky-800">{percent(builder.conversionRate)}</span></td><td className={`px-3 font-semibold tabular-nums ${builder.submissionFailures ? 'text-rose-700' : 'text-slate-500'}`}>{builder.submissionFailures}</td></tr>
        })}</tbody></table></div>
      </section>
      {!!data.warehouseEntries?.length && <section className={panel}>
        <Heading eyebrow="Atlas warehouse" title="How visitors enter the builder" detail="Homepage size-picker journeys arrive with dimensions already selected. Older views without an entry tag are shown separately." />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-600">
              <tr>{['Entry path', 'Views', 'Configuration started', 'Quote form reached', 'Leads'].map(label =>
                <th key={label} scope="col" className="px-3 py-2 first:pl-0">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.warehouseEntries.map(entry => {
                const stages = Object.fromEntries(entry.stages.map(stage => [stage.key, stage]))
                return <tr key={entry.key}>
                  <th scope="row" className="py-3 pr-3 font-semibold">{entry.label}</th>
                  <td className="px-3 tabular-nums">{formatNumber(entry.journeys)}</td>
                  {['configuration_started', 'lead_form_viewed', 'lead_submit_succeeded'].map(key =>
                    <td key={key} className="px-3 tabular-nums">
                      {formatNumber(stages[key]?.value)} <span className="text-slate-500">({entry.journeys ? percent(stages[key]?.rate) : '—'})</span>
                    </td>)}
                </tr>
              })}
            </tbody>
          </table>
        </div>
      </section>}
      <BuilderDeviceBreakdown builders={data.builders} warehouseEntries={data.warehouseEntries} />
    </>}
  </div>
}
function Ageing({ insights }) {
  const buckets = insights.pipeline.ageBuckets
  const max = Math.max(1, ...buckets.map((bucket) => bucket.value))
  return <section className={panel}><Heading eyebrow="Live pipeline · all open leads" title="How long have quotes been waiting?" detail="Age since the first recorded quote send. Values use the current CRM quote value once per opportunity." aside={<Clock3 className="h-5 w-5 text-sky-600" />} />
    {!insights.estimatesAvailable ? <Empty>Quote data is temporarily unavailable.</Empty> : !insights.pipeline.quotedCount ? <Empty>No open opportunities with a recorded sent quote.</Empty> : <div className="space-y-5">{buckets.map((bucket, index) => <div key={bucket.label}><div className="mb-2 flex justify-between gap-3 text-xs"><span className="font-medium text-slate-700">{bucket.label} <span className="ml-1 text-slate-400">· {bucket.count} quotes</span></span><span className="font-semibold tabular-nums">{money(bucket.value)}</span></div><div className="h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${index >= 3 ? 'bg-amber-400' : 'bg-sky-500'}`} style={{ width: `${bucket.value / max * 100}%` }} /></div></div>)}</div>}
  </section>
}
function ConversionResponseCard({ metrics, insights }) {
  const firstQuoteHours = insights.estimatesAvailable ? insights.quotes.medianHours : null
  const cards = [
    { label: 'Lead-to-win', value: metrics.leadCount ? percent(metrics.winRate) : '—', note: `${metrics.wonCount} wins from ${metrics.leadCount} leads created in this period`, fill: metrics.winRate, color: 'bg-sky-400' },
    { label: 'Median to first quote', value: quoteHours(firstQuoteHours), note: `${insights.quotes.timingSample} of ${insights.quotes.quotedCount} leads with a sent estimate in this cohort have valid first-send timestamps · calendar hours`, icon: Clock3 },
    { label: 'Follow-up replies', value: percent(insights.feedback.responseRate), note: insights.feedback.rateAvailable ? `${insights.feedback.respondedCount} of ${insights.feedback.sentCount} followed-up quotes received a CTA response` : 'Response or send records unavailable', fill: insights.feedback.responseRate, color: 'bg-emerald-400' },
  ]
  return <section className="min-w-0 overflow-hidden rounded-3xl bg-[#0d1b31] text-white shadow-sm"><div className="relative overflow-hidden border-b border-white/10 px-5 py-5 sm:px-7"><div className="pointer-events-none absolute -right-12 -top-24 h-56 w-56 rounded-full bg-sky-500/15 blur-3xl" /><p className="relative text-[10px] font-bold uppercase tracking-[0.2em] text-sky-300">Selected-period signals</p><h2 className="relative mt-2 text-xl font-semibold tracking-tight">Conversion & response</h2><p className="relative mt-2 text-xs leading-5 text-slate-400">Lead outcomes and client response for the selected cohort.</p></div><div className="grid gap-2 p-3 sm:p-4">{cards.map((card) => <div key={card.label} className="rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3.5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[11px] font-semibold text-slate-300">{card.label}</p><p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-white">{card.value}</p></div>{card.icon ? <card.icon className="mt-1 h-5 w-5 text-sky-300" aria-hidden="true" /> : <span className="mt-1 rounded-full bg-white/10 px-2 py-1 text-[10px] font-semibold text-slate-300">{card.label === 'Lead-to-win' ? 'WON' : 'CTA'}</span>}</div>{card.fill != null && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${card.color}`} style={{ width: `${Math.max(0, Math.min(100, card.fill))}%` }} /></div>}<p className="mt-2 text-[11px] leading-4 text-slate-400">{card.note}</p></div>)}</div></section>
}
function Feedback({ data }) {
  const feedback = data.insights.feedback
  const decline = data.declineFeedback
  return <div className="grid items-start gap-5 lg:grid-cols-2"><section className={panel}><Heading eyebrow="Confirmed client responses" title="What clients are telling us" detail="Latest answer per quote sequence submitted during this period. These responses never automatically move a lead to Lost." />
    {!feedback.available ? <Empty>Client responses are temporarily unavailable.</Empty> : <><div className="mb-6 grid grid-cols-2 gap-3"><Stat label="Follow-up response rate" value={percent(feedback.responseRate)} note={feedback.rateAvailable ? `${feedback.respondedCount} of ${feedback.sentCount} quotes followed up in this period received a CTA response after the send.` : 'Follow-up send records unavailable.'} /><Stat label="Quote sequences with replies" value={feedback.total} note="Includes replies to earlier follow-ups. Direct email replies and phone calls are not counted." /></div><div className="space-y-4">{feedback.choices.map((choice) => <div key={choice.key}><div className="mb-2 flex justify-between text-sm"><span className="text-slate-600">{choice.label}</span><strong>{choice.count}</strong></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-sky-500" style={{ width: `${feedback.total ? choice.count / feedback.total * 100 : 0}%` }} /></div></div>)}</div></>}
  </section><section className={panel}><Heading eyebrow="Learn from every quote" title="Why clients aren’t proceeding" detail="Latest confirmed answer per sequence in this period. Percentages include skipped reasons; this is feedback, not a Lost-column count." />
    {!decline?.available ? <Empty>Decline reasons are unavailable. The decline-feedback database update may still be required.</Empty> : !decline.total ? <Empty>No clients selected “No longer needed” in this period.</Empty> : <><p className="mb-6 text-sm text-slate-600"><strong className="text-slate-900">{decline.total}</strong> not proceeding · <strong className="text-slate-900">{decline.withReason}</strong> supplied a reason</p><div className="space-y-5">{decline.reasons.map((reason) => <div key={reason.key}><div className="mb-2 flex justify-between gap-3 text-xs"><span className="text-slate-600">{reason.label}</span><strong className="shrink-0">{reason.value} · {reason.percentage}%</strong></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-amber-400" style={{ width: `${reason.percentage}%` }} /></div></div>)}</div></>}
  </section></div>
}
function Efficiency({ metric }) {
  return <section className={panel}><Heading eyebrow="Commercial efficiency · partial-cost estimate" title="Lifetime value / acquisition cost" detail={metric.basis} /><div className="grid gap-3 sm:grid-cols-3"><Stat label="LTV:CAC" value={metric.ready ? `${metric.ltvCacRatio.toFixed(2)}:1` : 'Pending'} note={metric.ready ? 'All acquisition sources included' : metric.blocker} dark /><Stat label="Estimated contribution LTV" value={money(metric.contributionLtv)} note="30% assumed margin · one lifetime project" /><Stat label="Blended CAC" value={money(metric.cac)} note={`${metric.wonCustomers} won leads treated as customers`} /></div><p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">{metric.costCoverage}</p></section>
}
function MarketingMetric({ label, value, icon: Icon, helper }) {
  return (
    <div className="min-w-0 p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500">{label}</p>
        <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      </div>
      <p className="mt-2 truncate text-xl font-bold tracking-tight text-slate-950">{value}</p>
      {helper ? <p className="mt-1 truncate text-[11px] text-slate-500">{helper}</p> : null}
    </div>
  )
}

function MarketingSourceCard({ connection, metrics, type, schemaReady, syncingSource, onSync }) {
  const isSearch = type === "search"
  const connected = connection?.status === "connected"
  const syncing = connection?.status === "syncing"
  const hasData = connected && (metrics?.impressions > 0 || metrics?.clicks > 0 || metrics?.cost > 0)
  const SourceIcon = isSearch ? Search : Megaphone
  const title = isSearch ? "Google Search Console" : "Google Ads"
  const source = isSearch ? "search_console" : "google_ads"
  const isSyncingNow = syncingSource === source
  const accent = isSearch ? "text-sky-700 bg-sky-100" : "text-amber-800 bg-amber-100"

  return (
    <article className={`overflow-hidden bg-white ${isSearch ? "" : "border-t border-slate-200 lg:border-l-0 lg:border-t-0"}`}>
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${accent}`}><SourceIcon className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0">
              <h3 className="truncate text-lg font-bold text-slate-950">{title}</h3>
              <p className="mt-0.5 truncate text-xs text-slate-500">{connection?.accountLabel || (isSearch ? "Organic search performance" : "Paid campaign performance")}</p>
            </div>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${connected ? "bg-emerald-100 text-emerald-700" : syncing ? "bg-sky-100 text-sky-700" : connection?.status === "error" ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-600"}`}>
            {connected ? "Connected" : syncing ? "Syncing" : connection?.status === "error" ? "Needs attention" : "Ready to connect"}
          </span>
        </div>

        {hasData ? (
          <div className="mt-5 grid grid-cols-2 divide-x divide-y divide-slate-200 overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-200">
            {isSearch ? (
              <>
                <MarketingMetric label="Impressions" value={formatNumber(metrics.impressions)} icon={Eye} helper={changeLabel(metrics.changes.impressions)} />
                <MarketingMetric label="Clicks" value={formatNumber(metrics.clicks)} icon={MousePointerClick} helper={`${metrics.ctr}% CTR`} />
                <MarketingMetric label="Average position" value={metrics.averagePosition ?? "—"} icon={Search} />
                <MarketingMetric label="Click-through rate" value={`${metrics.ctr}%`} icon={Users} helper="Clicks / impressions" />
              </>
            ) : (
              <>
                <MarketingMetric label="Spend" value={formatCurrency(metrics.cost)} icon={Banknote} helper={changeLabel(metrics.changes.cost)} />
                <MarketingMetric label="Conversions" value={formatNumber(metrics.conversions, 1)} icon={CircleCheck} helper={changeLabel(metrics.changes.conversions)} />
                <MarketingMetric label="Cost / conversion" value={formatCurrency(metrics.costPerConversion)} icon={MousePointerClick} />
                <MarketingMetric label="ROAS" value={`${metrics.roas}x`} icon={ArrowUpRight} />
              </>
            )}
          </div>
        ) : (
          <div className="mt-5 border-l-2 border-slate-200 py-1 pl-4">
            <p className="text-sm font-semibold text-slate-800">{connection?.status === "error" ? connection.lastError || "The last sync needs attention." : "The reporting surface is ready."}</p>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">{isSearch ? "Connect the Smart Steel property to bring clicks, impressions, CTR, and search position into this page." : "Connect the advertising account to bring spend, conversions, cost per lead, and campaign return into this page."}</p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] font-medium text-slate-400">{formatSyncDate(connection?.lastSyncedAt)}</p>
          <button type="button" disabled={!schemaReady || Boolean(syncingSource)} onClick={() => onSync(source)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50">
            {isSyncingNow ? "Syncing..." : connected ? "Sync now" : "Check connection"}
          </button>
        </div>
      </div>
      <div className={`h-0.5 ${isSearch ? "bg-sky-500" : "bg-amber-400"}`} />
    </article>
  )
}


function exportPerformance(data, tab) {
  const { period, insights, metrics } = data
  const rows = [
    ['Report', TABS.find(item => item.key === tab)?.label],
    ['Period', period.label],
    ['As of', period.asOf],
    ['Comparison', period.comparisonLabel],
    ['Comparison details', period.comparisonDetail],
    ...(data.warnings || []).map(warning => ['Data warning', warning]),
  ]
  const section = (title, headings, records) => rows.push([], [title], headings, ...records)
  const summary = (title, entries) => section(title, ['Metric', 'Value'], entries)
  const performance = (title, records) => section(title, ['Name', 'Leads', 'Quoted', 'Won', 'Win rate (%)', 'Won value excl. VAT (ZAR)'],
    records.map(row => [row.label, row.leads, row.quoted, row.won, row.winRate, row.wonValue]))

  if (tab === 'builders') {
    const funnel = data.builderFunnels
    if (!funnel?.available) {
      rows.push(['Status', 'Builder journey data unavailable'])
    } else {
      summary('Builder funnel summary', [
        ['Unique builder journeys', funnel.journeys], ['View to lead (%)', funnel.conversionRate],
        ['WhatsApp handoffs', funnel.whatsappHandoffs], ['Submission failures', funnel.submissionFailures],
      ])
      section('Journey stages', ['Stage', 'Journeys', 'Share of views (%)'],
        funnel.stages.map(stage => [stage.label, stage.value, stage.rate]))
      if (funnel.traffic) section('Traffic quality', ['Breakdown', ...trafficColumns], funnel.traffic.map(r => [r.group, ...trafficValues(r)]))

      const counts = record => {
        const stages = Object.fromEntries(record.stages.map(stage => [stage.key, stage]))
        const started = stages.configuration_started
        const form = stages.lead_form_viewed
        return [record.journeys, started?.value, started?.rate, record.editStarts, record.editStartRate, stages.pricing_displayed?.value,
          record.priceTrackedViews, record.priceTrackedViews ? record.priceSeen : null, record.priceSeenRate,
          form?.value, form?.rate, stages.lead_submit_succeeded?.value, record.conversionRate, record.submissionFailures]
      }
      const columns = ['Views', 'Configuration started', 'View to start (%)', 'Edited configuration', 'View to edit (%)', 'Pricing displayed',
        'Views with price visibility tracking', 'Guide price in view', 'View to visible price (%)',
        'Form reached', 'View to form (%)', 'Leads', 'View to lead (%)', 'Submission failures']
      section('Builder comparison', ['Builder', ...columns], funnel.builders.map(builder => [builder.label, ...counts(builder)]))
      if (funnel.warehouseEntries?.length) {
        section('Warehouse entry paths', ['Entry path', ...columns], funnel.warehouseEntries.map(entry => [entry.label, ...counts(entry)]))
        rows.push(['Entry path note', 'Untagged journeys include views recorded before entry-path tracking.'])
        section('Warehouse entry paths by device', ['Entry path', 'Device', ...columns],
          funnel.warehouseEntries.flatMap(entry => (entry.devices || []).map(device => [entry.label, device.device, ...counts(device)])))
      }
      section('Device breakdown', ['Builder', 'Device', ...columns, 'Form started', 'Blocked journeys', 'Submitted journeys'],
        funnel.builders.flatMap(builder => (builder.devices || []).map(device => [
          builder.label, device.device, ...counts(device),
          ...(builder.key === 'warehouse' ? [device.formStarts, device.blockedJourneys, device.submittedJourneys] : []),
        ])))
      section('Warehouse validation details', ['Device', 'Field', 'Journeys'],
        (funnel.builders.find(builder => builder.key === 'warehouse')?.devices || []).flatMap(device =>
          (device.blockers || []).map(blocker => [device.device, blocker.field, blocker.journeys])))
      rows.push(['Tracking note', 'Guide price in view uses only journeys recorded with viewport tracking. Form starts and validation are counted from their tracking update onward. A journey can flag more than one field.'])
    }
  } else if (tab === 'pipeline' || tab === 'overview') {
    summary('Pipeline and quotes', [
      ['Live open opportunities (all dates)', insights.pipeline.count],
      ['Live pipeline value excl. VAT (ZAR)', insights.pipeline.value],
      ['Open quoted value excl. VAT (ZAR)', insights.estimatesAvailable ? insights.pipeline.quotedValue : null],
      ['Enquiries created in period', metrics.leadCount], ['Currently won in cohort', metrics.wonCount],
      ['Cohort won value excl. VAT (ZAR)', metrics.wonValue],
      ['Median hours to first quote', insights.estimatesAvailable ? insights.quotes.medianHours : null],
      ['Awaiting first quote', insights.estimatesAvailable ? insights.pipeline.awaitingQuote : null],
      ['Quote sends in period', insights.estimatesAvailable ? metrics.sentCount : null],
    ])
    section('Open quote ageing (all dates)', ['Age', 'Quotes', 'Value excl. VAT (ZAR)'],
      insights.estimatesAvailable ? insights.pipeline.ageBuckets.map(bucket => [bucket.label, bucket.count, bucket.value]) : [])
    if (tab === 'overview') {
      performance('Product performance', insights.products)
      performance('Source performance', insights.sources)
    }
  } else if (tab === 'clients') {
    const { feedback } = insights
    const decline = data.declineFeedback
    summary('Client feedback', [
      ['Follow-up response rate (%)', feedback.rateAvailable ? feedback.responseRate : null],
      ['Quote sequences with replies', feedback.available ? feedback.total : null],
      ['Not proceeding', decline?.available ? decline.total : null],
      ['Supplied a decline reason', decline?.available ? decline.withReason : null],
      ['Leads without a source', data.attention.missingSource],
      ['Leads without a product', data.attention.missingProduct],
    ])
    section('Confirmed responses', ['Response', 'Count'], feedback.available ? feedback.choices.map(choice => [choice.label, choice.count]) : [])
    section('Decline reasons', ['Reason', 'Count', 'Share (%)'], decline?.available ? decline.reasons.map(reason => [reason.label, reason.value, reason.percentage]) : [])
    performance('Product performance', insights.products)
  } else if (tab === 'marketing') {
    performance('Source performance', insights.sources)
    const efficiency = data.commercialEfficiency
    summary('Commercial efficiency', [
      ['Basis', efficiency.basis], ['Cost coverage', efficiency.costCoverage],
      ['LTV:CAC', efficiency.ready ? efficiency.ltvCacRatio : null],
      ['Estimated contribution LTV (ZAR)', efficiency.contributionLtv], ['Blended CAC (ZAR)', efficiency.cac],
    ])
    const { searchConsole, googleAds } = data.marketing
    summary('Google Search Console', [
      ['Impressions', searchConsole?.impressions], ['Clicks', searchConsole?.clicks],
      ['Average position', searchConsole?.averagePosition], ['Click-through rate (%)', searchConsole?.ctr],
    ])
    summary('Google Ads', [
      ['Spend (ZAR)', googleAds?.cost], ['Conversions', googleAds?.conversions],
      ['Cost per conversion (ZAR)', googleAds?.costPerConversion], ['ROAS', googleAds?.roas],
    ])
  }
  const csv = rows.map((row) => row.map((value) => {
    let text = String(value ?? '')
    if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(text)) text = `'${text}`
    return `"${text.replaceAll('"', '""')}"`
  }).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `smart-steel-analytics-${tab}-${data.period.kind === 'range' ? `${data.period.from}_${data.period.to}` : data.period.month}.csv`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function AnalyticsWorkspace() {
  const [headerTarget, setHeaderTarget] = useState(null)
  useEffect(() => {
    setHeaderTarget(document.getElementById("os-analytics-header-tools"))
  }, [])

  const [selection, setSelection] = useState(() => ({ range: 'last3months' }))
  const periodQuery = analyticsPeriodQuery(selection)
  const [tab, setTab] = useState('overview')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [syncingSource, setSyncingSource] = useState('')
  const [syncMessage, setSyncMessage] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setLoading(true)
      setError('')
      try {
        const response = await fetch(`/api/os/analytics?${periodQuery}`, { cache: 'no-store', headers: await getOsAuthHeaders(), signal: controller.signal })
        const payload = await response.json()
        if (!response.ok) throw new Error(payload.error || 'Could not load analytics.')
        if (new URLSearchParams(periodQuery).has('range') && payload.period?.kind !== 'range') throw new Error('Date ranges require the updated Analytics API. Please deploy the API and interface files together.')
        if (!controller.signal.aborted) setData(payload)
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [periodQuery, refreshKey])
  async function syncMarketingSource(source) {
    setSyncingSource(source)
    setSyncMessage('')
    try {
      const response = await fetch(`/api/os/analytics/sync/${source === 'search_console' ? 'search-console' : 'google-ads'}`, { method: 'POST', headers: await getOsAuthHeaders() })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Sync failed.')
      setSyncMessage(`${source === 'search_console' ? 'Search Console' : 'Google Ads'} updated: ${payload.imported || 0} daily records.`)
      setRefreshKey((value) => value + 1)
    } catch (failure) { setSyncMessage(failure.message) }
    finally { setSyncingSource('') }
  }
  const insights = data?.insights
  const metrics = data?.metrics
  const connections = Object.fromEntries((data?.marketing?.connections || []).map((item) => [item.source, item]))

  const showHeaderStats = !loading && !error && Boolean(metrics)
  const headerTools = (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <dl aria-label="Activity in the selected reporting period" className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1">
        <div className="flex items-baseline gap-2">
          <dt className="text-xs text-slate-600">New enquiries</dt>
          <dd className="font-mono text-base font-semibold tabular-nums text-[#0043f3]">{showHeaderStats ? metrics.leadCount : "—"}</dd>
        </div>
        <div className="flex items-baseline gap-2 border-l border-slate-200 pl-4">
          <dt className="text-xs text-slate-600">Quote sends</dt>
          <dd className="font-mono text-base font-semibold tabular-nums text-slate-950">{showHeaderStats && insights?.estimatesAvailable ? metrics.sentCount : "—"}</dd>
        </div>
      </dl>
      <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:justify-end">
        <AnalyticsPeriodPicker value={selection} onChange={setSelection} align="end" />
        <button type="button" className={`${button} size-10 px-0`} disabled={loading}
          onClick={() => setRefreshKey(value => value + 1)} aria-label="Refresh analytics" title="Refresh analytics">
          <RefreshCw size={15} aria-hidden="true" className={loading ? "animate-spin" : ""} />
        </button>
        <button type="button" className="grid size-10 place-items-center rounded-lg bg-[#001d2e] text-white transition hover:bg-[#0043f3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0043f3] disabled:opacity-50"
          disabled={loading || Boolean(error) || !insights} onClick={() => exportPerformance(data, tab)}
          aria-label={`Download ${TABS.find(item => item.key === tab)?.label} CSV`}
          title={`Download ${TABS.find(item => item.key === tab)?.label} CSV`}>
          <ArrowDownToLine size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )

  return <div className="min-h-screen min-w-0 bg-slate-50 px-4 pb-6 pt-3 text-slate-900 sm:px-6">
    <div className="mx-auto max-w-[1500px] space-y-5">
      {headerTarget ? createPortal(headerTools, headerTarget) : headerTools}
      <nav aria-label="Analytics sections" className="flex gap-1 overflow-x-auto border-b border-slate-200">{TABS.map(({ key, label, icon: Icon }) => <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)} className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3.5 text-xs font-semibold transition ${tab === key ? 'border-sky-600 text-sky-700' : 'border-transparent text-slate-500 hover:text-slate-900'}`}><Icon size={15} />{label}</button>)}<Link href="/os/analytics/annual" className="flex shrink-0 items-center gap-2 border-b-2 border-transparent px-4 py-3.5 text-xs font-semibold text-slate-500 transition hover:text-slate-900">
        <ArrowUpRight size={15} aria-hidden="true" /> Annual plan & projection
      </Link></nav>
      {loading ? <div role="status" className="space-y-5"><p className="text-sm text-slate-500">Loading business performance…</p><div className="grid animate-pulse gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((key) => <div key={key} className="h-36 rounded-2xl bg-slate-200" />)}</div><div className="h-64 animate-pulse rounded-2xl bg-slate-200" /></div> : error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800"><p>{error}</p><button className={`${button} mt-4`} onClick={() => setRefreshKey((value) => value + 1)}>Try again</button></div> : insights && metrics ? <>
        {!!data.warnings?.length && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">{data.warnings.join(' ')}</p>}
        <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-500"><p><strong className="font-semibold text-slate-700">{data.period.label}</strong> · Acquisition cohorts use lead creation date; live pipeline includes all open leads.</p><p>As of {new Date(data.period.asOf).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })}</p></div>
        <p className="rounded-lg bg-sky-50 px-4 py-3 text-xs leading-5 text-sky-900"><strong>Comparison: {data.period.comparisonLabel}.</strong> {data.period.comparisonDetail}</p>
        {tab === 'overview' && <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><Stat label="Live pipeline value" value={money(insights.pipeline.value)} note={`${insights.pipeline.count} open opportunities · CRM quote values, excl. VAT`} dark /><Stat label="Cohort won value" value={money(metrics.wonValue)} note={`${metrics.wonCount} wins from leads created in this period; not revenue booked in the period.`} /><Stat label="Quote-to-win conversion" value={insights.estimatesAvailable ? percent(insights.quotes.winRate) : '—'} note={`${insights.quotes.wonCount} won / ${insights.quotes.quotedCount} quoted leads in this acquisition cohort`} /></div>
          {insights.estimatesAvailable && insights.quotes.quotedWithoutSentTimestamp > 0 && <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-xs leading-5 text-amber-950"><strong>{insights.quotes.quotedWithoutSentTimestamp} lead{insights.quotes.quotedWithoutSentTimestamp === 1 ? '' : 's'} in Quoted have no recorded estimate send time.</strong> {insights.quotes.quotedWithoutEstimate} have no saved estimate. These leads cannot contribute to first-quote timing; record the actual send date in the lead’s Commercial tab when known.</p>}
          <div className="grid items-stretch gap-5 xl:grid-cols-[1.3fr_1fr]"><AnalyticsActivityChart key={`${data.period.start}:${data.period.end}`} trend={data.trend} dailyTrend={data.dailyTrend} available={insights.estimatesAvailable} metrics={metrics} period={data.period} /><ConversionResponseCard metrics={metrics} insights={insights} /></div>
          <div className="grid items-start gap-5 xl:grid-cols-2"><Ageing insights={insights} /><PerformanceTable rows={insights.products} label="Which products turn into business?" /></div>
        </>}
        {tab === 'pipeline' && <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat label="Open quoted value" value={insights.estimatesAvailable ? money(insights.pipeline.quotedValue) : '—'} note={`${insights.pipeline.quotedCount} open opportunities with a sent quote · all dates`} dark /><Stat label="Enquiry → first quote" value={insights.estimatesAvailable ? quoteHours(insights.quotes.medianHours) : '—'} note={`Median calendar hours · ${insights.quotes.timingSample} valid send timestamps in the lead cohort`} /><Stat label="Awaiting first quote" value={insights.estimatesAvailable ? insights.pipeline.awaitingQuote : '—'} note={insights.pipeline.oldestAwaitingDays == null ? 'No measurable waiting time' : `Oldest open enquiry: ${insights.pipeline.oldestAwaitingDays} days. Includes unqualified leads.`} /><Stat label="Quote sends in period" value={insights.estimatesAvailable ? metrics.sentCount : '—'} note="Send activity, including revisions and older leads" /></div>
          <div className="grid items-start gap-5 lg:grid-cols-2"><Ageing insights={insights} /><section className={panel}><Heading eyebrow="Acquisition cohort" title="From enquiry to outcome" detail="Current outcomes of leads created in the selected period. These counts are not a strict funnel: a win can exist without a recorded quote." /><div className="space-y-5">{[{ label: 'Enquiries received', value: metrics.leadCount }, { label: 'With a sent quote', value: insights.estimatesAvailable ? insights.quotes.quotedCount : null }, { label: 'Currently won', value: metrics.wonCount }].map((row) => <div key={row.label}><div className="mb-2 flex justify-between text-sm"><span className="text-slate-600">{row.label}</span><strong>{row.value ?? '—'}</strong></div><div className="h-3 rounded-full bg-slate-100"><div className="h-3 rounded-full bg-sky-500" style={{ width: `${metrics.leadCount ? (row.value || 0) / metrics.leadCount * 100 : 0}%` }} /></div></div>)}</div><p className="mt-6 text-xs leading-5 text-slate-500">Recent cohorts have had less time to convert. Compare like-for-like periods before drawing conclusions.</p></section></div>
        </>}
        {tab === 'builders' && <BuilderFunnel data={data.builderFunnels} />}
        {tab === 'clients' && <><Feedback data={data} /><PerformanceTable rows={insights.products} label="Product performance" /><section className={panel}><Heading eyebrow="Data quality" title="Make the next report more useful" /><div className="flex flex-wrap gap-3 text-sm"><span className="rounded-lg bg-amber-50 px-4 py-3 text-amber-800">{data.attention.missingSource} new leads without a source</span><span className="rounded-lg bg-slate-100 px-4 py-3 text-slate-700">{data.attention.missingProduct} new leads without a product</span></div></section></>}
        {tab === 'marketing' && <><PerformanceTable rows={insights.sources} label="Which sources bring customers?" /><Efficiency metric={data.commercialEfficiency} /><section><Heading eyebrow="Connected channels" title="Search demand & paid acquisition" detail="Platform conversions are separate from CRM wins. Source performance above uses recorded CRM attribution." /><div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-2 lg:divide-x lg:divide-slate-200"><MarketingSourceCard connection={connections.search_console} metrics={data.marketing.searchConsole} type="search" schemaReady={data.marketing.schemaReady} syncingSource={syncingSource} onSync={syncMarketingSource} /><MarketingSourceCard connection={connections.google_ads} metrics={data.marketing.googleAds} type="ads" schemaReady={data.marketing.schemaReady} syncingSource={syncingSource} onSync={syncMarketingSource} /></div>{syncMessage && <p role="status" className="mt-3 rounded-lg bg-slate-100 p-3 text-sm text-slate-700">{syncMessage}</p>}</section></>}
        <footer className="flex flex-wrap justify-between gap-3 border-t border-slate-200 py-5 text-[11px] leading-5 text-slate-500"><p>CRM values exclude VAT. Pipeline values are opportunities, not guaranteed revenue.</p><p>Live pipeline · Acquisition cohorts · Confirmed feedback</p></footer>
      </> : <Empty>Analytics data is not available. Refresh to try again.</Empty>}
    </div>
  </div>
}
