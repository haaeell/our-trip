const currencyFormatter = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })

export function parseCurrencyInput(value) {
  const text = String(value ?? '').trim()
  if (text === '') return ''
  if (!/^(?:Rp\s*)?(?:0|[1-9]\d*|[1-9]\d{0,2}(?:\.\d{3})+)$/i.test(text)) return null
  const digits = text.replace(/^Rp\s*/i, '').replaceAll('.', '')
  return Number.isSafeInteger(Number(digits)) ? digits : null
}

export function displayCurrencyInput(value) {
  const parsed = parseCurrencyInput(value)
  return parsed === null ? String(value ?? '') : parsed === '' ? '' : currencyFormatter.format(Number(parsed))
}

export function formatCurrencyEvent(event) {
  const input = event.target
  const before = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, '').length
  let parsed = parseCurrencyInput(input.value)
  if (parsed === null && event.inputType !== 'insertFromPaste' && /^(?:Rp\s*)?[\d.]+$/i.test(input.value)) {
    const digits = input.value.replace(/^Rp\s*/i, '').replaceAll('.', '')
    if (Number.isSafeInteger(Number(digits))) parsed = String(Number(digits))
  }
  if (parsed === null) return input.value
  const formatted = displayCurrencyInput(parsed)
  input.value = formatted
  if (document.activeElement === input && input.setSelectionRange) {
    let position = formatted.length
    if (before === 0 && parsed !== '') position = formatted.indexOf(' ') + 1
    else if (before > 0) {
      let seen = 0
      for (let index = 0; index < formatted.length; index++) {
        if (/\d/.test(formatted[index])) seen++
        if (seen === before) { position = index + 1; break }
      }
    }
    input.setSelectionRange(position, position)
  }
  return parsed
}
