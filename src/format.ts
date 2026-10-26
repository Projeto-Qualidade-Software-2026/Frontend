// Formatação só de tela, igual à do app mobile (Mobile/Projeto/src/lib/formatacao.ts):
// a API manda ISO 8601 e inteiros, o cliente deixa legível.

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

// "agora", "5min", "2h", "3d"; a partir de 7 dias, a data ("12 mar", ou "12 mar 2024" em outro ano).
export function relativeTime(iso: string, now: Date = new Date()) {
  const date = new Date(iso)
  const seconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000))
  if (seconds < 60) return 'agora'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`
  const dayMonth = `${date.getDate()} ${MESES[date.getMonth()]}`
  return date.getFullYear() === now.getFullYear() ? dayMonth : `${dayMonth} ${date.getFullYear()}`
}

// Trunca em vez de arredondar para nunca exibir mais do que o valor real (1999 -> "1,9 mil").
function oneDecimal(value: number) {
  const truncated = Math.trunc(value * 10) / 10
  return Number.isInteger(truncated) ? String(truncated) : truncated.toFixed(1).replace('.', ',')
}

// 950 -> "950", 3201 -> "3,2 mil", 1250000 -> "1,2 mi".
export function formatCount(value: number) {
  const abs = Math.abs(value)
  if (abs < 1_000) return String(value)
  if (abs < 1_000_000) return `${oneDecimal(value / 1_000)} mil`
  if (abs < 1_000_000_000) return `${oneDecimal(value / 1_000_000)} mi`
  return `${oneDecimal(value / 1_000_000_000)} bi`
}

// Hora local com dois dígitos, como nos balões de mensagem: "09:30".
export function clockTime(iso: string) {
  const date = new Date(iso)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

// Data das notícias, como no protótipo: "02 Set 2026".
export function shortDate(iso: string) {
  const date = new Date(iso)
  const month = MESES[date.getMonth()]
  return `${String(date.getDate()).padStart(2, '0')} ${month[0].toUpperCase()}${month.slice(1)} ${date.getFullYear()}`
}
