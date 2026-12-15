// Formatting shared by the dashboard and budget pages
import type { BudgetLine } from '@/services/budget.service'

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

/** $1,234.56, with a real minus sign for negatives */
export function money (amount: number) {
  const text = currency.format(Math.abs(amount))
  return amount < 0 ? `−${text}` : text
}

/** Targets read better without cents when they're whole: $350, $92.50 */
export function target (amount: number) {
  return Number.isInteger(amount) ? `${amount < 0 ? '−' : ''}${whole.format(Math.abs(amount))}` : money(amount)
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function monthName (month: number) {
  return months[month - 1]
}

/** "2027-01" → "January 2027" */
export function monthLabel (yyyyMm: string) {
  const [y, m] = yyyyMm.split('-').map(Number)
  return `${monthName(m)} ${y}`
}

/** "2026-11-18" → "Nov 18", without time-zone shifts */
export function shortDate (iso: string) {
  const [, m, d] = iso.split('-').map(Number)
  return `${monthName(m).slice(0, 3)} ${d}`
}

/** "2026-11-06" → "Fri, Nov 6" */
export function dayDate (iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const weekday = new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' })
  return `${weekday}, ${shortDate(iso)}`
}

export type Chip = { label: string, color: string, icon: string }

/** The status chip beside a category, or null when there's nothing to say */
export function statusChip (line: BudgetLine): Chip | null {
  switch (line.status) {
    case 'OverBudget': return { label: `Over by ${money(line.spent - line.available)}`, color: 'error', icon: 'mdi-alert-circle-outline' }
    case 'OverPace': return { label: 'Over pace', color: 'warning', icon: 'mdi-speedometer' }
    case 'Paid': return { label: 'Paid', color: 'success', icon: 'mdi-check-all' }
    case 'Unbudgeted': return { label: 'No target', color: 'subtle', icon: 'mdi-help-circle-outline' }
  }
  if (line.projectedOver) return { label: `+${money(line.projectedOver)} projected`, color: 'warning', icon: 'mdi-trending-up' }
  return null
}

/** Bar color: bills are informational; flexible spending is good, warning or over */
export function fillColor (line: BudgetLine) {
  if (line.status === 'OverBudget') return 'error'
  if (line.status === 'OverPace') return 'warning'
  return line.group === 'Flexible' ? 'success' : 'info'
}

/** The status chip on a savings goal */
export function goalChip (g: { status: string, difference: number }): Chip {
  const by = target(Math.round(Math.abs(g.difference)))
  switch (g.status) {
    case 'Ahead': return { label: `Ahead · +${by}`, color: 'success', icon: 'mdi-arrow-up' }
    case 'Behind': return { label: `Behind · −${by}`, color: 'error', icon: 'mdi-arrow-down' }
    case 'Funded': return { label: 'Funded', color: 'success', icon: 'mdi-check-all' }
    case 'Overdue': return { label: 'Past due', color: 'error', icon: 'mdi-alert-circle-outline' }
    default: return { label: Math.abs(g.difference) >= 1 ? `On track · ${g.difference > 0 ? '+' : '−'}${by}` : 'On track', color: 'success', icon: 'mdi-check' }
  }
}

const local = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "2027-01-14" → "Thursday, January 14" */
export function weekday (iso: string) {
  return local(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

/** "2027-01-14" → "January 14" */
export function longDate (iso: string) {
  return local(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
}

/** "2028-09-30" → "September 2028" */
export const monthOf = (iso: string) => monthLabel(iso.slice(0, 7))

export function daysBetween (from: string, to: string) {
  return Math.round((local(to).getTime() - local(from).getTime()) / 86_400_000)
}

/** Plans and projections read better in whole dollars: $1,143 */
export function dollars (amount: number) {
  const rounded = Math.round(amount)
  return rounded < 0 ? `−${whole.format(-rounded)}` : whole.format(rounded)
}

/** 15 → "15th" */
export function ordinal (n: number) {
  const tens = n % 100
  return n + (tens > 10 && tens < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
}

/** A change with its sign: +$12.40, −$3.05, $0.00; a dash when it isn't known */
export function signedMoney (amount: number | null | undefined) {
  if (amount == null) return '—'
  return amount > 0 ? `+${money(amount)}` : money(amount)
}

/** A percent change with its sign, to two places: +1.25%, −0.40% */
export function signedPercent (percent: number | null | undefined) {
  if (percent == null) return '—'
  const text = `${Math.abs(percent).toFixed(2)}%`
  return percent > 0 ? `+${text}` : percent < 0 ? `−${text}` : text
}

/** text-success for a rise, text-error for a fall, text-subtle for none or unknown */
export function moveClass (amount: number | null | undefined) {
  if (amount == null || amount === 0) return 'text-subtle'
  return amount > 0 ? 'text-success' : 'text-error'
}

/** "3:59 PM" in the browser's time zone */
export function clockTime (iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}
