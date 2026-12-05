// Public presentation data only. Amounts are allocated in cents so milestones
// always add up to the discounted, VAT-inclusive quotation total.
export function formatQuoteMoney(value) {
  return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0))
}

export function buildWarehouseQuoteOffer(estimate, totalInclVat) {
  const input = estimate?.input_data || {}
  const items = estimate?.line_items || []
  const installationIncluded = !input.installationDeferred && (
    Boolean(input.claddingInstalled) || items.some(item => /install|erection|assembly/i.test(`${item.code || ''} ${item.label || ''}`))
  )
  const deliveryIncluded = !input.deliveryDeferred && items.some(item => /delivery|transport/i.test(`${item.code || ''} ${item.label || ''}`))
  const stages = installationIncluded
    ? [[75, 'Deposit', 'To initiate your project'], [20, 'Manufacturing complete', 'Upon completion of manufacturing'], [5, 'Installation accepted', 'After Smart Steel sign-off and client acceptance']]
    : [[75, 'Deposit', 'To initiate your project'], [25, 'Before delivery', 'Balance payable before delivery']]
  const totalCents = Math.round(Number(totalInclVat || 0) * 100)
  let allocated = 0
  const milestones = stages.map(([percent, title, detail], index) => {
    const cents = index === stages.length - 1 ? totalCents - allocated : Math.round(totalCents * percent / 100)
    allocated += cents
    return { percent, title, detail, amount: cents / 100 }
  })
  const net = Number(estimate?.total || 0)
  const gross = Number(estimate?.subtotal || 0)
  const money = {
    grossSubtotalLabel: formatQuoteMoney(gross),
    discountLabel: formatQuoteMoney(Math.max(0, gross - net)),
    subtotalLabel: formatQuoteMoney(net),
    vatLabel: formatQuoteMoney(totalInclVat - net),
    totalInclVatLabel: formatQuoteMoney(totalInclVat),
  }
  return { installationIncluded, deliveryIncluded, milestones, money }
}
