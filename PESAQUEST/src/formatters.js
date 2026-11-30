export const money = (value, digits = 2) => new Intl.NumberFormat('en-KE', {
  style: 'currency', currency: 'KES', minimumFractionDigits: digits, maximumFractionDigits: digits,
}).formatToParts(value)
  .map(part => part.type === 'currency' ? 'KSh' : part.value)
  .join('')
export const signed = value => (value > 0 ? '+' : '') + money(value)
export const compact = value => money(value, 0)
export const localDate = value => new Date(value + 'T12:00:00')
export const today = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date())
export const monthName = (month, short = false) => localDate(month + '-01')
  .toLocaleDateString('en-US', short ? { month: 'short' } : { month: 'long', year: 'numeric' })
export const dateName = date => localDate(date).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
