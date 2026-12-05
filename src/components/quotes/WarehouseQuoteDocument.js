import Image from 'next/image'
import './warehouseQuote.css'
import AtlasWarehousePlan from '../atlas/AtlasWarehousePlan'
import AtlasWarehouseGableElevations from '../atlas/AtlasWarehouseGableElevations'
import { ESTIMATE_TERMS, ESTIMATE_EXCLUSIONS, ESTIMATE_DELIVERY_TERMS } from '../../lib/estimates/estimateDocument'
import { formatQuoteMoney as formatCurrency } from '../../lib/estimates/warehouseQuoteOffer.mjs'

function Heading({ number, label, children }) {
  return <div className="wq-heading">{number && <span className="wq-number">{number}</span>}<div><p className="wq-eyebrow">{label}</p><h2>{children}</h2></div></div>
}

export default function WarehouseQuoteDocument({ documentModel, estimate }) {
  const model = { ...documentModel, ...documentModel.warehouseOffer.money }
  const offer = model.warehouseOffer
  const plan = model.layoutPlan
  return <article className="estimate-sheet warehouse-quote">
    <section className="estimate-page wq-page">
      <header className="wq-header">
        <div className="wq-logos">
          {model.isAtlas && <><Image src="/atlas/atlas-logo-horizontal-dark.png" alt="Atlas System — developed by Smart Steel" width={260} height={48} className="wq-atlas-logo" /><span className="wq-logo-divider" aria-hidden="true" /></>}
          <Image src="/Logo.png" alt="Smart Steel" width={110} height={58} className="wq-smartsteel-logo" />
        </div>
        <div className="wq-reference"><strong>WAREHOUSE QUOTATION</strong><p>{model.estimateNumber} · Version {estimate.version_no || 1}</p><p>Prepared {model.createdLabel}</p><p>Valid until {model.validUntilLabel}</p>{model.designReference && <p>Design ref. {model.designReference}</p>}</div>
      </header>
      <section className="wq-hero">
        <p className="wq-eyebrow">Prepared for {model.clientName}</p>
        <h1>Your next space.<br />Ready for what’s next.</h1>
        <h2>{model.quotationTitle}</h2>
        <p>A modular, bolt-together warehouse. Fast assembly. No on-site fabrication. Room to expand.</p>
        <div className="wq-pills"><span>{model.widthLabel} × {model.lengthLabel} × {model.heightLabel}</span><span>{offer.installationIncluded ? 'Supply and installation' : 'Supply only'}</span></div>
        <div className="wq-hero-total"><span>Total including VAT</span><strong>{model.totalInclVatLabel}</strong></div>
      </section>
      <section className="wq-panel">
        <Heading number="01" label="The product">Exactly what you’re getting.</Heading>
        <div className="wq-columns"><div><h3>Included in your structure</h3><ul><li>Structural steel, connections and fasteners</li><li>Engineering and necessary drawings</li><li>A modular system designed for future expansion</li></ul><p className="wq-small">Roofing and sheeting are included only as specified in the quoted scope. Footings are separately priced within installation where included.</p></div><div><h3>Prepared for</h3><p>{model.clientName}</p><p>{model.clientEmail}</p><p>{model.clientPhone}</p></div></div>
        <div className="wq-specs">{model.summaryFields.map(field => <div key={field.label}><span>{field.label}</span><strong>{field.value}</strong></div>)}</div>
      </section>
    </section>

    {plan && <section className="estimate-page wq-page wq-drawing-page">
      <section className="wq-panel">
        <Heading label="The product · Scope & drawings">{plan.familyCode} warehouse plan</Heading>
        <p className="wq-small">{model.designReference || model.estimateNumber} · {plan.widthM}m × {plan.lengthM}m · Prepared for {model.clientName}</p>
        <div className={`wq-plan ${plan.gableMode === 'fully_enclosed_with_gables' ? 'wq-plan-with-elevations' : ''}`}><AtlasWarehousePlan plan={plan} className="max-h-full w-full" /></div>
        {plan.gableMode === 'fully_enclosed_with_gables' && <div className="wq-elevations"><AtlasWarehouseGableElevations plan={plan} /></div>}
        <div className="wq-specs"><div><span>Portal frames</span><strong>{plan.portalFrames}</strong></div><div><span>Main columns</span><strong>{plan.columnCount}</strong></div>{plan.gableColumnCount ? <><div><span>Gable columns</span><strong>{plan.gableColumnCount}</strong></div><div><span>Indicative footings</span><strong>{plan.footingCount}</strong></div></> : <div><span>Bay spacing</span><strong>4m nominal</strong></div>}</div>
        <p className="wq-small">Dots mark indicative main and gable column centres; fine ochre outlines show 1,250 × 1,250mm footing footprints. The plan is for layout discussion only; footing size, founding levels, anchors and final setting-out require site-specific engineering approval. It is not a construction drawing or a surveyed site plan.</p>
        {plan.frontOpeningWidthM ? <p className="wq-small">One gable has a centred {plan.frontOpeningWidthM}m-wide × 3m-high opening. The opposite gable remains enclosed. Gable orientation on site must be confirmed.</p> : null}
        {plan.gableMode === 'fully_enclosed' && <p className="wq-small">Roof and long side walls are sheeted; gable ends remain open in this configuration.</p>}
        {plan.separatelyQuotedExtension && <p className="wq-small">This indicative plan shows the primary Atlas warehouse only. The separately quoted structure extension is not shown or included in the footing count above.</p>}
      </section>
    </section>}

    <section className="estimate-page wq-page wq-pricing-page">
      <section className="wq-panel">
        <Heading number="02" label="Your investment">A clear price. Defined milestones.</Heading>
        <p className="wq-small">See the <a className="wq-schedule-link" href="#warehouse-pricing-schedule">Detailed Pricing Schedule</a> at the end of this quotation for quantities, rates and line totals.</p>
        <div className="wq-totals"><div className="wq-breakdown">{model.hasDiscount && <><p><span>Subtotal excl. VAT</span><strong>{model.grossSubtotalLabel}</strong></p><p><span>Discount ({model.discountPercentLabel})</span><strong>−{model.discountLabel}</strong></p></>}<p><span>Total excl. VAT</span><strong>{model.subtotalLabel}</strong></p><p><span>VAT (15%)</span><strong>{model.vatLabel}</strong></p></div><div className="wq-total"><span>Total including VAT</span><strong>{model.totalInclVatLabel}</strong></div></div>
        <div className="wq-milestones">{offer.milestones.map(stage => <div key={stage.percent}><strong className="wq-percent">{stage.percent}%</strong><h3>{stage.title}</h3><p className="wq-amount">{formatCurrency(stage.amount)}</p><p className="wq-small">{stage.detail}</p></div>)}</div>
      </section>
      <section className="wq-panel wq-notes"><Heading label="From your estimate">Notes</Heading><p>{model.notes || 'This quotation is based on the project information available at the time of pricing and may be revised if scope, site, or delivery requirements change.'}</p></section>
    </section>

    <section className="estimate-page wq-page">
      <section className="wq-panel">
        <Heading number="03" label="Your delivery">Know what happens next.</Heading>
        <div className="wq-journey"><div><p className="wq-eyebrow">Start</p><h3>Deposit received</h3><p>Standard sizes proceed directly into manufacturing. Custom projects may require an additional 3–5 business days for engineering and final drawings.</p></div><div><p className="wq-eyebrow">7–10 business days</p><h3>Manufacturing</h3><p>Your steel system is manufactured following the applicable engineering and drawing stage.</p></div><div><p className="wq-eyebrow">Project schedule</p><h3>{offer.installationIncluded ? 'Delivery & installation' : 'Delivery / collection'}</h3><p>{model.deliveryLabel}. {offer.installationIncluded ? 'Installation duration is confirmed per project, based on structure size and scope.' : 'Installation is excluded from this quotation.'}</p></div></div>
        <p className="wq-small">Manufacturing time excludes delivery and installation. Delivery arrangements and installation timing, where applicable, follow the agreed project schedule.</p>
        {offer.installationIncluded && <div className="wq-callout"><h3>Before we arrive</h3><p>Please have the site cleared and free of debris, with water and power readily available. Notify Smart Steel in advance if these requirements cannot be met.</p><h3>Installation completion</h3><p>The final 5% becomes payable once installation is complete, signed off by Smart Steel and accepted by the client.</p></div>}
      </section>
      <section className="wq-panel"><Heading label="Terms & responsibilities">The details behind your quote.</Heading><div className="wq-columns"><div><h3>Quotation terms</h3><ul>{(model.terms || ESTIMATE_TERMS).map(term => <li key={term}>{term}</li>)}</ul></div><div><h3>Exclusions</h3><ul>{(model.exclusions || ESTIMATE_EXCLUSIONS).map(term => <li key={term}>{term}</li>)}</ul></div></div>{(model.deliveryTerms || ESTIMATE_DELIVERY_TERMS).map(term => <div className="wq-term" key={term.title}><h3>{term.title}</h3><p>{term.text}</p></div>)}</section>
      <div className="wq-closing">
      <section className="wq-panel wq-acceptance estimate-acceptance"><Heading label="Your next step">Review your scope. Let’s get started.</Heading><p>Confirm the project details, notes and terms, accept your quotation, and arrange the deposit.</p><p className="wq-small">By signing or approving this quotation, the client confirms that the quoted scope, Detailed Pricing Schedule, notes, principal commercial terms (including Site Access and Transport Pricing), and exclusions have been reviewed and accepted.</p><div className="wq-signatures">{['Client name', 'Signature', 'Date'].map(label => <div key={label}><span>{label}</span></div>)}</div><p className="wq-small">Quote acceptance is separate from installation completion sign-off.</p></section>
      <footer className="wq-footer"><h3>Prepared by {model.preparedByLabel}</h3><p>SMART STEEL SOLUTIONS (Pty) Ltd</p><p>Registration no. 2025/739075/07 · VAT no. 4390325704</p><p>Pretoria, South Africa</p><p><a href="mailto:info@smartsteel.co.za">info@smartsteel.co.za</a> · <a href="tel:+27826576522">+27 82 657 6522</a> · <a href="https://www.smartsteel.co.za">www.smartsteel.co.za</a></p><div className="wq-company-signature">Smart Steel sign-off</div></footer>
      </div>
    </section>

    <section id="warehouse-pricing-schedule" className="estimate-page wq-page wq-last-page">
      <section className="wq-panel">
        <Heading label="Pricing appendix">Detailed Pricing Schedule</Heading>
        <p className="wq-small">{model.estimateNumber} · Version {estimate.version_no || 1} · Line prices exclude VAT.</p>
        <table className="estimate-table wq-table"><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Line total</th></tr></thead><tbody>{model.lineItems.map((item, index) => <tr className="estimate-row" key={item.id || `${item.code}-${index}`}><td>{item.label}{item.overrideReason && <small>Reason: {item.overrideReason}</small>}</td><td>{item.quantity}</td><td>{item.unit}</td><td>{formatCurrency(item.unitRate || 0)}</td><td>{formatCurrency(item.total || 0)}</td></tr>)}</tbody></table>
      </section>
    </section>
  </article>
}
