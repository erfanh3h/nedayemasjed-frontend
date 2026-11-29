import { formatJalaliRtlDate } from './jalali'

export function formatToman(amount: number): string {
  return `${new Intl.NumberFormat('fa-IR').format(amount || 0)} تومان`
}

export function formatNumberFa(num: number): string {
  return new Intl.NumberFormat('fa-IR').format(num || 0)
}

export function formatJalaliDate(iso?: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return formatJalaliRtlDate(date, { withWeekday: false })
}

export function postCategoryLabel(cat: string): string {
  const map: Record<string, string> = {
    news: 'اخبار',
    announcement: 'اطلاعیه',
    speech: 'سخنرانی',
    cultural: 'فرهنگی',
    eitaa: 'بازنشر ایتا',
    quran: 'قرآنی و معارف',
    youth: 'نوجوانان',
    basij: 'بسیج',
    charity: 'خیریه و مواسات',
    report: 'گزارش تصویری',
  }
  return map[cat] || cat
}

export function eventCategoryLabel(cat: string): string {
  const map: Record<string, string> = {
    ceremony: 'مراسم مذهبی',
    class: 'دوره آموزشی',
    volunteer: 'خادمی و جهادی',
    conference: 'نشست و همایش',
    camp: 'اردو',
    youth: 'نوجوانان',
    basij: 'بسیج',
    quran: 'قرآنی و دعا',
    charity: 'خیریه و مواسات',
    sports: 'ورزشی و سلامت',
  }
  return map[cat] || cat
}

export function mediaTypeLabel(type: string): string {
  const map: Record<string, string> = {
    image: 'تصویر',
    audio: 'صوت',
    video: 'ویدئو',
    document: 'سند / PDF',
  }
  return map[type] || 'سایر'
}

export function mediaCategoryLabel(cat: string): string {
  const map: Record<string, string> = {
    general: 'عمومی',
    gallery: 'گالری تصاویر',
    speech: 'سخنرانی و صوت',
    banner: 'بنر و پوستر',
    document: 'سند و جزوه',
    quran: 'تلاوت و قرآنی',
    maddahi: 'مداحی و روضه',
    youth: 'نوجوانان',
    basij: 'بسیج',
    video_report: 'گزارش ویدئویی',
  }
  return map[cat] || cat || 'عمومی'
}

export function resolveMediaUrl(url?: string): string {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')
  return base ? `${base}${url}` : url
}
