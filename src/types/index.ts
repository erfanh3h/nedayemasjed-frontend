export interface NavLinkItem {
  id: string
  label: string
  path: string
  visible: boolean
  open_new_tab: boolean
  order: number
}

export interface HomeSectionItem {
  id: string
  type:
    | 'hero'
    | 'announcement'
    | 'prayer_times'
    | 'quick_donations'
    | 'upcoming_events'
    | 'latest_news'
    | 'mosque_figures'
    | 'hadith_daily'
    | 'media_showcase'
    | 'zikr_counter'
    | 'qa_highlights'
    | 'custom_banner'
  title: string
  subtitle: string
  enabled: boolean
  order: number
  limit: number
}

export interface CampaignCategoryItem {
  id: string
  label: string
  order: number
}

export interface HeaderHighlightItem {
  id: string
  title: string
  url: string
  badge: string
  kind?: 'event' | 'post' | 'campaign' | 'custom'
  start_at?: string
}

export interface SiteSettings {
  site_name: string
  site_subtitle: string
  seo_description: string
  logo_url: string
  favicon_url: string
  theme: {
    primary_color: string
    accent_color: string
    default_mode: 'light' | 'dark'
    hero_title: string
    hero_subtitle: string
    hero_image_url: string
    hero_cta_text: string
    hero_cta_link: string
    secondary_cta_text: string
    secondary_cta_link: string
    announcement_enabled: boolean
    announcement_text: string
    announcement_link: string
  }
  contact: {
    address: string
    phone: string
    mobile: string
    email: string
    eitaa_id: string
    eitaa_channel_url: string
    footer_text: string
  }
  prayer_times: {
    city: string
    fajr: string
    sunrise: string
    dhuhr: string
    asr: string
    maghrib: string
    isha: string
    note: string
  }
  features: {
    allow_guest_donations: boolean
    allow_guest_event_registration: boolean
    allow_guest_submissions: boolean
    enable_user_registration: boolean
    enable_otp_login: boolean
    enable_direct_gateway: boolean
    direct_gateway_note: string
    active_payment_gateway: 'sandbox' | 'zarinpal' | 'zibal'
    enable_card_transfer: boolean
    card_number: string
    card_holder_name: string
    zikr_enabled: boolean
    zikr_title: string
    zikr_phrase: string
    zikr_goal: number
    quran_enabled: boolean
    quran_translation: 'fa.makarem'
    quran_default_surah: number
    quran_show_audio: boolean
    youth_enabled: boolean
    youth_title: string
    youth_subtitle: string
    youth_age_range: string
    basij_enabled: boolean
    basij_title: string
    basij_subtitle: string
  }
  navigation_links: NavLinkItem[]
  home_sections: HomeSectionItem[]
  campaign_categories: CampaignCategoryItem[]
  youth_join_fields?: CustomFieldSchema[]
  basij_join_fields?: CustomFieldSchema[]
  resolved_header_highlights?: HeaderHighlightItem[]
  custom_css: string
}

export interface PublicUser {
  id: string
  full_name: string
  mobile: string
  email?: string | null
  role: string
  is_youth_member?: boolean
  is_basij_member?: boolean
  youth_track?: string | null
  basij_unit?: string | null
  youth_form_answers?: Record<string, string>
  basij_form_answers?: Record<string, string>
  is_active: boolean
  created_at: string
}

export interface PostAttachment {
  id: string
  url: string
  title: string
  original_filename: string
  file_type: 'image' | 'audio' | 'video' | 'document' | 'file'
  mime_type: string
  size_bytes: number
  caption?: string
}

export type PostCategory = string

export interface PostItem {
  id: string
  title: string
  slug: string
  summary: string
  content: string
  category: PostCategory
  cover_image_url: string
  attachments?: PostAttachment[]
  tags: string[]
  eitaa_message_url: string
  is_pinned: boolean
  is_published: boolean
  views_count: number
  created_at: string
}

export interface CustomFieldSchema {
  name: string
  label: string
  field_type: 'text' | 'number' | 'date' | 'date_range' | 'select' | 'checkbox' | 'textarea' | 'file' | 'image'
  required: boolean
  options: string[]
  placeholder: string
}

export type EventCategory = string
export type EventType = 'registration' | 'poll'

export interface PollOptionSchema {
  id: string
  text: string
}

export interface PollOptionResult {
  id: string
  text: string
  votes_count: number | null
  percentage: number | null
}

export interface EventItem {
  id: string
  title: string
  slug: string
  summary: string
  description: string
  event_type?: EventType
  category: EventCategory
  location: string
  start_at: string
  end_at: string
  registration_deadline?: string
  is_registration_expired?: boolean
  capacity: number
  registered_count: number
  requires_auth: boolean
  is_paid: boolean
  price_toman: number
  action_label: string
  cover_image_url: string
  tags?: string[]
  custom_fields: CustomFieldSchema[]
  poll_question?: string
  poll_options?: PollOptionSchema[]
  poll_allow_multiple?: boolean
  poll_show_results?: boolean
  poll_total_votes?: number
  poll_results?: PollOptionResult[]
  user_voted_option_ids?: string[]
  status: 'published' | 'draft' | 'closed'
  is_featured: boolean
  created_at: string
}

export interface CampaignItem {
  id: string
  title: string
  slug: string
  description: string
  category: string
  cover_image_url: string
  goal_amount_toman: number
  is_unlimited?: boolean
  collected_amount_toman: number
  reserved_amount_toman?: number
  remaining_amount_toman?: number | null
  is_completed?: boolean
  preset_amounts: number[]
  allow_guest: boolean
  is_active: boolean
  is_featured: boolean
  tags?: string[]
}

export interface MediaItem {
  id: string
  title: string
  url: string
  media_type: 'image' | 'audio' | 'video' | 'document'
  category: string
  description: string
  tags?: string[]
  size_bytes: number
  created_at: string
}

export interface PaymentItem {
  id: string
  tracking_code: string
  authority: string
  ref_id: string | null
  gateway: string
  payment_method?: string
  purpose: 'donation' | 'event'
  target_id: string
  target_title: string
  amount_toman: number
  actor_type: 'user' | 'guest'
  full_name: string
  mobile: string
  receipt_image_url?: string
  verification_mode?: string
  status: 'pending' | 'pending_review' | 'paid' | 'failed'
  created_at: string
  verified_at: string | null
}

export interface FaqItem {
  id: string
  question: string
  answer: string
  category: string
  tags?: string[]
  asked_by?: string | null
  show_asker_name?: boolean
  created_at: string
}

export interface EventRegistrationItem {
  id: string
  tracking_code: string
  event_id: string
  event_title: string
  event_slug: string
  actor_type: 'user' | 'guest'
  full_name: string
  mobile: string
  status: string
  is_paid: boolean
  amount_toman: number
  created_at: string
}

export interface MosqueFigureItem {
  id: string
  full_name: string
  role_title: string
  bio: string
  photo_url: string
  phone: string
  mobile: string
  eitaa_id: string
  office_hours: string
}

export interface YouthProgramItem {
  id: string
  title: string
  category: string
  description: string
  event_date?: string
  schedule: string
  mentor_name: string
  badge: string
  cover_image_url: string
  action_label: string
  action_url: string
  linked_event_slug?: string
  tags?: string[]
}

export interface BasijProgramItem {
  id: string
  title: string
  category: string
  description: string
  event_date?: string
  schedule: string
  coordinator_name: string
  badge: string
  cover_image_url: string
  action_label: string
  action_url: string
  linked_event_slug?: string
  tags?: string[]
}

export interface ProgramEnrollmentItem {
  id: string
  tracking_code: string
  kind: 'youth' | 'basij'
  program_id: string
  program_title: string
  actor_type: 'user' | 'guest'
  full_name: string
  mobile: string
  note: string
  created_at: string
}

export interface HadithItem {
  id: string
  text_ar: string
  text_fa: string
  source: string
  tags?: string[]
}

export interface QuranSurahMeta {
  number: number
  name: string
  persianName: string
  ayahCount: number
  revelationType: string
}

export interface QuranAyah {
  number?: number
  numberInSurah: number
  surahNumber?: number
  surahName?: string
  juz?: number
  arabic: string
  translation: string
  audio: string
  translationAudio?: string
}

export interface QuranSurahDetail {
  number: number
  name: string
  persianName: string
  translationEdition: string
  bismillahAudio?: string
  bismillahTranslationAudio?: string
  ayahs: QuranAyah[]
}

export interface QuranPageDetail {
  page: number
  juz: number
  surahNames: string[]
  translationEdition: string
  ayahs: QuranAyah[]
}

export interface ZikrState {
  count: number
  goal: number
  completed_cycles: number
  total_all_time: number
  just_completed?: boolean
}

export interface KhatmContribution {
  id: string
  juz_numbers: number[]
  label: string
  round_number: number
  created_at: string
}

export interface KhatmSummary {
  round_number: number
  completed_rounds: number
  total_pledges_count: number
  juz_counts: Record<string, number>
  covered_count: number
  remaining_juzs: number[]
  recent_contributions: KhatmContribution[]
  just_completed_round?: boolean
}

export interface HomeBundle {
  settings: SiteSettings
  header_highlights: HeaderHighlightItem[]
  posts: PostItem[]
  events: EventItem[]
  campaigns: CampaignItem[]
  media: MediaItem[]
  faqs: FaqItem[]
  figures: MosqueFigureItem[]
  daily_hadith: HadithItem | null
  popular_tags?: TagSummaryItem[]
  zikr_count: number
  zikr_goal?: number
  zikr_completed_cycles?: number
  zikr_total_all_time?: number
}

export interface DevotionalTextItem {
  id: string
  collection: 'nahj' | 'sahifa' | 'mafatih'
  category: string
  title: string
  text_ar: string
  text_fa: string
  source: string
  tags?: string[]
  order: number
}

export interface TagSummaryItem {
  tag: string
  count: number
  sections?: Record<string, number>
}

export interface TagHubResponse {
  tag: string
  total: number
  counts: {
    posts: number
    events: number
    campaigns: number
    media: number
    youth: number
    basij: number
    faqs: number
    devotional: number
  }
  posts: PostItem[]
  events: EventItem[]
  campaigns: CampaignItem[]
  media: MediaItem[]
  youth: YouthProgramItem[]
  basij: BasijProgramItem[]
  faqs: FaqItem[]
  devotional: DevotionalTextItem[]
  related_tags: Array<{ tag: string; count: number }>
}

export interface TransparencySummary {
  total_paid_toman: number
  donations_total_toman: number
  events_total_toman: number
  total_transactions_count: number
  donations_count: number
  events_count: number
  average_amount_toman: number
  active_campaigns_count: number
  total_campaigns_goal_toman: number
  total_campaigns_collected_toman: number
  overall_goal_percent: number
}

export interface TransparencyReport {
  summary: TransparencySummary
  monthly_trend: Array<{
    month: string
    donations_toman: number
    events_toman: number
    total_toman: number
    cumulative_toman?: number
    count: number
  }>
  by_method: Array<{
    method: 'gateway' | 'card_transfer' | 'cash'
    label: string
    amount_toman: number
    count: number
    share_percent: number
  }>
  by_purpose: Array<{
    purpose: 'donation' | 'event'
    label: string
    amount_toman: number
    count: number
    share_percent: number
  }>
  amount_distribution: Array<{
    key: string
    label: string
    count: number
    total_toman: number
    share_percent: number
  }>
  by_category?: Array<{
    category: string
    count: number
    collected_toman: number
    goal_toman: number
    share_percent: number
  }>
  campaigns: Array<{
    id: string
    slug: string
    title: string
    category: string
    goal_amount_toman: number
  is_unlimited?: boolean
    collected_amount_toman: number
    progress_percent: number
    contributions_count: number
    is_active: boolean
  }>
  privacy_policy: string
  updated_at: string
}

export interface SubmissionItem {
  id: string
  tracking_code: string
  type: string
  subject: string
  message: string
  status: string
  admin_note: string
  is_read?: boolean
  read_at?: string
  created_at: string
}

export interface CategoryItem {
  id: string
  scope: 'news' | 'events' | 'charity'
  key: string
  label: string
  is_builtin?: boolean
}
