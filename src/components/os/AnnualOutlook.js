import { MONTH_LABELS } from "../../lib/annualPlan.mjs"
import { monthLabel } from "../../lib/analyticsPeriods.mjs"

const number = (value, digits = 0) => value == null ? "—" : value.toLocaleString("en-ZA", { maximumFractionDigits: digits })
const money = (value) => value == null ? "—" : `R ${number(value)}`
const percent = (value) => value == null ? "—" : `${number(value * 100, 1)}%`
const change = (value) => value == null ? "—" : `${value > 0 ? "+" : ""}${percent(value)}`
const shortMoney = (value) => value == null ? "—" : value >= 1e6 ? `R ${number(value / 1e6, 2)}m` : money(value)

export const outlookStyles = `
.annual-outlook { max-width: 1040px; margin: auto; color: #001d2e; font: 14px/1.5 Arial, sans-serif; }
.annual-outlook * { box-sizing: border-box; }
.outlook-page { background: white; border: 1px solid #dce5ef; border-radius: 20px; padding: clamp(16px, 4vw, 40px); margin-bottom: 18px; }
.outlook-heading { display: flex; justify-content: space-between; gap: 12px; align-items: start; }
.outlook-heading img { width: 154px; max-width: 30%; height: auto; }
.outlook-kicker { color: #0043d7; font-size: 11px; font-weight: bold; letter-spacing: .09em; text-transform: uppercase; }
.annual-outlook h2 { font-size: clamp(23px, 4vw, 34px); letter-spacing: -.035em; line-height: 1.1; margin: 5px 0 7px; font-weight: 800; }
.annual-outlook h3 { margin: 0 0 6px; font-size: 17px; line-height: 1.2; font-weight: 750; }
.annual-outlook p { margin: 0; }
.annual-outlook small { color: #4a6075; font-size: 11px; display: block; line-height: 1.45; }
.outlook-sheets { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 18px 0; gap: 7px; }
.outlook-sheets > div, .outlook-scenario { background: #f2f6fb; border-radius: 10px; padding: 10px; overflow-wrap: anywhere; }
.outlook-page + .outlook-page .outlook-sheets { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.outlook-sheets dt, .outlook-scenario dt { color: #40556b; font-size: 11px; }
.outlook-sheets dd, .outlook-scenario dd { font-size: 18px; font-weight: bold; line-height: 1.25; margin: 4px 0; font-variant-numeric: tabular-nums; }
.outlook-card { margin-top: 15px; padding-top: 14px; border-top: 1px solid #dce5ef; }
.outlook-legend { display: flex; flex-wrap: wrap; gap: 4px 16px; color: #40556b; font-size: 11px; }
.outlook-legend b { display: inline-block; width: 8px; height: 8px; margin-right: 4px; border-radius: 2px; }
.outlook-legend .outlook-forecast-key { width: 14px; border-bottom: 2px dotted #64748b; border-radius: 0; }
.outlook-plot { width: 100%; height: auto; display: block; margin-top: 7px; }
.outlook-table-wrap { overflow-x: auto; }
.outlook-table { width: 100%; border-collapse: collapse; text-align: right; white-space: nowrap; font-size: 12px; font-variant-numeric: tabular-nums; }
.outlook-table th, .outlook-table td { padding: 4px 5px; border-bottom: 1px solid #e9eef4; }
.outlook-table thead { color: #40556b; background: #f2f6fb; }
.outlook-table th:first-child, .outlook-table td:first-child { text-align: left; }
.outlook-table .outlook-lead-target { background: #edf4ff; color: #0039b4; font-weight: bold; }
.outlook-table tbody th { font-weight: 600; }
.outlook-mtd { margin-top: 12px !important; padding: 9px 10px; background: #edf4ff; border-radius: 7px; font-size: 12px; }
.outlook-bars { display: grid; gap: 7px; margin: 10px 0; }
.outlook-bar { display: grid; align-items: center; grid-template-columns: 103px minmax(0, 1fr) auto; gap: 9px; font-size: 12px; }
.outlook-track { background: #ecf1f7; height: 9px; border-radius: 5px; overflow: hidden; }
.outlook-track span { display: block; height: 100%; border-radius: inherit; }
.outlook-footer { display: flex; justify-content: space-between; gap: 10px; margin-top: 17px; border-top: 1px solid #dce5ef; padding-top: 6px; }
@media screen and (max-width: 600px) {
  .outlook-sheets { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .outlook-page + .outlook-page .outlook-sheets { grid-template-columns: 1fr; }
}
@media print {
  .annual-outlook { width: 100%; max-width: none; font-size: 12px; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .outlook-page { border: 0; border-radius: 0; padding: 0; margin: 0; }
  .outlook-page + .outlook-page { break-before: page; }
  .outlook-card, .outlook-sheets, .outlook-heading { break-inside: avoid; }
  .outlook-table-wrap { overflow: visible; }
  .outlook-screen-only { display: none; }
  .annual-outlook h2 { font-size: 29px; }
  .outlook-plot { max-height: 175px; }
  .outlook-page + .outlook-page .outlook-card { margin-top: 10px; padding-top: 10px; }
  .outlook-page + .outlook-page .outlook-sheets { margin: 11px 0; }
  .outlook-page + .outlook-page th, .outlook-page + .outlook-page td { padding-top: 2px; padding-bottom: 2px; }
  .outlook-page + .outlook-page .outlook-bars { gap: 4px; margin: 6px 0; }
  .outlook-page + .outlook-page .outlook-scenario { padding: 7px; }
  .outlook-page + .outlook-page .outlook-footer { margin-top: 8px; }
}
`

const colours = { leads: "#0043f3", quotes: "#001d2e", average: "#0d827f" }

function ActivityChart({ rows, max, year, quarterlyGrowth }) {
  const hasActuals = rows.some((row) => row.leads != null)
  if (!hasActuals) return <small>Monthly CRM activity is unavailable for this year.</small>
  const width = 760
  const left = 32
  const right = width - 10
  const step = (right - left) / rows.length
  const baseline = 126
  const x = (index) => left + (index + 0.5) * step
  const y = (value) => baseline - value * 106 / max
  const points = (key) => rows.flatMap((row, index) => row[key] == null ? [] : [`${x(index)},${y(row[key])}`])
  const forecast = points("projected")
  const forecastStart = rows.findIndex((row) => row.month === `${year}-01`)
  const boundary = left + forecastStart * step
  return <>
    <div className="outlook-legend">
      {[["leads", "New leads"], ["quotes", "First quotes sent"], ["average", "3-month lead average"]].map(([id, label]) => <span key={id}><b style={{ background: colours[id] }} />{label}</span>)}
      {forecast.length > 0 && <span><b className="outlook-forecast-key" />Projected leads · +{percent(quarterlyGrowth)} per quarter</span>}
    </div>
    <svg className="outlook-plot" viewBox={`0 0 ${width} 151`} role="img" aria-label={`Monthly leads, first quotes and rolling lead average, with projected leads through December ${year} where sufficient history is available.`}>
      {forecast.length > 0 && forecastStart >= 0 && <>
        <rect x={boundary} y="16" width={right - boundary} height={baseline - 16} fill="#f4f6f9" />
        <text x={boundary + 7} y="12" fontSize="10" fill="#475569">{year} projection</text>
      </>}
      {[max, max / 2, 0].map((tick) => <g key={tick}><text x="25" y={y(tick) + 3} textAnchor="end" fontSize="10" fill="#40556b">{tick}</text><line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="#dce5ef" /></g>)}
      {rows.map((row, index) => <g key={row.month}>
        {(row.leads != null || row.projected != null) && <>
          <rect x={x(index) - step / 2} y="16" width={step} height={baseline - 16} fill="transparent" />
          <title>{`${monthLabel(row.month)} · ${row.leads != null ? `${row.leads} leads · ${row.quotes ?? "—"} first quotes` : `${number(row.projected, 1)} projected leads`}`}</title>
        </>}
        {row.leads != null && <rect x={x(index) - 9} y={y(row.leads)} width="7" height={baseline - y(row.leads)} rx="1.5" fill={colours.leads} />}
        {row.quotes != null && <rect x={x(index) + 2} y={y(row.quotes)} width="7" height={baseline - y(row.quotes)} rx="1.5" fill={colours.quotes} />}
        {(index % 2 === 0 || index === rows.length - 1) && <text x={x(index)} y="142" textAnchor="middle" fontSize="10" fill="#40556b">{MONTH_LABELS[Number(row.month.slice(-2)) - 1]}</text>}
      </g>)}
      <polyline pointerEvents="none" points={points("average").join(" ")} fill="none" stroke={colours.average} strokeWidth="2" />
      <polyline pointerEvents="none" points={forecast.join(" ")} fill="none" stroke="#64748b" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />
    </svg>
  </>
}

function Bar({ label, value, max, format, colour }) {
  return <div className="outlook-bar"><span>{label}</span><div className="outlook-track" aria-hidden="true"><span style={{ width: `${Math.max(0, value ?? 0) / max * 100}%`, background: colour }} /></div><strong>{format(value)}</strong></div>
}

function Metric({ label, value, note }) {
  return <div><dt>{label}</dt><dd>{value}</dd>{note && <small>{note}</small>}</div>
}

// Use a normal image so the standalone print preview can load the original logo.
function ReportPage({ kicker, title, note, page, dirty, children }) {
  return <section className="outlook-page">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <header className="outlook-heading"><div><p className="outlook-kicker">{kicker}</p><h2>{title}</h2><small>{note}</small></div><img src="/atlas/atlas-logo-horizontal-dark.png" alt="Atlas System by Smart Steel" /></header>
    {children}
    <footer className="outlook-footer"><small>Smart Steel · Internal commercial planning{dirty ? " · Unsaved draft" : ""}</small><small>{page} / 2</small></footer>
  </section>
}

function SalesDriverProjection({ drivers }) {
  const { cases, quarters, observedGrowth, quarterlyLeadGrowth, conversionLift, orderValueLift } = drivers
  const base = cases[0].supply
  const labels = {
    steady: "Steady lead pace",
    leadGrowth: `Enquiries +${percent(quarterlyLeadGrowth)} per quarter`,
    quoteCoverage: `Lead-to-quote +${number(conversionLift * 100)} pp`,
    winRate: `Quote-to-win +${number(conversionLift * 100)} pp`,
    orderValue: `Supply order value +${percent(orderValueLift)}`,
  }
  return <div className="outlook-card">
    <h3>What could lift sales?</h3>
    <small>
      {quarters[0] != null ? `Lead growth case averages ${quarters.map((value, index) => `${number(value, 1)} in Q${index + 1}`).join(" · ")} leads per month.` : "Lead projections need three completed months of CRM activity."}
      {observedGrowth != null && ` Recorded lead growth: ${change(observedGrowth)} versus the previous three months.`}
    </small>
    <div className="outlook-table-wrap"><table className="outlook-table" aria-label="Projected annual sales activity by growth driver">
      <thead><tr>{["Planning case", "Leads", "Quotes", "Wins", "Won supply", "Extra supply"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{cases.map((row) => <tr key={row.id}>
        <th scope="row">{labels[row.id]}</th><td>{number(row.leads)}</td><td>{number(row.quotes)}</td><td>{number(row.wins)}</td><td>{shortMoney(row.supply)}</td>
        <td>{row.id === "steady" || row.supply == null || base == null ? "—" : `+${shortMoney(Math.max(0, row.supply - base))}`}</td>
      </tr>)}</tbody>
    </table></div>
    <small>Each case changes one assumption. pp = percentage points. Each win represents one order. Supply value is potential bookings.</small>
  </div>
}

function SalesTarget({ report, activity }) {
  const { funnel, steady, pipeline, balance, afterPipeline, requiredTicket, requiredLeadToWin, requiredQuoteToWin, observedLeadToWin } = report.salesTarget
  const monthly = (value) => value == null ? null : value / 12
  return <div className="outlook-card">
    <h3>What it takes to book {shortMoney(report.target)}</h3>
    <small>Work backwards from the supply goal using {money(report.ticket)} per win, a {percent(activity?.quoteToWin)} quote-to-win rate and a {percent(activity?.leadToQuote)} lead-to-quote rate.</small>
    <div className="outlook-table-wrap">
      <table className="outlook-table" aria-label="Sales activity required to reach the annual supply goal">
        <thead><tr>{["Sales activity", "Needed for the year", "Needed per month", "Per calendar week", "Recent monthly pace", "Extra per month"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{[["wins", "Wins"], ["quotes", "First quotes"], ["leads", "New leads"]].map(([key, label]) => {
          const needed = monthly(funnel[key])
          const recent = report.monthly[key]
          const gap = needed == null || recent == null ? null : Math.max(0, needed - recent)
          return <tr key={key} className={key === "leads" ? "outlook-lead-target" : undefined}><th scope="row">{label}</th><td>{number(funnel[key])}</td><td>{number(needed, 1)}</td><td>{number(funnel[key] == null ? null : funnel[key] / 52, 1)}</td><td>{number(recent, 1)}</td><td>{number(gap, 1)}</td></tr>
        })}</tbody>
      </table>
    </div>
    {steady.leads > 0 && <small>At the current lead volume, hitting the goal would require {percent(requiredLeadToWin)} lead-to-win conversion (observed {percent(observedLeadToWin)}), or {percent(requiredQuoteToWin)} of first quotes to win at current quote coverage. At current conversion rates, the required average order is {money(requiredTicket)}.</small>}
    <small>Evidence behind the target · {number(activity?.cohort)} leads observed for 90 days → {number(activity?.quoted)} quoted → {number(activity?.wonAfterQuote)} won. Historical order values cover {number(activity?.supplyOrders)} priced wins.</small>
    {requiredQuoteToWin > 1 && <small>Current quote volume cannot support the goal even if every quote wins. Increase qualified enquiries, quote coverage or average supply order value.</small>}
    {funnel.leads != null && report.monthly.leads > 0 && <small>The lead target is {number(funnel.leads / (report.monthly.leads * 12), 1)}× the current annualised enquiry pace. Weekly figures use 52 calendar weeks. Build the lead pipeline ahead of the sales period to allow for decision time.</small>}
    {pipeline > 0 && <small>Probability-weighted open pipeline contributes {money(pipeline)}, leaving {money(balance)} to generate from new business ({number(afterPipeline.leads)} leads, {number(afterPipeline.quotes)} first quotes and {number(afterPipeline.wins)} wins).</small>}
    {report.committedBacklog > 0 && <small>Already booked for delivery · {money(report.committedBacklog)} committed backlog.</small>}
  </div>
}

export default function AnnualOutlook({ activity, report, year, dirty, reportRef }) {
  const historyYear = activity?.year ?? year - 1
  const asOf = activity?.asOf && new Date(activity.asOf).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "medium" })
  const max = Math.max(1, report.trendRevenue ?? 0, ...report.targets.map((row) => row.value ?? 0))
  const gap = report.target != null && report.trendRevenue != null ? report.target - report.trendRevenue : null
  const partial = report.partial
  const bridgeNote = report.bridge.bridgeLow != null && report.bridge.bridgeHigh != null
    ? `${money(report.bridge.bridgeLow)} to ${money(report.bridge.bridgeHigh)} over ${report.bridge.daysLow}–${report.bridge.daysHigh} days`
    : "Monthly AFGRI funding schedule needed"
  return <div className="annual-outlook" ref={reportRef}>
    <ReportPage kicker="Performance" title={`${historyYear} in review`} note={asOf ? `CRM and entered accounts · as at ${asOf} SAST` : "Historical figures unavailable"} page={1} dirty={dirty}>
      <dl className="outlook-sheets">
        <Metric label="Recorded revenue" value={money(report.wonColumnTotal)} note="CRM Won column · all time · excl. VAT" />
        <Metric label="Recorded gross profit" value={shortMoney(report.gp)} note={`${report.gpMonths}/12 months entered${report.accountingMargin != null ? ` · ${percent(report.accountingMargin)} margin on matched months` : ""}`} />
        <Metric label="Jobs won" value={number(report.accepted)} note="Accepted CRM orders" />
        <Metric label="Median supply order" value={shortMoney(activity?.medianSupply)} note={`${number(activity?.supplyOrders)} priced supply orders`} />
      </dl>
      <div className="outlook-card"><h3>Monthly lead and quote activity</h3><ActivityChart rows={report.chart} max={report.chartMax} year={report.chartYear} quarterlyGrowth={report.drivers.quarterlyLeadGrowth} />
        <small>First quote counts each lead once, in the month its first sent quote was recorded.</small>
        {partial && <p className="outlook-mtd"><strong>{monthLabel(partial.month)} to date</strong> · {number(partial.leads)} leads{partial.comparisonLeads != null ? ` vs ${number(partial.comparisonLeads)} at the same point last month` : ""} · {number(partial.quotes)} first quotes · {number(partial.wins)} jobs won · {money(partial.supply)} won supply</p>}
      </div>
      <div className="outlook-card"><h3>Median time to first quote · {activity?.medianQuoteHours != null ? `${number(activity.medianQuoteHours, 1)} hours` : "—"}</h3>
        <small>Won supply is estimated from accepted quote lines, excluding identified installation, delivery and foundations. Values exclude VAT.{activity?.unclassifiedOrders > 0 ? ` Supply could not be calculated for ${activity.unclassifiedOrders} accepted order(s).` : ""}</small>
      </div>
      <div className="outlook-card"><h3>How long leads take to convert</h3>
        <dl className="outlook-sheets">
          {(activity?.winTiming || []).map(({ days, rate }) => <Metric key={days} label={`Won within ${days} days`} value={percent(rate)} />)}
          <Metric label="Average supply order" value={money(activity?.meanSupply)} note={activity?.meanSupplyWithoutLargest != null ? `${money(activity.meanSupplyWithoutLargest)} excluding largest` : "Largest-order sensitivity needs two priced wins"} />
        </dl>
        <small>Conversion uses {number(activity?.cohort)} leads observed for a full 90 days. Wins are linked to recorded first quotes.</small>
      </div>
    </ReportPage>
    <ReportPage kicker="Outlook" title={`${year} projection & targets`} note="Supply only · excluding VAT, delivery and installation" page={2} dirty={dirty}>
      <SalesTarget report={report} activity={activity} />
      <div className="outlook-card"><h3>Where the current pace takes us</h3>
        <div className="outlook-bars">
          <Bar label="Current run rate" value={report.trendRevenue} max={max} format={shortMoney} colour="#001d2e" />
          {report.targets.map((row) => <Bar key={row.label} label={row.label} value={row.value} max={max} format={shortMoney} colour={row.label === "Management" ? "#0043f3" : "#92a9c4"} />)}
        </div>
        <small>{report.trendRevenue == null ? "Current run rate needs three completed months of usable order and CRM records." : `Annualised won supply from ${monthLabel(report.recentMonths[0])} to ${monthLabel(report.recentMonths.at(-1))}.${gap > 0 ? ` ${shortMoney(gap)} below the management target.` : ""}`}</small>
      </div>
      <SalesDriverProjection drivers={report.drivers} />
      <details className="outlook-card outlook-screen-only"><summary>Full-year scenario assumptions</summary>
        <div className="outlook-table-wrap"><table className="outlook-table" aria-label="Full-year scenario targets">
          <thead><tr>{["Scenario", "Supply target", "Gross profit", "Leads", "Quotes", "Wins"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{report.targets.map((row) => <tr key={row.label}><th scope="row">{row.label}</th><td>{shortMoney(row.value)}</td><td>{shortMoney(row.gp)}</td><td>{number(row.leads)}</td><td>{number(row.quotes)}</td><td>{number(row.wins)}</td></tr>)}</tbody>
        </table></div>
        <small>Gross profit at {percent(report.margin)}. Funnel targets are indicative and assume one won order per converting lead.</small>
      </details>
      <dl className="outlook-sheets">
        <Metric label="Projected EBITDA" value={shortMoney(report.ebitda)} note="Target gross profit less annual overheads" />
        <Metric label="Peak working capital" value={shortMoney(report.workingCapital)} note="Clustered management case, before opening cash" />
        <Metric label="AFGRI bridge range" value={report.bridge.bridgeHigh == null ? "—" : shortMoney(report.bridge.bridgeHigh)} note={bridgeNote} />
      </dl>
    </ReportPage>
  </div>
}

export function openOutlookPrint(source, year) {
  if (!source) return false
  const preview = window.open("", "_blank")
  if (!preview) return false
  preview.opener = null
  const doc = preview.document
  doc.title = `Smart Steel ${year} Annual Outlook`
  doc.documentElement.lang = "en"
  const style = doc.createElement("style")
  style.textContent = outlookStyles + `
    @page { size: A4 portrait; margin: 12mm; }
    body { margin: 0; background: #f5f7fa; }
    @media screen { body { padding: 24px; } }
    .outlook-print { display: block; margin: 0 auto 14px; padding: 10px 16px; border: 0; border-radius: 8px; background: #0043f3; color: white; font: bold 14px Arial; cursor: pointer; }
    @media print { body { background: white; } .outlook-print { display: none; } }
  `
  doc.head.append(style)
  const button = doc.createElement("button")
  button.type = "button"
  button.className = "outlook-print"
  button.disabled = true
  button.textContent = "Preparing report…"
  button.addEventListener("click", () => preview.print())
  const report = doc.importNode(source, true)
  const images = Array.from(report.querySelectorAll("img"))
  for (const image of images) image.src = new URL(image.getAttribute("src"), window.location.origin).href
  doc.body.append(button, report)
  Promise.allSettled(images.map((image) => image.decode())).then(() => {
    button.textContent = "Print / Save as PDF"
    button.disabled = false
  })
  return true
}
