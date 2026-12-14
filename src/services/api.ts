import type {
  BasijProgramItem,
  CampaignItem,
  CategoryItem,
  DevotionalTextItem,
  EventItem,
  EventRegistrationItem,
  FaqItem,
  HomeBundle,
  KhatmSummary,
  MediaItem,
  MosqueFigureItem,
  PaymentItem,
  PostItem,
  ProgramEnrollmentItem,
  PublicUser,
  QuranPageDetail,
  QuranSurahDetail,
  QuranSurahMeta,
  SiteSettings,
  SubmissionItem,
  TagHubResponse,
  TagSummaryItem,
  TransparencyReport,
  YouthProgramItem,
  ZikrState,
} from '../types'

const TOKEN_KEY = 'nedayemasjed_user_token'
const VISITOR_KEY = 'nedayemasjed_visitor_id'
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')

function getVisitorId(): string {
  let vid = localStorage.getItem(VISITOR_KEY)
  if (!vid) {
    vid = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem(VISITOR_KEY, vid)
  }
  return vid
}

export class PublicApi {
  static getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY)
  }

  static setToken(token: string | null): void {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
  }

  private static async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const isFormData = options.body instanceof FormData
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers as Record<string, string>),
    }
    const token = this.getToken()
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      let msg = 'خطا در ارتباط با سرور'
      if (typeof data?.detail === 'string') {
        msg = data.detail
      } else if (Array.isArray(data?.detail) && data.detail.length) {
        const first = data.detail[0]
        msg = typeof first?.msg === 'string' ? first.msg : 'اطلاعات ارسالی نامعتبر است.'
      }
      throw new Error(msg)
    }
    return data as T
  }

  static getHome(): Promise<HomeBundle> {
    return this.request<HomeBundle>('/api/public/home')
  }

  static getSettings(): Promise<SiteSettings> {
    return this.request<SiteSettings>('/api/public/settings')
  }

  static getPosts(params: { category?: string; tag?: string; q?: string; from_date?: string; to_date?: string } = {}): Promise<{ items: PostItem[]; total: number }> {
    const qs = new URLSearchParams()
    if (params.category) qs.set('category', params.category)
    if (params.tag) qs.set('tag', params.tag)
    if (params.q) qs.set('q', params.q)
    if (params.from_date) qs.set('from_date', params.from_date)
    if (params.to_date) qs.set('to_date', params.to_date)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.request(`/api/public/posts${suffix}`)
  }

  static getPost(slugOrId: string): Promise<PostItem> {
    return this.request(`/api/public/posts/${encodeURIComponent(slugOrId)}`, {
      headers: { 'X-Visitor-Id': getVisitorId() },
    })
  }

  static getTags(limit = 100): Promise<{ items: TagSummaryItem[] }> {
    return this.request(`/api/public/tags?limit=${limit}`)
  }

  static getTagItems(tag: string): Promise<TagHubResponse> {
    return this.request(`/api/public/tags/${encodeURIComponent(tag)}`)
  }

  static getCategories(scope?: 'news' | 'events' | 'charity'): Promise<{ items?: CategoryItem[]; news?: CategoryItem[]; events?: CategoryItem[]; charity?: CategoryItem[] }> {
    const suffix = scope ? `?scope=${encodeURIComponent(scope)}` : ''
    return this.request(`/api/public/categories${suffix}`)
  }

  static getEvents(params?: string | { category?: string; tag?: string; event_type?: string; from_date?: string; to_date?: string }): Promise<{ items: EventItem[] }> {
    const qs = new URLSearchParams()
    if (typeof params === 'string') {
      if (params) qs.set('category', params)
    } else if (params) {
      if (params.category) qs.set('category', params.category)
      if (params.tag) qs.set('tag', params.tag)
      if (params.event_type) qs.set('event_type', params.event_type)
      if (params.from_date) qs.set('from_date', params.from_date)
      if (params.to_date) qs.set('to_date', params.to_date)
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.request(`/api/public/events${suffix}`)
  }

  static getEvent(slugOrId: string, voterToken?: string): Promise<EventItem> {
    const suffix = voterToken ? `?voter_token=${encodeURIComponent(voterToken)}` : ''
    return this.request(`/api/public/events/${encodeURIComponent(slugOrId)}${suffix}`)
  }

  static votePoll(
    slugOrId: string,
    body: { option_ids: string[]; voter_token?: string },
  ): Promise<EventItem> {
    return this.request(`/api/public/events/${encodeURIComponent(slugOrId)}/vote`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  static registerEvent(
    slugOrId: string,
    body: {
      guest_name?: string
      guest_mobile?: string
      note?: string
      answers?: Record<string, unknown>
    },
  ): Promise<{ registration: EventRegistrationItem; requires_payment: boolean }> {
    return this.request(`/api/public/events/${encodeURIComponent(slugOrId)}/register`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  static getCampaigns(category?: string, tag?: string): Promise<{ items: CampaignItem[] }> {
    const qs = new URLSearchParams()
    if (category) qs.set('category', category)
    if (tag) qs.set('tag', tag)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.request(`/api/public/campaigns${suffix}`)
  }

  static uploadAttachment(file: File, kind: 'image' | 'file' = 'file'): Promise<{ url: string; original_filename: string; size_bytes: number }> {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('kind', kind)
    return this.request('/api/public/uploads/attachment', { method: 'POST', body: fd })
  }

  static submitCardTransfer(formData: FormData): Promise<{ payment: PaymentItem; auto_approved: boolean; message: string }> {
    return this.request('/api/payments/card-transfer', { method: 'POST', body: formData })
  }

  static getZikr(): Promise<ZikrState> {
    return this.request('/api/public/zikr')
  }

  static incrementZikr(amount = 1): Promise<ZikrState> {
    return this.request(`/api/public/zikr/increment?amount=${amount}`, { method: 'POST' })
  }

  static getKhatm(): Promise<KhatmSummary> {
    return this.request('/api/public/khatm')
  }

  static pledgeKhatm(body: { juz_numbers?: number[]; custom_reading?: string }): Promise<KhatmSummary> {
    return this.request('/api/public/khatm/pledge', { method: 'POST', body: JSON.stringify(body) })
  }

  static getFaqs(category?: string, tag?: string): Promise<{ items: FaqItem[] }> {
    const qs = new URLSearchParams()
    if (category) qs.set('category', category)
    if (tag) qs.set('tag', tag)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.request(`/api/public/faqs${suffix}`)
  }

  static askFaq(body: {
    question: string
    category?: string
    guest_name?: string
    guest_mobile?: string
    show_asker_name?: boolean
  }): Promise<{ faq: FaqItem }> {
    return this.request('/api/public/faqs/ask', { method: 'POST', body: JSON.stringify(body) })
  }

  static getFigures(): Promise<{ items: MosqueFigureItem[] }> {
    return this.request('/api/public/figures')
  }

  static getYouth(category?: string, tag?: string): Promise<{
    config: { enabled: boolean; title: string; subtitle: string; age_range: string }
    programs: YouthProgramItem[]
    events: EventItem[]
  }> {
    const qs = new URLSearchParams()
    if (category) qs.set('category', category)
    if (tag) qs.set('tag', tag)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.request(`/api/public/youth${suffix}`)
  }

  static getBasij(category?: string, tag?: string): Promise<{
    config: { enabled: boolean; title: string; subtitle: string }
    programs: BasijProgramItem[]
    events: EventItem[]
    campaigns: CampaignItem[]
  }> {
    const qs = new URLSearchParams()
    if (category) qs.set('category', category)
    if (tag) qs.set('tag', tag)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.request(`/api/public/basij${suffix}`)
  }

  static enrollProgram(
    kind: 'youth' | 'basij',
    programId: string,
    body: { guest_name?: string; guest_mobile?: string; note?: string; opt_in_membership?: boolean },
  ): Promise<{ enrollment: ProgramEnrollmentItem; already_enrolled: boolean }> {
    return this.request(`/api/public/programs/${kind}/${programId}/enroll`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  static getQuranSurahs(): Promise<{ items: QuranSurahMeta[] }> {
    return this.request('/api/public/quran/surahs')
  }

  static getQuranSurah(surahNumber: number, edition?: string, reciter?: string): Promise<QuranSurahDetail> {
    const params = new URLSearchParams()
    if (edition) params.set('edition', edition)
    if (reciter) params.set('reciter', reciter)
    const qs = params.toString()
    return this.request(`/api/public/quran/surah/${surahNumber}${qs ? `?${qs}` : ''}`)
  }

  static getQuranPage(pageNumber: number, edition?: string, reciter?: string): Promise<QuranPageDetail> {
    const params = new URLSearchParams()
    if (edition) params.set('edition', edition)
    if (reciter) params.set('reciter', reciter)
    const qs = params.toString()
    return this.request(`/api/public/quran/page/${pageNumber}${qs ? `?${qs}` : ''}`)
  }

  static getSahifaDua(duaNumber: number): Promise<{
    id: number
    number: number
    audio_url: string
    verses: Array<{ id: number; arabic: string; persian: string }>
  }> {
    return this.request(`/api/public/sahifa/dua/${duaNumber}`)
  }

  static syncSahifaDuas(): Promise<{
    count: number
    updated_at: string | null
  }> {
    return this.request('/api/public/sahifa/sync', { method: 'POST' })
  }

  static getRecentDonations(): Promise<{
    items: Array<{ id: string; target_title: string; amount_toman: number; verified_at: string }>
  }> {
    return this.request('/api/public/donations/recent')
  }

  static getMedia(mediaType?: string, category?: string, tag?: string): Promise<{ items: MediaItem[] }> {
    const qs = new URLSearchParams()
    if (mediaType) qs.set('media_type', mediaType)
    if (category) qs.set('category', category)
    if (tag) qs.set('tag', tag)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.request(`/api/public/media${suffix}`)
  }

  static createSubmission(body: {
    type: 'contact' | 'prayer' | 'volunteer' | 'suggestion'
    subject: string
    message: string
    guest_name?: string
    guest_mobile?: string
  }): Promise<{ submission: { tracking_code: string } }> {
    return this.request('/api/public/submissions', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  static trackCode(code: string): Promise<Record<string, unknown>> {
    return this.request(`/api/public/track/${encodeURIComponent(code)}`)
  }

  // Payments
  static initiatePayment(body: {
    purpose: 'donation' | 'event'
    target_id: string
    amount_toman: number
    description?: string
    guest_name?: string
    guest_mobile?: string
    is_anonymous_public?: boolean
    callback_url?: string
  }): Promise<{ payment: PaymentItem; gateway: string; authority: string; payment_url: string }> {
    return this.request('/api/payments/initiate', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  static verifyPayment(authority: string, status: 'OK' | 'NOK'): Promise<{ payment: PaymentItem; already_verified: boolean }> {
    return this.request('/api/payments/verify', {
      method: 'POST',
      body: JSON.stringify({ authority, status }),
    })
  }

  static getSandboxPayment(authority: string): Promise<{ payment: PaymentItem }> {
    return this.request(`/api/payments/sandbox/${encodeURIComponent(authority)}`)
  }

  // Auth (OTP only)
  static requestOtp(mobile: string): Promise<{ sent: boolean; expires_in_seconds: number; sandbox_code?: string }> {
    return this.request('/api/auth/otp/request', { method: 'POST', body: JSON.stringify({ mobile }) })
  }

  static verifyOtp(body: { mobile: string; code: string; full_name?: string }): Promise<{
    access_token: string
    user: PublicUser
  }> {
    return this.request('/api/auth/otp/verify', { method: 'POST', body: JSON.stringify(body) })
  }

  static getMe(): Promise<{ user: PublicUser }> {
    return this.request('/api/auth/me')
  }

  static updateMe(body: {
    full_name?: string
    email?: string
    is_youth_member?: boolean
    is_basij_member?: boolean
    youth_track?: string
    basij_unit?: string
    youth_form_answers?: Record<string, string>
    basij_form_answers?: Record<string, string>
  }): Promise<{ user: PublicUser }> {
    return this.request('/api/auth/me', { method: 'PUT', body: JSON.stringify(body) })
  }

  static getMyEnrollments(): Promise<{ items: ProgramEnrollmentItem[] }> {
    return this.request('/api/auth/me/enrollments')
  }

  static getMyRegistrations(): Promise<{ items: EventRegistrationItem[] }> {
    return this.request('/api/auth/me/registrations')
  }

  static getMyPayments(): Promise<{ items: PaymentItem[] }> {
    return this.request('/api/auth/me/payments')
  }

  static getMyMessages(): Promise<{ items: SubmissionItem[]; unread_count: number }> {
    return this.request('/api/auth/me/messages')
  }

  static markMessageRead(messageId: string): Promise<{ ok: boolean; id: string }> {
    return this.request(`/api/auth/me/messages/${encodeURIComponent(messageId)}/read`, { method: 'POST' })
  }

  static getMySubmissions(): Promise<{ items: SubmissionItem[] }> {
    return this.request('/api/auth/me/submissions')
  }

  static getMyFaqs(): Promise<{ items: FaqItem[] }> {
    return this.request('/api/auth/me/faqs')
  }

  static getTransparency(params: { purpose?: string; from_date?: string; to_date?: string } = {}): Promise<TransparencyReport> {
    const qs = new URLSearchParams()
    if (params.purpose) qs.set('purpose', params.purpose)
    if (params.from_date) qs.set('from_date', params.from_date)
    if (params.to_date) qs.set('to_date', params.to_date)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.request(`/api/public/transparency${suffix}`)
  }

  static getDevotional(collection?: string, q?: string, tag?: string): Promise<{ items: DevotionalTextItem[] }> {
    const qs = new URLSearchParams()
    if (collection) qs.set('collection', collection)
    if (q) qs.set('q', q)
    if (tag) qs.set('tag', tag)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.request(`/api/public/devotional${suffix}`)
  }
}
