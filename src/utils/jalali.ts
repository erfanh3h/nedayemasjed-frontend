/**
 * Exact bidirectional Jalali (Shamsi / Persian) <-> Gregorian calendar utilities.
 * Based on the Borkowski / Jalaali-JS astronomical leap-year break algorithm.
 */

export interface JalaliDate {
  jy: number
  jm: number
  jd: number
}

export interface GregorianDate {
  gy: number
  gm: number
  gd: number
}

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const

export const JALALI_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394,
  2456, 3178,
]

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']

export function toPersianDigits(val: string | number): string {
  return String(val).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d)
}

export function toEnglishDigits(val: string): string {
  return String(val)
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
}

function div(a: number, b: number): number {
  return Math.trunc(a / b)
}

function mod(a: number, b: number): number {
  return a - div(a, b) * b
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = BREAKS.length
  const gy = jy + 621
  let leapJ = -14
  let jp = BREAKS[0]
  let jump = 0

  if (jy < jp || jy >= BREAKS[bl - 1]) {
    throw new Error(`Invalid Jalali year: ${jy}`)
  }

  for (let i = 1; i < bl; i += 1) {
    const jm = BREAKS[i]
    jump = jm - jp
    if (jy < jm) break
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4)
    jp = jm
  }

  let n = jy - jp
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4)
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150
  const march = 20 + leapJ - leapG

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33
  }
  let leap = mod(mod(n + 1, 33) - 1, 4)
  if (leap === -1) {
    leap = 4
  }

  return { leap, gy, march }
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752
  return d
}

function d2g(jdn: number): GregorianDate {
  let j = 4 * jdn + 139361631
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908
  const i = div(mod(j, 1461), 4) * 5 + 308
  const gd = div(mod(i, 153), 5) + 1
  const gm = mod(div(i, 153), 12) + 1
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6)
  return { gy, gm, gd }
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy)
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1
}

function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).gy
  let jy = gy - 621
  const r = jalCal(jy)
  const jdn1f = g2d(gy, 3, r.march)
  let k = jdn - jdn1f
  let jm: number
  let jd: number

  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31)
      jd = mod(k, 31) + 1
      return { jy, jm, jd }
    }
    k -= 186
  } else {
    jy -= 1
    k += 179
    if (r.leap === 1) k += 1
  }
  jm = 7 + div(k, 30)
  jd = mod(k, 30) + 1
  return { jy, jm, jd }
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy).leap === 0
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31
  if (jm <= 11) return 30
  return isJalaliLeapYear(jy) ? 30 : 29
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd))
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): GregorianDate {
  return d2g(j2d(jy, jm, jd))
}

/** Saturday = 0, Sunday = 1, ..., Friday = 6 */
export function jalaliFirstWeekday(jy: number, jm: number): number {
  const { gy, gm, gd } = jalaliToGregorian(jy, jm, 1)
  const jsDay = new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay() // Sun=0..Sat=6
  return (jsDay + 1) % 7
}

export function todayJalali(): JalaliDate {
  const now = new Date()
  return gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function jalaliToIso(jy: number, jm: number, jd: number): string {
  const { gy, gm, gd } = jalaliToGregorian(jy, jm, jd)
  return `${gy}-${pad2(gm)}-${pad2(gd)}`
}

export function formatJalaliDisplay(
  jy: number,
  jm: number,
  jd: number,
  options?: { hour?: number; minute?: number; includeTime?: boolean; longMonth?: boolean },
): string {
  const base = options?.longMonth
    ? `${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`
    : toPersianDigits(`${jy}/${pad2(jm)}/${pad2(jd)}`)
  if (options?.includeTime && options.hour !== undefined && options.minute !== undefined) {
    return `${base} - ساعت ${toPersianDigits(`${pad2(options.hour)}:${pad2(options.minute)}`)}`
  }
  return base
}

export function formatIsoToJalaliShort(iso: string): string {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return iso
  const j = gregorianToJalali(Number(m[1]), Number(m[2]), Number(m[3]))
  return `${toPersianDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`
}

export function formatIsoToJalaliFull(iso: string): string {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return iso
  const j = gregorianToJalali(Number(m[1]), Number(m[2]), Number(m[3]))
  return toPersianDigits(`${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`)
}

export function formatIsoMonthToJalali(ym: string): string {
  const m = String(ym || '').match(/^(\d{4})-(\d{2})/)
  if (!m) return ym
  const j = gregorianToJalali(Number(m[1]), Number(m[2]), 15)
  return `${JALALI_MONTHS[j.jm - 1]} ${toPersianDigits(j.jy)}`
}

export function parseDateStringToJalali(
  value: string,
): { jy: number; jm: number; jd: number; hour?: number; minute?: number } | null {
  if (!value || !value.trim()) return null
  const clean = toEnglishDigits(value.trim())

  let hour: number | undefined
  let minute: number | undefined
  const timeMatch = clean.match(/(\d{1,2}):(\d{2})/)
  if (timeMatch) {
    const h = Number(timeMatch[1])
    const mi = Number(timeMatch[2])
    if (h >= 0 && h <= 23 && mi >= 0 && mi <= 59) {
      hour = h
      minute = mi
    }
  }

  // ISO Gregorian: YYYY-MM-DD
  const isoMatch = clean.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (isoMatch) {
    const y = Number(isoMatch[1])
    const mo = Number(isoMatch[2])
    const d = Number(isoMatch[3])
    if (y >= 1900 && y <= 2200 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      const j = gregorianToJalali(y, mo, d)
      return { ...j, hour, minute }
    }
  }

  // Jalali: YYYY/MM/DD or YYYY-MM-DD (year 1200..1550)
  const jMatch = clean.match(/(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/)
  if (jMatch) {
    const jy = Number(jMatch[1])
    const jm = Number(jMatch[2])
    const jd = Number(jMatch[3])
    if (jy >= 1200 && jy <= 1550 && jm >= 1 && jm <= 12 && jd >= 1 && jd <= 31) {
      return { jy, jm, jd: Math.min(jd, jalaliMonthLength(jy, jm)), hour, minute }
    }
  }

  return null
}

export function jalaliToKey(jy: number, jm: number, jd: number): number {
  return jy * 10000 + jm * 100 + jd
}

export function shiftJalaliDays(j: JalaliDate, deltaDays: number): JalaliDate {
  return d2j(j2d(j.jy, j.jm, j.jd) + deltaDays)
}

export function enumerateIsoRange(fromIso: string, toIso: string, maxDays = 31): string[] {
  const m1 = String(fromIso || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  const m2 = String(toIso || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m1) return []
  if (!m2) return [fromIso]
  let startJdn = g2d(Number(m1[1]), Number(m1[2]), Number(m1[3]))
  let endJdn = g2d(Number(m2[1]), Number(m2[2]), Number(m2[3]))
  if (startJdn > endJdn) {
    const tmp = startJdn
    startJdn = endJdn
    endJdn = tmp
  }
  const count = Math.min(maxDays, endJdn - startJdn + 1)
  const out: string[] = []
  for (let i = 0; i < count; i += 1) {
    const g = d2g(startJdn + i)
    out.push(`${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}`)
  }
  return out
}

export function parseDateRangeString(
  value: string,
): { start: ReturnType<typeof parseDateStringToJalali>; end: ReturnType<typeof parseDateStringToJalali> } {
  const raw = (value || '').trim()
  if (!raw) return { start: null, end: null }
  const parts = raw.split(/\s+(?:تا|الی)\s+|\.\.|\s+-\s+(?=\d|[۰-۹])/)
  if (parts.length >= 2) {
    return {
      start: parseDateStringToJalali(parts[0]),
      end: parseDateStringToJalali(parts[1]),
    }
  }
  return { start: parseDateStringToJalali(raw), end: null }
}

export const JALALI_WEEKDAYS_LONG = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
  'شنبه',
] as const

/**
 * Formats a Date into deterministic pure-RTL Persian Jalali string.
 * Examples:
 *   withWeekday: true  -> 'یکشنبه، ۸ آذر ۱۴۰۵'
 *   withWeekday: false -> '۸ آذر ۱۴۰۵'
 */
export function formatJalaliRtlDate(
  date: Date,
  options?: { withWeekday?: boolean; useIranTz?: boolean },
): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '—'
  let gy: number
  let gm: number
  let gd: number
  let weekdayIdx: number
  if (options?.useIranTz) {
    // Shift UTC timestamp by +03:30 (210 minutes) for Iran Standard Time
    const iranDate = new Date(date.getTime() + 210 * 60 * 1000)
    gy = iranDate.getUTCFullYear()
    gm = iranDate.getUTCMonth() + 1
    gd = iranDate.getUTCDate()
    weekdayIdx = iranDate.getUTCDay()
  } else {
    gy = date.getFullYear()
    gm = date.getMonth() + 1
    gd = date.getDate()
    weekdayIdx = date.getDay()
  }
  const j = gregorianToJalali(gy, gm, gd)
  const datePart = `${toPersianDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${toPersianDigits(j.jy)}`
  if (options?.withWeekday) {
    return `${JALALI_WEEKDAYS_LONG[weekdayIdx]}، ${datePart}`
  }
  return datePart
}
