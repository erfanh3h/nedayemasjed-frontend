export interface DailyDhikrItem {
  /** 0 = Saturday (شنبه) ... 6 = Friday (جمعه) */
  dayIndex: number
  /** JS Date.getDay(): 0 = Sunday ... 6 = Saturday */
  jsDay: number
  dayName: string
  arabic: string
  translation: string
  count: number
}

export const WEEKLY_DHIKRS: DailyDhikrItem[] = [
  {
    dayIndex: 0,
    jsDay: 6,
    dayName: 'شنبه',
    arabic: 'یَا رَبَّ الْعَالَمِینَ',
    translation: 'ای پروردگار جهانیان',
    count: 100,
  },
  {
    dayIndex: 1,
    jsDay: 0,
    dayName: 'یکشنبه',
    arabic: 'یَا ذَا الْجَلَالِ وَ الْإِکْرَامِ',
    translation: 'ای صاحب جلال و بزرگواری',
    count: 100,
  },
  {
    dayIndex: 2,
    jsDay: 1,
    dayName: 'دوشنبه',
    arabic: 'یَا قَاضِیَ الْحَاجَاتِ',
    translation: 'ای برآورنده حاجت‌ها',
    count: 100,
  },
  {
    dayIndex: 3,
    jsDay: 2,
    dayName: 'سه‌شنبه',
    arabic: 'یَا أَرْحَمَ الرَّاحِمِینَ',
    translation: 'ای مهربان‌ترین مهربانان',
    count: 100,
  },
  {
    dayIndex: 4,
    jsDay: 3,
    dayName: 'چهارشنبه',
    arabic: 'یَا حَیُّ یَا قَیُّومُ',
    translation: 'ای زنده و پاینده',
    count: 100,
  },
  {
    dayIndex: 5,
    jsDay: 4,
    dayName: 'پنجشنبه',
    arabic: 'لَا إِلٰهَ إِلَّا اللَّهُ الْمَلِکُ الْحَقُّ الْمُبِینُ',
    translation: 'معبودی جز خدای یکتا که فرمانروای حق و آشکار است، نیست',
    count: 100,
  },
  {
    dayIndex: 6,
    jsDay: 5,
    dayName: 'جمعه',
    arabic: 'اللَّهُمَّ صَلِّ عَلَی مُحَمَّدٍ وَ آلِ مُحَمَّدٍ وَ عَجِّلْ فَرَجَهُمْ',
    translation: 'خدایا بر محمد و آل محمد درود فرست و در فرج ایشان تعجیل نما',
    count: 100,
  },
]

const WEEKDAY_SHORT_TO_INDEX: Record<string, number> = {
  Sat: 0,
  Sun: 1,
  Mon: 2,
  Tue: 3,
  Wed: 4,
  Thu: 5,
  Fri: 6,
}

export function getDhikrForJsDay(jsDay: number): DailyDhikrItem {
  const found = WEEKLY_DHIKRS.find((d) => d.jsDay === jsDay)
  return found || WEEKLY_DHIKRS[0]
}

export function getTodayDhikr(date: Date = new Date()): DailyDhikrItem {
  try {
    const shortWd = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Tehran',
      weekday: 'short',
    }).format(date)
    const idx = WEEKDAY_SHORT_TO_INDEX[shortWd]
    if (idx !== undefined) return WEEKLY_DHIKRS[idx]
  } catch {
    // fallback to local weekday
  }
  return getDhikrForJsDay(date.getDay())
}
