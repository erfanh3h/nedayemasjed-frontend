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
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

export function postCategoryLabel(cat: string): string {
  const map: Record<string, string> = {
    news: 'اخبار',
    announcement: 'اطلاعیه',
    speech: 'سخنرانی',
    cultural: 'فرهنگی',
    eitaa: 'بازنشر ایتا',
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
  }
  return map[cat] || cat
}

export function resolveMediaUrl(url?: string): string {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')
  return base ? `${base}${url}` : url
}
