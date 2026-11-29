export interface IranProvince {
  id: string
  name: string
  lat: number
  lon: number
}

export interface CalculatedPrayerTimes {
  province: IranProvince
  jalaliDate: string
  fajr: string
  sunrise: string
  dhuhr: string
  asr: string
  maghrib: string
  isha: string
  midnight: string
  nextPrayerLabel: string
  nextPrayerCountdown: string
}

export const IRAN_PROVINCES: IranProvince[] = [
  { id: 'qom', name: 'قم', lat: 34.6416, lon: 50.8746 },
  { id: 'tehran', name: 'تهران', lat: 35.6892, lon: 51.3890 },
  { id: 'mashhad', name: 'خراسان رضوی (مشهد)', lat: 36.2605, lon: 59.6168 },
  { id: 'isfahan', name: 'اصفهان', lat: 32.6539, lon: 51.6660 },
  { id: 'shiraz', name: 'فارس (شیراز)', lat: 29.5918, lon: 52.5837 },
  { id: 'tabriz', name: 'آذربایجان شرقی (تبریز)', lat: 38.0962, lon: 46.2738 },
  { id: 'ahvaz', name: 'خوزستان (اهواز)', lat: 31.3183, lon: 48.6706 },
  { id: 'kerman', name: 'کرمان', lat: 30.2839, lon: 57.0834 },
  { id: 'yazd', name: 'یزد', lat: 31.8974, lon: 54.3569 },
  { id: 'rasht', name: 'گیلان (رشت)', lat: 37.2808, lon: 49.5832 },
  { id: 'sari', name: 'مازندران (ساری)', lat: 36.5633, lon: 53.0601 },
  { id: 'urmia', name: 'آذربایجان غربی (ارومیه)', lat: 37.5527, lon: 45.0761 },
  { id: 'kermanshah', name: 'کرمانشاه', lat: 34.3142, lon: 47.0650 },
  { id: 'hamedan', name: 'همدان', lat: 34.7989, lon: 48.5150 },
  { id: 'arak', name: 'مرکزی (اراک)', lat: 34.0954, lon: 49.7013 },
  { id: 'qazvin', name: 'قزوین', lat: 36.2797, lon: 50.0049 },
  { id: 'zanjan', name: 'زنجان', lat: 36.6736, lon: 48.4787 },
  { id: 'ardabil', name: 'اردبیل', lat: 38.2498, lon: 48.2933 },
  { id: 'sanandaj', name: 'کردستان (سنندج)', lat: 35.3219, lon: 46.9862 },
  { id: 'khorramabad', name: 'لرستان (خرم‌آباد)', lat: 33.4878, lon: 48.3558 },
  { id: 'bushehr', name: 'بوشهر', lat: 28.9234, lon: 50.8203 },
  { id: 'bandarabbas', name: 'هرمزگان (بندرعباس)', lat: 27.1865, lon: 56.2808 },
  { id: 'zahedan', name: 'سیستان و بلوچستان (زاهدان)', lat: 29.4963, lon: 60.8629 },
  { id: 'gorgan', name: 'گلستان (گرگان)', lat: 36.8456, lon: 54.4393 },
  { id: 'semnan', name: 'سمنان', lat: 35.5769, lon: 53.3921 },
  { id: 'shahrekord', name: 'چهارمحال و بختیاری (شهرکرد)', lat: 32.3256, lon: 50.8644 },
  { id: 'yasuj', name: 'کهگیلویه و بویراحمد (یاسوج)', lat: 30.6684, lon: 51.5879 },
  { id: 'ilam', name: 'ایلام', lat: 33.6374, lon: 46.4227 },
  { id: 'karaj', name: 'البرز (کرج)', lat: 35.8400, lon: 50.9391 },
  { id: 'bojnurd', name: 'خراسان شمالی (بجنورد)', lat: 37.4747, lon: 57.3290 },
  { id: 'birjand', name: 'خراسان جنوبی (بیرجند)', lat: 32.8663, lon: 59.2211 },
]

const DEG2RAD = Math.PI / 180
const RAD2DEG = 180 / Math.PI

function fixAngle(a: number): number {
  a = a - 360 * Math.floor(a / 360)
  return a < 0 ? a + 360 : a
}

function fixHour(a: number): number {
  a = a - 24 * Math.floor(a / 24)
  return a < 0 ? a + 24 : a
}

function julianDate(year: number, month: number, day: number): number {
  if (month <= 2) {
    year -= 1
    month += 12
  }
  const A = Math.floor(year / 100)
  const B = 2 - A + Math.floor(A / 4)
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5
}

function sunPosition(jd: number): { decl: number; eqt: number } {
  const D = jd - 2451545.0
  const g = fixAngle(357.529 + 0.98560028 * D)
  const q = fixAngle(280.459 + 0.98564736 * D)
  const L = fixAngle(q + 1.915 * Math.sin(g * DEG2RAD) + 0.020 * Math.sin(2 * g * DEG2RAD))
  const e = 23.439 - 0.00000036 * D
  const RA = (Math.atan2(Math.cos(e * DEG2RAD) * Math.sin(L * DEG2RAD), Math.cos(L * DEG2RAD)) * RAD2DEG) / 15
  const eqt = q / 15 - fixHour(RA)
  const decl = Math.asin(Math.sin(e * DEG2RAD) * Math.sin(L * DEG2RAD)) * RAD2DEG
  return { decl, eqt }
}

function sunAngleTime(jd: number, lat: number, angle: number, ccw: boolean): number {
  const { decl, eqt } = sunPosition(jd)
  const noon = fixHour(12 - eqt)
  const num = -Math.sin(angle * DEG2RAD) - Math.sin(decl * DEG2RAD) * Math.sin(lat * DEG2RAD)
  const den = Math.cos(decl * DEG2RAD) * Math.cos(lat * DEG2RAD)
  const ratio = Math.max(-1, Math.min(1, num / den))
  const t = (Math.acos(ratio) * RAD2DEG) / 15
  return noon + (ccw ? -t : t)
}

function asrTime(jd: number, lat: number, factor = 1): number {
  const { decl, eqt } = sunPosition(jd)
  const noon = fixHour(12 - eqt)
  const angle = -Math.atan(1 / (factor + Math.tan(Math.abs(lat - decl) * DEG2RAD))) * RAD2DEG
  const num = -Math.sin(angle * DEG2RAD) - Math.sin(decl * DEG2RAD) * Math.sin(lat * DEG2RAD)
  const den = Math.cos(decl * DEG2RAD) * Math.cos(lat * DEG2RAD)
  const ratio = Math.max(-1, Math.min(1, num / den))
  const t = (Math.acos(ratio) * RAD2DEG) / 15
  return noon + t
}

function formatTimeFa(hoursFloat: number): string {
  const hNorm = fixHour(hoursFloat + 0.5 / 60)
  const hh = Math.floor(hNorm)
  const mm = Math.floor((hNorm - hh) * 60)
  const padded = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
  return padded.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
}

/**
 * Compute real Tehran/Jafari standard prayer times for any Iranian province.
 * Parameters match Institute of Geophysics, University of Tehran:
 * Fajr = 17.7 deg, Sunrise = 0.833 deg, Maghrib = 4.5 deg, Isha = 14.0 deg, Iran TZ = +3.5.
 */
export function calculateIranPrayerTimes(provinceId = 'qom', date = new Date()): CalculatedPrayerTimes {
  const province = IRAN_PROVINCES.find((p) => p.id === provinceId) || IRAN_PROVINCES[0]
  const tzOffset = 3.5 // Iran Standard Time (UTC+03:30)
  const jdBase = julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) - province.lon / (15 * 24)

  const shift = tzOffset - province.lon / 15
  const fajr = sunAngleTime(jdBase + 5 / 24, province.lat, 17.7, true) + shift
  const sunrise = sunAngleTime(jdBase + 6 / 24, province.lat, 0.833, true) + shift
  const dhuhr = fixHour(12 - sunPosition(jdBase + 12 / 24).eqt) + shift + 1 / 60 // +1 min safety
  const asr = asrTime(jdBase + 15 / 24, province.lat, 1) + shift
  const sunset = sunAngleTime(jdBase + 18 / 24, province.lat, 0.833, false) + shift
  const maghrib = sunAngleTime(jdBase + 18 / 24, province.lat, 4.5, false) + shift
  const isha = sunAngleTime(jdBase + 19 / 24, province.lat, 14.0, false) + shift
  const midnight = sunrise + fixHour(fajr - sunrise + 24) / 2 // Jafari midnight (midpoint sunset-fajr) -> use sunset to fajr:
  const jafariMidnight = sunset + fixHour(fajr - sunset) / 2
  void midnight

  const jalaliDate = new Intl.DateTimeFormat('fa-IR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)

  // Compute remaining time until next Adhan (using Iran UTC+3:30 wall clock)
  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes()
  const iranMinutes = (utcMinutes + 210) % (24 * 60)
  const schedule = [
    { label: 'اذان صبح', mins: Math.round(fixHour(fajr) * 60) },
    { label: 'اذان ظهر', mins: Math.round(fixHour(dhuhr) * 60) },
    { label: 'اذان مغرب', mins: Math.round(fixHour(maghrib) * 60) },
  ]
  let nextItem = schedule.find((s) => s.mins > iranMinutes)
  let diffMins = nextItem ? nextItem.mins - iranMinutes : 24 * 60 - iranMinutes + schedule[0].mins
  if (!nextItem) nextItem = schedule[0]
  const remH = Math.floor(diffMins / 60)
  const remM = diffMins % 60
  const nextPrayerCountdown = `${remH} ساعت و ${remM} دقیقه`.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])

  return {
    province,
    jalaliDate,
    fajr: formatTimeFa(fajr),
    sunrise: formatTimeFa(sunrise),
    dhuhr: formatTimeFa(dhuhr),
    asr: formatTimeFa(asr),
    maghrib: formatTimeFa(maghrib),
    isha: formatTimeFa(isha),
    midnight: formatTimeFa(jafariMidnight),
    nextPrayerLabel: nextItem.label,
    nextPrayerCountdown,
  }
}
