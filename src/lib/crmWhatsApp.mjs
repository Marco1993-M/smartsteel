// Plain local numbers in this CRM are South African. Explicit country codes
// (with + or 00) are preserved for international leads.
export function crmWhatsAppNumber(value) {
  const phone = String(value ?? '').trim()
  if (!/^\+?[\d\s().-]+$/.test(phone)) return ''
  let digits = phone.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  else if (!phone.startsWith('+') && /^0\d{9}$/.test(digits)) digits = '27' + digits.slice(1)
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : ''
}
