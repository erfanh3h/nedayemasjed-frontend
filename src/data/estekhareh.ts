export type EstekharehLevel = 'very_good' | 'good' | 'neutral' | 'bad' | 'very_bad'

export interface EstekharehEntry {
  page: number
  juz: number
  surahNumber: number
  surah: string
  surahAr: string
  ayah: number
  arabic: string
  translation: string
  result: string
  level: EstekharehLevel
  general: string
  marriage: string
  business: string
}

export const ESTEKHAREH_TOTAL_PAGES = 302

export const ESTEKHAREH_STEPS = [
  {
    step: 1,
    title: 'مشورت و تدبر پیش از استخاره',
    text: 'استخاره مخصوص مواردی است که پس از تحقیق، مشورت با اهل فن و اندیشه، همچنان در انجام یا ترک کار تردید داشته باشید.',
  },
  {
    step: 2,
    title: 'طهارت، حضور قلب و نیت مشخص',
    text: 'با وضو و آرامش قلبی، نیت دقیق و مشخص خود را در ذهن بیاورید و از تعدد استخاره برای یک موضوع پرهیز کنید.',
  },
  {
    step: 3,
    title: 'قرائت سوره حمد، اخلاص و ۳ صلوات',
    text: 'پیش از فشردن دکمه استخاره، یک مرتبه سوره حمد، سه مرتبه سوره توحید و سه صلوات بر محمد و آل محمد (ص) بفرستید.',
  },
]

export const ESTEKHAREH_DUA = {
  arabic: 'أَسْتَخِيرُ اللَّهَ بِرَحْمَتِهِ خِيَرَةً فِي عَافِيَةٍ، اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ وَاخْتَرْ لِي مَا فِيهِ خَيْرُ دِينِي وَدُنْيَايَ.',
  persian: 'از خداوند به رحمتش طلب خیر همراه با عافیت می‌کنم؛ خدایا بر محمد و آل محمد درود فرست و آنچه خیر دین و دنیای من در آن است برایم برگزین.',
}

let cachedPagesPromise: Promise<EstekharehEntry[]> | null = null

export function loadEstekharehPages(): Promise<EstekharehEntry[]> {
  if (!cachedPagesPromise) {
    cachedPagesPromise = import('./estekharehData.json').then(
      (mod) => (mod.default || mod) as EstekharehEntry[],
    )
  }
  return cachedPagesPromise
}

export async function pickRandomEstekharehAsync(): Promise<EstekharehEntry> {
  const list = await loadEstekharehPages()
  let idx = 0
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1)
    crypto.getRandomValues(arr)
    idx = arr[0] % list.length
  } else {
    idx = Math.floor(Math.random() * list.length)
  }
  return list[idx]
}

export async function getEstekharehByPageAsync(page: number): Promise<EstekharehEntry | undefined> {
  const list = await loadEstekharehPages()
  // Odd pages 1..603; if user passes an even page (e.g. 298), snap to matching right-hand odd page (297)
  const normalized = page % 2 === 0 ? Math.max(1, page - 1) : page
  return list.find((item) => item.page === normalized)
}

export function toFaNum(n: number | string): string {
  const digits = '۰۱۲۳۴۵۶۷۸۹'
  return String(n).replace(/\d/g, (d) => digits[Number(d)])
}

export function buildEstekharehShareText(entry: EstekharehEntry, niyyat: string, shareUrl: string): string {
  const lines: string[] = [
    'استخاره با قرآن کریم — ندای مسجد (مسجد امام سجاد علیه السلام)',
    `نتیجه استخاره: ${entry.result}`,
    `سوره ${entry.surah} — آیه ${toFaNum(entry.ayah)} | صفحه ${toFaNum(entry.page)} | جزء ${toFaNum(entry.juz)}`,
  ]
  if (niyyat.trim()) {
    lines.push(`نیت: ${niyyat.trim()}`)
  }
  lines.push(
    '',
    `آیه شریفه: ${entry.arabic}`,
    `ترجمه: ${entry.translation}`,
    '',
    `نتیجه کلی: ${entry.general}`,
    `نتیجه ازدواج: ${entry.marriage}`,
    `نتیجه معامله و کار: ${entry.business}`,
    '',
    `مشاهده مستقیم نتیجه: ${shareUrl}`,
  )
  return lines.join('\n')
}
