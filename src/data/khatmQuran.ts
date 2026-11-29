/**
 * Complete 30-Juz Quran Completion (ختم قرآن) map, etiquette, hadiths, and Khatm Dua.
 */

export interface QuranJuzItem {
  juz: number
  title: string
  startSurah: number
  rangeLabel: string
  pagesApprox: number
}

export const QURAN_JUZ_LIST: QuranJuzItem[] = [
  { juz: 1, title: 'جزء اول', startSurah: 1, rangeLabel: 'فاتحه ۱ تا بقره ۱۴۱', pagesApprox: 20 },
  { juz: 2, title: 'جزء دوم', startSurah: 2, rangeLabel: 'بقره ۱۴۲ تا بقره ۲۵۲', pagesApprox: 20 },
  { juz: 3, title: 'جزء سوم', startSurah: 2, rangeLabel: 'بقره ۲۵۳ تا آل‌عمران ۹۲', pagesApprox: 20 },
  { juz: 4, title: 'جزء چهارم', startSurah: 3, rangeLabel: 'آل‌عمران ۹۳ تا نساء ۲۳', pagesApprox: 20 },
  { juz: 5, title: 'جزء پنجم', startSurah: 4, rangeLabel: 'نساء ۲۴ تا نساء ۱۴۷', pagesApprox: 20 },
  { juz: 6, title: 'جزء ششم', startSurah: 4, rangeLabel: 'نساء ۱۴۸ تا مائده ۸۱', pagesApprox: 20 },
  { juz: 7, title: 'جزء هفتم', startSurah: 5, rangeLabel: 'مائده ۸۲ تا انعام ۱۱۰', pagesApprox: 20 },
  { juz: 8, title: 'جزء هشتم', startSurah: 6, rangeLabel: 'انعام ۱۱۱ تا اعراف ۸۷', pagesApprox: 20 },
  { juz: 9, title: 'جزء نهم', startSurah: 7, rangeLabel: 'اعراف ۸۸ تا انفال ۴۰', pagesApprox: 20 },
  { juz: 10, title: 'جزء دهم', startSurah: 8, rangeLabel: 'انفال ۴۱ تا توبه ۹۲', pagesApprox: 20 },
  { juz: 11, title: 'جزء یازدهم', startSurah: 9, rangeLabel: 'توبه ۹۳ تا هود ۵', pagesApprox: 20 },
  { juz: 12, title: 'جزء دوازدهم', startSurah: 11, rangeLabel: 'هود ۶ تا یوسف ۵۲', pagesApprox: 20 },
  { juz: 13, title: 'جزء سیزدهم', startSurah: 12, rangeLabel: 'یوسف ۵۳ تا ابراهیم ۵۲', pagesApprox: 20 },
  { juz: 14, title: 'جزء چهاردهم', startSurah: 15, rangeLabel: 'حجر ۱ تا نحل ۱۲۸', pagesApprox: 20 },
  { juz: 15, title: 'جزء پانزدهم', startSurah: 17, rangeLabel: 'اسراء ۱ تا کهف ۷۴', pagesApprox: 20 },
  { juz: 16, title: 'جزء شانزدهم', startSurah: 18, rangeLabel: 'کهف ۷۵ تا طه ۱۳۵', pagesApprox: 20 },
  { juz: 17, title: 'جزء هفدهم', startSurah: 21, rangeLabel: 'انبیاء ۱ تا حج ۷۸', pagesApprox: 20 },
  { juz: 18, title: 'جزء هجدهم', startSurah: 23, rangeLabel: 'مؤمنون ۱ تا فرقان ۲۰', pagesApprox: 20 },
  { juz: 19, title: 'جزء نوزدهم', startSurah: 25, rangeLabel: 'فرقان ۲۱ تا نمل ۵۵', pagesApprox: 20 },
  { juz: 20, title: 'جزء بیستم', startSurah: 27, rangeLabel: 'نمل ۵۶ تا عنکبوت ۴۵', pagesApprox: 20 },
  { juz: 21, title: 'جزء بیست و یکم', startSurah: 29, rangeLabel: 'عنکبوت ۴۶ تا احزاب ۳۰', pagesApprox: 20 },
  { juz: 22, title: 'جزء بیست و دوم', startSurah: 33, rangeLabel: 'احزاب ۳۱ تا یس ۲۷', pagesApprox: 20 },
  { juz: 23, title: 'جزء بیست و سوم', startSurah: 36, rangeLabel: 'یس ۲۸ تا زمر ۳۱', pagesApprox: 20 },
  { juz: 24, title: 'جزء بیست و چهارم', startSurah: 39, rangeLabel: 'زمر ۳۲ تا فصلت ۴۶', pagesApprox: 20 },
  { juz: 25, title: 'جزء بیست و پنجم', startSurah: 41, rangeLabel: 'فصلت ۴۷ تا جاثیه ۳۷', pagesApprox: 20 },
  { juz: 26, title: 'جزء بیست و ششم', startSurah: 46, rangeLabel: 'احقاف ۱ تا ذاریات ۳۰', pagesApprox: 20 },
  { juz: 27, title: 'جزء بیست و هفتم', startSurah: 51, rangeLabel: 'ذاریات ۳۱ تا حدید ۲۹', pagesApprox: 20 },
  { juz: 28, title: 'جزء بیست و هشتم', startSurah: 58, rangeLabel: 'مجادله ۱ تا تحریم ۱۲', pagesApprox: 20 },
  { juz: 29, title: 'جزء بیست و نهم', startSurah: 67, rangeLabel: 'ملک ۱ تا مرسلات ۵۰', pagesApprox: 20 },
  { juz: 30, title: 'جزء سی‌ام', startSurah: 78, rangeLabel: 'نبأ ۱ تا ناس ۶', pagesApprox: 24 },
]

export const KHATM_ETIQUETTE = [
  {
    title: 'طهارت و رو به قبله نشستن',
    text: 'با وضو، آرامش قلبی و رو به قبله آغاز کنید و پیش از تلاوت، «أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ» بگویید.',
  },
  {
    title: 'نیت خالص و هدیه ثواب ختم',
    text: 'می‌توانید ثواب ختم قرآن را به ساحت مقدس حضرت ولی‌عصر (عج)، ارواح طیبه شهدا، والدین و درگذشتگان مسجد هدیه نمایید.',
  },
  {
    title: 'تلاوت با ترتیل و تدبر',
    text: 'تلاوت آرام همراه با درک ترجمه و اندیشه در آیات، بر شتابزدگی در پایان رساندن صفحات برتری دارد.',
  },
  {
    title: 'تکبیر در سوره‌های پایانی و قرائت دعای ختم',
    text: 'سنت نیکوست پس از اتمام سوره ناس، سوره حمد و پنج آیه اول بقره را تلاوت کرده و دعای ختم قرآن را بخوانید.',
  },
]

export const KHATM_HADITHS = [
  {
    text: 'هر کس یک بار قرآن را ختم کند، دعایی مستجاب نزد خداوند خواهد داشت.',
    source: 'پیامبر اکرم (ص) — وسائل‌الشیعه',
  },
  {
    text: 'خانه‌ای که در آن قرآن تلاوت شود و یاد خدا در آن زنده باشد، برکتش فراوان می‌شود و فرشتگان در آن حضور می‌یابند.',
    source: 'امام صادق (ع) — اصول کافی',
  },
]

export const KHATM_DUA_VERSES = [
  {
    id: 1,
    arabic: 'اللَّهُمَّ اشْرَحْ بِالْقُرْآنِ صَدْرِي، وَاسْتَعْمِلْ بِالْقُرْآنِ بَدَنِي، وَنَوِّرْ بِالْقُرْآنِ بَصَرِي، وَأَطْلِقْ بِالْقُرْآنِ لِسَانِي.',
    persian: 'خدایا! به برکت قرآن سینه‌ام را گشاده ساز، تنم را در طاعتت به کار گیر، دیده‌ام را به قرآن نورانی کن و زبانم را به حق گویا فرما.',
  },
  {
    id: 2,
    arabic: 'وَأَعِنِّي عَلَيْهِ مَا أَبْقَيْتَنِي، فَإِنَّهُ لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِكَ، اللَّهُمَّ اجْعَلِ الْقُرْآنَ لَنَا فِي الدُّنْيَا قَرِيناً، وَفِي الْقَبْرِ مُونِساً، وَفِي الْقِيَامَةِ شَفِيعاً.',
    persian: 'و تا زنده هستم مرا بر عمل به آن یاری فرما که هیچ نیرو و توانی جز به تو نیست؛ خدایا قرآن را در دنیا همنشین ما، در قبر مونس ما و در قیامت شفیع ما قرار ده.',
  },
  {
    id: 3,
    arabic: 'اللَّهُمَّ ارْحَمْنِي بِالْقُرْآنِ، وَاجْعَلْهُ لِي إِمَاماً وَنُوراً وَهُدًى وَرَحْمَةً، وَتَقَبَّلْ مِنَّا هَذَا الْخَتْمَ بِفَضْلِكَ وَكَرَمِكَ يَا أَرْحَمَ الرَّاحِمِينَ.',
    persian: 'بارالها! به حق قرآن بر من رحم آور و آن را برای من پیشوا، نور، هدایت و رحمت قرار ده و این ختم قرآن را به فضل و کرمت از ما بپذیر ای مهربان‌ترین مهربانان.',
  },
]
