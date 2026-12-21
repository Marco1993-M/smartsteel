import { Check } from 'lucide-react'
import { manufacturingMilestones } from '../../lib/manufacturingOperations.mjs'

export default function ManufacturingProgress({ order, data, compact = false, preview = false, embedded = false }) {
  const steps = manufacturingMilestones(order, data)
  const current = steps.find((step) => step.state === 'current')
  return <div className={compact ? 'mt-5' : embedded ? 'mt-4 border-t border-white/15 pt-4' : 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-6'}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className={embedded ? "font-semibold text-sky-100" : "font-semibold text-[#001d2e]"}>Project progress{preview ? ' · unsaved preview' : ''}</span>
      <span className={embedded ? "text-sky-200" : "text-slate-500"}>{order.status === 'cancelled' ? 'Cancelled' : order.status === 'complete' ? 'Closed' : current ? `Next: ${current.label}` : 'All milestones recorded'}</span>
    </div>
    <ol aria-label="Project milestones" className={compact ? 'grid grid-flow-col auto-cols-fr gap-1.5' : `grid grid-cols-2 gap-3 sm:grid-cols-4 ${steps.length === 8 ? 'lg:grid-cols-8' : 'lg:grid-cols-7'}`}>
      {steps.map((step) => <li key={step.key} aria-current={step.state === 'current' ? 'step' : undefined} title={`${step.label}: ${step.state === 'done' ? 'Recorded' : step.state === 'current' ? 'Next required milestone' : 'Not recorded'}`} className="min-w-0">
        <div className={`h-2 rounded-full ${step.state === 'done' ? (embedded ? 'bg-sky-400' : 'bg-[#0043f3]') : step.state === 'current' ? (embedded ? 'bg-sky-100/15 ring-1 ring-sky-300' : 'bg-blue-100 ring-1 ring-[#0043f3]') : embedded ? 'bg-white/15' : 'bg-slate-200'}`} />
        <span className={`${compact ? 'sr-only' : 'mt-2 flex items-start gap-1 text-xs leading-5'} ${embedded ? (step.state === 'current' ? 'font-semibold text-sky-200' : 'text-slate-200') : step.state === 'current' ? 'font-semibold text-[#0043f3]' : 'text-slate-600'}`}>
          {step.state === 'done' && <Check aria-hidden="true" size={13} className={embedded ? "mt-1 shrink-0 text-sky-300" : "mt-1 shrink-0 text-[#0043f3]"} />}{step.label}<span className="sr-only"> · {step.state === 'done' ? 'Recorded' : step.state === 'current' ? 'Next required milestone' : 'Not recorded'}</span>
        </span>
      </li>)}
    </ol>
    {!compact && !embedded && <p className="mt-4 text-xs leading-5 text-slate-500">Blue marks recorded milestones. Outlined marks the next requirement. Progress follows {preview ? 'the changes above until saved' : 'saved payment, drawing, supplier and delivery records'}.</p>}
  </div>
}
