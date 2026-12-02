<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  EyeOff,
  FileCheck2,
  HeartHandshake,
  Layers,
  PieChart,
  Printer,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-vue-next'
import PersianDatePicker from '../components/PersianDatePicker.vue'
import PaginationBar from '../components/PaginationBar.vue'
import ShareBar from '../components/ShareBar.vue'
import { PublicApi } from '../services/api'
import type { TransparencyReport } from '../types'
import { formatNumberFa, formatToman } from '../utils/format'
import { formatIsoMonthToJalali, formatIsoToJalaliFull, toPersianDigits } from '../utils/jalali'

defineOptions({ name: 'TransparencyView' })

const loading = ref(true)
const purpose = ref('')
const fromDate = ref('')
const toDate = ref('')
const activeMonthIndex = ref<number | null>(null)
const trendMode = ref<'monthly' | 'cumulative'>('monthly')
const campPage = ref(1)
const CAMP_PAGE_SIZE = 6
const paginatedCampaigns = computed(() => {
  const start = (campPage.value - 1) * CAMP_PAGE_SIZE
  return (report.value.campaigns || []).slice(start, start + CAMP_PAGE_SIZE)
})

const report = ref<TransparencyReport>({
  summary: {
    total_paid_toman: 0,
    donations_total_toman: 0,
    events_total_toman: 0,
    total_transactions_count: 0,
    donations_count: 0,
    events_count: 0,
    average_amount_toman: 0,
    active_campaigns_count: 0,
    total_campaigns_goal_toman: 0,
    total_campaigns_collected_toman: 0,
    overall_goal_percent: 0,
  },
  monthly_trend: [],
  by_method: [],
  by_purpose: [],
  by_category: [],
  amount_distribution: [],
  campaigns: [],
  privacy_policy:
    'جهت حفظ کامل حریم خصوصی نیکوکاران و اعضای مسجد، نام و جزئیات فردی هیچ پرداخت‌کننده‌ای منتشر نمی‌شود و تنها گزارش‌های کلان و نمودارهای تجمیعی نمایش داده می‌شود.',
  updated_at: '',
})

async function loadReport() {
  loading.value = true
  try {
    report.value = await PublicApi.getTransparency({
      purpose: purpose.value || undefined,
      from_date: fromDate.value || undefined,
      to_date: toDate.value || undefined,
    })
    activeMonthIndex.value = report.value.monthly_trend.length ? report.value.monthly_trend.length - 1 : null
  } finally {
    loading.value = false
  }
}

function fmtShortToman(n: number): string {
  const val = n || 0
  if (val >= 1_000_000_000) {
    return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(val / 1_000_000_000)} م‌د`
  }
  if (val >= 1_000_000) {
    return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(val / 1_000_000)} م`
  }
  if (val >= 1_000) {
    return `${new Intl.NumberFormat('fa-IR').format(Math.round(val / 1_000))} هـ`
  }
  return formatNumberFa(val)
}

function printReport() {
  window.print()
}

const enrichedMonthly = computed(() => {
  let running = 0
  return (report.value.monthly_trend || []).map((m) => {
    running += m.total_toman || 0
    return {
      ...m,
      cumulative_toman: typeof m.cumulative_toman === 'number' ? m.cumulative_toman : running,
    }
  })
})

const maxMonthlyTotal = computed(() => {
  const rows = enrichedMonthly.value
  return Math.max(1, ...rows.map((m) => m.total_toman || 0))
})

const maxCumulativeTotal = computed(() => {
  const rows = enrichedMonthly.value
  return Math.max(1, ...rows.map((m) => m.cumulative_toman || 0))
})

const selectedMonth = computed(() => {
  const rows = enrichedMonthly.value
  if (!rows.length) return null
  if (activeMonthIndex.value !== null && rows[activeMonthIndex.value]) {
    return rows[activeMonthIndex.value]
  }
  return rows[rows.length - 1]
})

// Cumulative Area SVG chart coordinates (viewBox 0 0 640 220)
const AREA_W = 640
const AREA_H = 210
const AREA_PAD_X = 28
const AREA_PAD_TOP = 20
const AREA_PAD_BOTTOM = 34

const cumulativePoints = computed(() => {
  const rows = enrichedMonthly.value
  if (!rows.length) return []
  const maxVal = maxCumulativeTotal.value
  const usableW = AREA_W - AREA_PAD_X * 2
  const usableH = AREA_H - AREA_PAD_TOP - AREA_PAD_BOTTOM
  return rows.map((row, idx) => {
    const x =
      rows.length === 1
        ? AREA_W / 2
        : AREA_PAD_X + (idx / (rows.length - 1)) * usableW
    const y = AREA_PAD_TOP + usableH * (1 - (row.cumulative_toman || 0) / maxVal)
    return { x, y, row, idx }
  })
})

const cumulativeLinePath = computed(() => {
  const pts = cumulativePoints.value
  if (!pts.length) return ''
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
})

const cumulativeAreaPath = computed(() => {
  const pts = cumulativePoints.value
  if (!pts.length) return ''
  const baseY = AREA_H - AREA_PAD_BOTTOM
  return `${cumulativeLinePath.value} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY} L ${pts[0].x.toFixed(1)} ${baseY} Z`
})

// SVG Donut geometry for Purpose Split (Donations vs Events)
const DONUT_R = 54
const DONUT_C = 2 * Math.PI * DONUT_R

const donutSegments = computed(() => {
  const items = report.value.by_purpose || []
  const total = items.reduce((acc, i) => acc + (i.amount_toman || 0), 0)
  const colors = ['var(--primary)', 'var(--accent)']
  let offset = 0
  return items.map((item, idx) => {
    const ratio = total > 0 ? item.amount_toman / total : 0
    const len = ratio * DONUT_C
    const seg = {
      ...item,
      color: colors[idx % colors.length],
      dasharray: `${len} ${DONUT_C - len}`,
      dashoffset: -offset,
    }
    offset += len
    return seg
  })
})

// Campaign Category Allocation Donut (from backend by_category or derived from campaigns)
const CATEGORY_PALETTE = ['#0d6e63', '#c89b3c', '#2563eb', '#059669', '#d97706', '#7c3aed']

const categoryData = computed(() => {
  if (report.value.by_category && report.value.by_category.length > 0) {
    return report.value.by_category
  }
  const map = new Map<string, { category: string; count: number; collected_toman: number; goal_toman: number }>()
  for (const c of report.value.campaigns || []) {
    const key = c.category || 'عمومی'
    const cur = map.get(key) || { category: key, count: 0, collected_toman: 0, goal_toman: 0 }
    cur.count += 1
    cur.collected_toman += c.collected_amount_toman || 0
    cur.goal_toman += c.goal_amount_toman || 0
    map.set(key, cur)
  }
  const rows = Array.from(map.values()).sort((a, b) => b.collected_toman - a.collected_toman)
  const total = rows.reduce((s, r) => s + r.collected_toman, 0)
  return rows.map((r) => ({
    ...r,
    share_percent: total > 0 ? Math.round((r.collected_toman / total) * 1000) / 10 : 0,
  }))
})

const categoryDonutSegments = computed(() => {
  const rows = categoryData.value
  const total = rows.reduce((s, r) => s + (r.collected_toman || 0), 0)
  let offset = 0
  return rows.map((item, idx) => {
    const ratio = total > 0 ? item.collected_toman / total : 0
    const len = ratio * DONUT_C
    const seg = {
      ...item,
      color: CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
      dasharray: `${len} ${DONUT_C - len}`,
      dashoffset: -offset,
    }
    offset += len
    return seg
  })
})

function resetFilters() {
  purpose.value = ''
  fromDate.value = ''
  toDate.value = ''
  loadReport()
}

onMounted(loadReport)
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <div class="kicker-line">
          <ShieldCheck :size="16" />
          <span>گزارش کلان و تجمیعی مالی مسجد</span>
        </div>
        <h1 class="section-title">شفافیت مالی و کارنامه حمایت‌های مردمی</h1>
        <p class="section-subtitle">
          آمار جامع جمع‌آوری‌شده، رشد تجمعی ماهانه، سهم حوزه‌های پویش و پیشرفت اهداف بدون انتشار نام پرداخت‌کنندگان
        </p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-outline btn-sm no-print" @click="printReport">
          <Printer :size="15" />
          <span>چاپ گزارش کلان</span>
        </button>
        <ShareBar title="گزارش شفافیت مالی ندای مسجد" class="no-print" />
      </div>
    </div>

    <!-- Overall Goal Achievement Hero Banner -->
    <div class="card goal-hero">
      <div class="goal-hero-top">
        <div>
          <span class="goal-kicker">پیشرفت کل اهداف پویش‌های فعال ({{ formatNumberFa(report.summary.active_campaigns_count) }} پویش)</span>
          <h2 class="goal-headline tabular">
            {{ formatToman(report.summary.total_campaigns_collected_toman) }}
            <span v-if="report.summary.total_campaigns_goal_toman > 0" class="goal-of">
              از هدف {{ formatToman(report.summary.total_campaigns_goal_toman) }}
            </span>
          </h2>
        </div>
        <div class="goal-percent-ring tabular">
          <strong>{{ toPersianDigits(report.summary.overall_goal_percent) }}٪</strong>
          <small>تحقق هدف کل</small>
        </div>
      </div>
      <div class="progress-track goal-track">
        <div class="progress-fill" :style="{ width: `${Math.min(100, report.summary.overall_goal_percent || 0)}%` }" />
      </div>
      <div class="goal-hero-foot">
        <span><ShieldCheck :size="14" /> {{ report.privacy_policy }}</span>
        <span v-if="report.updated_at" class="tabular">آخرین بروزرسانی: {{ formatIsoToJalaliFull(report.updated_at) }}</span>
      </div>
    </div>

    <!-- Filters Bar (with Persian Date Pickers) -->
    <div class="card filters-card no-print">
      <div class="filters-grid">
        <div class="filter-field">
          <label for="tr-purpose">بخش گزارش</label>
          <select id="tr-purpose" v-model="purpose" class="select" @change="loadReport">
            <option value="">همه حمایت‌ها (پویش‌ها + رویدادها)</option>
            <option value="donation">فقط نذورات و پویش‌ها</option>
            <option value="event">فقط شهریه رویدادها</option>
          </select>
        </div>
        <div class="filter-field">
          <label>بازه تاریخ (شمسی)</label>
          <PersianDatePicker
            v-model:from-value="fromDate"
            v-model:to-value="toDate"
            range
            mode="iso"
            placeholder="انتخاب بازه تاریخ شروع تا پایان..."
            @range-change="loadReport"
          />
        </div>
        <div class="filter-actions">
          <button type="button" class="btn btn-outline btn-sm" @click="resetFilters">حذف فیلترها</button>
          <RouterLink to="/donations" class="btn btn-primary btn-sm">
            <span>مشارکت در پویش‌ها</span>
            <ArrowLeft :size="14" />
          </RouterLink>
        </div>
      </div>
    </div>

    <div v-if="loading" class="card empty-state">در حال بارگذاری نمودارها و داده‌های شفافیت مالی...</div>

    <template v-else>
      <!-- KPI Summary Strip -->
      <div class="kpi-grid">
        <div class="card kpi-card kpi-primary">
          <div class="kpi-icon"><Wallet :size="20" /></div>
          <div class="kpi-label">مجموع کل حمایت‌های تاییدشده</div>
          <div class="kpi-value tabular">{{ formatToman(report.summary.total_paid_toman) }}</div>
          <div class="kpi-foot tabular">{{ formatNumberFa(report.summary.total_transactions_count) }} تراکنش تاییدشده</div>
        </div>

        <div class="card kpi-card">
          <div class="kpi-icon"><HeartHandshake :size="20" /></div>
          <div class="kpi-label">سهم نذورات و پویش‌ها</div>
          <div class="kpi-value tabular">{{ formatToman(report.summary.donations_total_toman) }}</div>
          <div class="kpi-foot tabular">{{ formatNumberFa(report.summary.donations_count) }} مشارکت مردمی</div>
        </div>

        <div class="card kpi-card">
          <div class="kpi-icon"><TrendingUp :size="20" /></div>
          <div class="kpi-label">میانگین هر مشارکت</div>
          <div class="kpi-value tabular">{{ formatToman(report.summary.average_amount_toman) }}</div>
          <div class="kpi-foot tabular">شهریه رویدادها: {{ formatToman(report.summary.events_total_toman) }}</div>
        </div>

        <div class="card kpi-card">
          <div class="kpi-icon"><Layers :size="20" /></div>
          <div class="kpi-label">تعداد مشارکت در رویدادها</div>
          <div class="kpi-value tabular">{{ formatNumberFa(report.summary.events_count) }} مورد</div>
          <div class="kpi-foot tabular">در {{ formatNumberFa(report.summary.active_campaigns_count) }} پویش فعال</div>
        </div>
      </div>

      <!-- Primary Charts Row: Monthly Bar / Cumulative Area Toggle + Purpose Split Donut -->
      <div class="charts-primary-grid">
        <div class="card chart-card">
          <div class="chart-head">
            <div>
              <h2 class="chart-title">
                <BarChart3 v-if="trendMode === 'monthly'" :size="18" />
                <Activity v-else :size="18" />
                <span>{{ trendMode === 'monthly' ? 'روند ماهانه حمایت‌های مالی' : 'رشد تجمعی سرمایه مردمی در طول زمان' }}</span>
              </h2>
              <p class="muted small">
                {{ trendMode === 'monthly' ? 'تفکیک نذورات و رویدادها در هر ماه (شمسی)' : 'مجموع کل جمع‌آوری‌شده تا پایان هر ماه' }}
              </p>
            </div>
            <div class="chart-toggle-group no-print">
              <button
                type="button"
                class="toggle-chip"
                :class="{ active: trendMode === 'monthly' }"
                @click="trendMode = 'monthly'"
              >
                ستونی ماهانه
              </button>
              <button
                type="button"
                class="toggle-chip"
                :class="{ active: trendMode === 'cumulative' }"
                @click="trendMode = 'cumulative'"
              >
                رشد تجمعی
              </button>
            </div>
          </div>

          <div v-if="enrichedMonthly.length === 0" class="empty-chart">
            داده‌ای در بازه انتخاب‌شده ثبت نشده است.
          </div>

          <template v-else>
            <!-- Mode A: Stacked Monthly Bar Chart -->
            <template v-if="trendMode === 'monthly'">
              <div class="chart-legend" style="margin-bottom: 4px">
                <span class="leg-item"><i class="leg-dot dot-primary" />نذورات</span>
                <span class="leg-item"><i class="leg-dot dot-accent" />رویدادها</span>
              </div>
              <div class="bar-chart-wrap" dir="ltr">
                <div
                  v-for="(m, idx) in enrichedMonthly"
                  :key="m.month"
                  class="bar-col"
                  :class="{ active: selectedMonth?.month === m.month }"
                  @mouseenter="activeMonthIndex = idx"
                  @click="activeMonthIndex = idx"
                >
                  <div class="bar-val-top tabular">{{ fmtShortToman(m.total_toman) }}</div>
                  <div class="bar-track">
                    <div
                      class="bar-seg seg-events"
                      :style="{ height: `${Math.round((m.events_toman / maxMonthlyTotal) * 100)}%` }"
                    />
                    <div
                      class="bar-seg seg-donations"
                      :style="{ height: `${Math.round((m.donations_toman / maxMonthlyTotal) * 100)}%` }"
                    />
                  </div>
                  <div class="bar-label" dir="rtl">{{ formatIsoMonthToJalali(m.month) }}</div>
                </div>
              </div>
            </template>

            <!-- Mode B: Cumulative Area SVG Chart -->
            <template v-else>
              <div class="area-chart-wrap">
                <svg :viewBox="`0 0 ${AREA_W} ${AREA_H}`" class="area-svg" role="img" aria-label="نمودار رشد تجمعی حمایت‌های مالی">
                  <defs>
                    <linearGradient id="cumAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.32" />
                      <stop offset="100%" stop-color="var(--primary)" stop-opacity="0.02" />
                    </linearGradient>
                  </defs>
                  <!-- Subtle horizontal grid lines -->
                  <line
                    v-for="frac in [0, 0.33, 0.66, 1]"
                    :key="frac"
                    :x1="AREA_PAD_X"
                    :x2="AREA_W - AREA_PAD_X"
                    :y1="AREA_PAD_TOP + (AREA_H - AREA_PAD_TOP - AREA_PAD_BOTTOM) * frac"
                    :y2="AREA_PAD_TOP + (AREA_H - AREA_PAD_TOP - AREA_PAD_BOTTOM) * frac"
                    stroke="var(--border-color)"
                    stroke-dasharray="4 4"
                    stroke-width="1"
                  />
                  <path v-if="cumulativeAreaPath" :d="cumulativeAreaPath" fill="url(#cumAreaGrad)" />
                  <path
                    v-if="cumulativeLinePath"
                    :d="cumulativeLinePath"
                    fill="none"
                    stroke="var(--primary)"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <g v-for="pt in cumulativePoints" :key="pt.row.month">
                    <circle
                      :cx="pt.x"
                      :cy="pt.y"
                      :r="selectedMonth?.month === pt.row.month ? 6.5 : 4.5"
                      :fill="selectedMonth?.month === pt.row.month ? 'var(--accent)' : 'var(--primary)'"
                      stroke="var(--bg-card)"
                      stroke-width="2"
                      class="area-dot"
                      @mouseenter="activeMonthIndex = pt.idx"
                      @click="activeMonthIndex = pt.idx"
                    />
                    <text
                      :x="pt.x"
                      :y="AREA_H - 10"
                      text-anchor="middle"
                      font-size="10.5"
                      fill="var(--text-muted)"
                    >
                      {{ formatIsoMonthToJalali(pt.row.month) }}
                    </text>
                  </g>
                </svg>
              </div>
            </template>

            <div v-if="selectedMonth" class="month-inspector">
              <div>
                <strong>{{ formatIsoMonthToJalali(selectedMonth.month) }}</strong>
                <span class="muted small"> • {{ formatNumberFa(selectedMonth.count) }} تراکنش</span>
              </div>
              <div class="inspector-nums tabular">
                <span>جمع ماه: <strong>{{ formatToman(selectedMonth.total_toman) }}</strong></span>
                <span class="sep">·</span>
                <span>تجمعی تا این ماه: <strong style="color: var(--primary)">{{ formatToman(selectedMonth.cumulative_toman) }}</strong></span>
              </div>
            </div>
          </template>
        </div>

        <!-- Donut Chart: Purpose Split -->
        <div class="card chart-card">
          <div class="chart-head">
            <div>
              <h2 class="chart-title">
                <PieChart :size="18" />
                <span>ترکیب بخش‌های مشارکت</span>
              </h2>
              <p class="muted small">سهم نذورات در برابر شهریه رویدادها</p>
            </div>
          </div>

          <div class="donut-layout">
            <svg class="donut-svg" viewBox="0 0 140 140" aria-label="نمودار سهم بخش‌های مالی">
              <circle cx="70" cy="70" :r="DONUT_R" fill="none" stroke="var(--bg-subtle)" stroke-width="16" />
              <circle
                v-for="seg in donutSegments"
                :key="seg.purpose"
                cx="70"
                cy="70"
                :r="DONUT_R"
                fill="none"
                :stroke="seg.color"
                stroke-width="16"
                :stroke-dasharray="seg.dasharray"
                :stroke-dashoffset="seg.dashoffset"
                transform="rotate(-90 70 70)"
              />
              <text x="70" y="66" text-anchor="middle" class="donut-center-num">
                {{ formatNumberFa(report.summary.total_transactions_count) }}
              </text>
              <text x="70" y="84" text-anchor="middle" class="donut-center-sub">تراکنش</text>
            </svg>

            <div class="donut-legend-list">
              <div v-for="seg in donutSegments" :key="seg.purpose" class="donut-leg-row">
                <div class="donut-leg-top">
                  <span class="leg-item"><i class="leg-dot" :style="{ background: seg.color }" />{{ seg.label }}</span>
                  <strong class="tabular">{{ toPersianDigits(seg.share_percent) }}٪</strong>
                </div>
                <div class="muted small tabular">
                  {{ formatToman(seg.amount_toman) }} ({{ formatNumberFa(seg.count) }} مورد)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Secondary Analytics Row: Campaign Category Donut + Payment Methods + Ticket Tiers -->
      <div class="charts-triple-grid">
        <!-- Category Allocation Donut -->
        <div class="card chart-card">
          <h2 class="chart-title">سهم حوزه‌های پویش</h2>
          <p class="muted small" style="margin-bottom: 14px">توزیع کمک‌ها بر اساس موضوع فعالیت</p>
          <div v-if="categoryDonutSegments.length === 0" class="empty-chart">دسته‌بندی ثبت نشده است.</div>
          <div v-else class="donut-layout donut-compact">
            <svg class="donut-svg donut-sm" viewBox="0 0 140 140" aria-label="نمودار توزیع حوزه‌های پویش">
              <circle cx="70" cy="70" :r="DONUT_R" fill="none" stroke="var(--bg-subtle)" stroke-width="16" />
              <circle
                v-for="seg in categoryDonutSegments"
                :key="seg.category"
                cx="70"
                cy="70"
                :r="DONUT_R"
                fill="none"
                :stroke="seg.color"
                stroke-width="16"
                :stroke-dasharray="seg.dasharray"
                :stroke-dashoffset="seg.dashoffset"
                transform="rotate(-90 70 70)"
              />
              <text x="70" y="67" text-anchor="middle" class="donut-center-num">
                {{ toPersianDigits(categoryDonutSegments.length) }}
              </text>
              <text x="70" y="84" text-anchor="middle" class="donut-center-sub">حوزه</text>
            </svg>
            <div class="cat-legend">
              <div v-for="seg in categoryDonutSegments" :key="seg.category" class="cat-leg-row">
                <div class="donut-leg-top">
                  <span class="leg-item"><i class="leg-dot" :style="{ background: seg.color }" />{{ seg.category }}</span>
                  <strong class="tabular">{{ toPersianDigits(seg.share_percent) }}٪</strong>
                </div>
                <div class="muted small tabular">{{ formatToman(seg.collected_toman) }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Payment Method Breakdown -->
        <div class="card chart-card">
          <h2 class="chart-title">سهم روش‌های پرداخت</h2>
          <p class="muted small" style="margin-bottom: 16px">تفکیک کارت به کارت و درگاه آنلاین</p>
          <div v-if="report.by_method.length === 0" class="empty-chart">داده‌ای ثبت نشده است.</div>
          <div v-else class="hbars">
            <div v-for="m in report.by_method" :key="m.method" class="hbar-row">
              <div class="hbar-top">
                <strong>{{ m.label }}</strong>
                <span class="tabular">{{ toPersianDigits(m.share_percent) }}٪ • {{ formatToman(m.amount_toman) }}</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" :style="{ width: `${Math.min(100, m.share_percent)}%` }" />
              </div>
              <div class="muted small tabular">{{ formatNumberFa(m.count) }} تراکنش تاییدشده</div>
            </div>
          </div>
        </div>

        <!-- Amount Distribution -->
        <div class="card chart-card">
          <h2 class="chart-title">توزیع بازه مبالغ</h2>
          <p class="muted small" style="margin-bottom: 16px">پراکندگی مشارکت‌ها در بازه‌های مبلغی</p>
          <div v-if="report.amount_distribution.length === 0" class="empty-chart">داده‌ای ثبت نشده است.</div>
          <div v-else class="hbars">
            <div v-for="b in report.amount_distribution" :key="b.key" class="hbar-row">
              <div class="hbar-top">
                <strong>{{ b.label }}</strong>
                <span class="tabular">{{ formatNumberFa(b.count) }} مورد ({{ toPersianDigits(b.share_percent) }}٪)</span>
              </div>
              <div class="progress-track">
                <div
                  class="progress-fill accent-fill"
                  :style="{ width: `${Math.min(100, b.share_percent)}%` }"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Campaigns Overall Progress -->
      <div class="card campaigns-card">
        <div class="chart-head">
          <div>
            <h2 class="chart-title">وضعیت کلان پویش‌های مسجد</h2>
            <p class="muted small">میزان تحقق اهداف هر پویش به صورت تجمیعی</p>
          </div>
          <RouterLink to="/donations" class="btn btn-outline btn-sm no-print">مشاهده همه پویش‌ها</RouterLink>
        </div>

        <div v-if="report.campaigns.length === 0" class="empty-chart">پویش فعالی ثبت نشده است.</div>
        <div v-else class="camp-progress-grid">
          <div v-for="c in paginatedCampaigns" :key="c.id" class="camp-prog-item">
            <div class="camp-prog-top">
              <div>
                <span class="meta-cat">{{ c.category }}</span>
                <h3>{{ c.title }}</h3>
              </div>
              <strong v-if="(c as any).is_unlimited || !c.goal_amount_toman || c.goal_amount_toman <= 0" class="pct-pill">بدون سقف</strong>
              <strong v-else class="pct-pill tabular">{{ toPersianDigits(c.progress_percent) }}٪</strong>
            </div>
            <div v-if="!((c as any).is_unlimited || !c.goal_amount_toman || c.goal_amount_toman <= 0)" class="progress-track">
              <div class="progress-fill" :style="{ width: `${Math.min(100, c.progress_percent)}%` }" />
            </div>
            <div class="camp-prog-nums tabular">
              <span>جمع‌آوری‌شده: <strong>{{ formatToman(c.collected_amount_toman) }}</strong></span>
              <span v-if="c.goal_amount_toman > 0 && !(c as any).is_unlimited" class="muted">هدف: {{ formatToman(c.goal_amount_toman) }}</span>
              <span v-else class="muted">نذر و هدیه آزاد</span>
            </div>
          </div>
        </div>

        <PaginationBar
          v-if="report.campaigns.length > 0"
          v-model:page="campPage"
          :total-items="report.campaigns.length"
          :page-size="CAMP_PAGE_SIZE"
        />
      </div>

      <!-- Institutional Accountability Principles -->
      <div class="principles-grid">
        <div class="card principle-card">
          <div class="principle-ico"><FileCheck2 :size="20" /></div>
          <h3>تایید دومرحله‌ای فیش‌ها</h3>
          <p class="muted small">تمامی فیش‌های کارت به کارت پیش از اعمال در آمار کلان، توسط واحد مالی مسجد راستی‌آزمایی و ثبت سیستمی می‌شوند.</p>
        </div>
        <div class="card principle-card">
          <div class="principle-ico"><EyeOff :size="20" /></div>
          <h3>حفظ کامل حریم خصوصی</h3>
          <p class="muted small">به منظور رعایت کرامت نیکوکاران، نام و مشخصات فردی پرداخت‌کنندگان در هیچ بخشی از سامانه عمومی نمایش داده نمی‌شود.</p>
        </div>
        <div class="card principle-card">
          <div class="principle-ico"><CheckCircle2 :size="20" /></div>
          <h3>نظارت مستمر هیئت امنا</h3>
          <p class="muted small">تخصیص مبالغ هر پویش دقیقاً مطابق نیت و عنوان همان پویش و زیر نظر هیئت امنای مسجد انجام می‌پذیرد.</p>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.kicker-line {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--primary);
  margin-bottom: 6px;
}
.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

/* Goal Hero Banner */
.goal-hero {
  margin-bottom: 18px;
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--primary) 9%, var(--bg-card)), var(--bg-card));
  border-color: color-mix(in srgb, var(--primary) 24%, var(--border-color));
}
.goal-hero-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.goal-kicker {
  display: block;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--primary);
  margin-bottom: 4px;
}
.goal-headline {
  margin: 0;
  font-size: 1.55rem;
  color: var(--text-main);
}
.goal-of {
  font-size: 0.94rem;
  font-weight: 600;
  color: var(--text-muted);
  margin-right: 6px;
}
.goal-percent-ring {
  padding: 10px 18px;
  border-radius: 14px;
  background: var(--primary);
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.2;
}
.goal-percent-ring strong {
  font-size: 1.45rem;
}
.goal-percent-ring small {
  font-size: 0.72rem;
  opacity: 0.9;
}
.goal-track {
  height: 12px;
}
.goal-hero-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 0.8rem;
  color: var(--text-muted);
}
.goal-hero-foot span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.filters-card {
  margin-bottom: 20px;
}
.filters-grid {
  display: grid;
  grid-template-columns: 1.1fr 1.5fr auto;
  gap: 12px;
  align-items: end;
}
.filter-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-muted);
}
.filter-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 18px;
}
.kpi-primary {
  background: linear-gradient(135deg, color-mix(in srgb, var(--primary) 11%, var(--bg-card)), var(--bg-card));
  border-color: color-mix(in srgb, var(--primary) 26%, var(--border-color));
}
.kpi-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--primary-soft);
  color: var(--primary);
  display: grid;
  place-items: center;
  margin-bottom: 4px;
}
.kpi-label {
  font-size: 0.82rem;
  color: var(--text-muted);
  font-weight: 600;
}
.kpi-value {
  font-size: 1.22rem;
  font-weight: 800;
  color: var(--text-main);
}
.kpi-foot {
  font-size: 0.78rem;
  color: var(--text-muted);
}

.charts-primary-grid {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  gap: 18px;
  margin-bottom: 18px;
}
.charts-triple-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  margin-bottom: 18px;
}
.chart-card {
  display: flex;
  flex-direction: column;
}
.chart-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.chart-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 1.02rem;
  font-weight: 800;
  margin: 0 0 3px;
}
.chart-toggle-group {
  display: inline-flex;
  background: var(--bg-subtle);
  padding: 3px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  gap: 3px;
}
.toggle-chip {
  border: none;
  background: transparent;
  color: var(--text-muted);
  padding: 5px 11px;
  border-radius: 7px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}
.toggle-chip.active {
  background: var(--bg-card);
  color: var(--primary);
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}
.chart-legend {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.78rem;
  color: var(--text-muted);
}
.leg-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
.leg-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  display: inline-block;
}
.dot-primary { background: var(--primary); }
.dot-accent { background: var(--accent); }

/* Monthly Bar Chart */
.bar-chart-wrap {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  height: 210px;
  padding: 16px 6px 6px;
  overflow-x: auto;
}
.bar-col {
  flex: 1;
  min-width: 54px;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.bar-val-top {
  font-size: 0.72rem;
  color: var(--text-muted);
  white-space: nowrap;
}
.bar-track {
  flex: 1;
  width: 100%;
  max-width: 38px;
  background: var(--bg-subtle);
  border-radius: 10px 10px 4px 4px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  overflow: hidden;
  border: 1px solid transparent;
  transition: border-color 0.16s ease;
}
.bar-col.active .bar-track,
.bar-col:hover .bar-track {
  border-color: var(--primary);
}
.bar-seg {
  width: 100%;
  transition: height 0.35s ease;
}
.seg-donations { background: var(--primary); }
.seg-events { background: var(--accent); }
.bar-label {
  font-size: 0.74rem;
  color: var(--text-muted);
  white-space: nowrap;
}
.bar-col.active .bar-label {
  color: var(--primary);
  font-weight: 700;
}

/* Cumulative Area Chart */
.area-chart-wrap {
  width: 100%;
  padding-top: 4px;
}
.area-svg {
  width: 100%;
  height: 215px;
  display: block;
}
.area-dot {
  cursor: pointer;
  transition: r 0.15s ease;
}

.month-inspector {
  margin-top: 12px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--bg-subtle);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 0.84rem;
}
.inspector-nums {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.sep {
  opacity: 0.45;
}

/* Donuts */
.donut-layout {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-top: auto;
  margin-bottom: auto;
}
.donut-compact {
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
}
.donut-svg {
  width: 152px;
  height: 152px;
  flex-shrink: 0;
  margin-inline: auto;
}
.donut-sm {
  width: 126px;
  height: 126px;
}
.donut-center-num {
  font-size: 1.25rem;
  font-weight: 800;
  fill: var(--text-main);
}
.donut-center-sub {
  font-size: 0.72rem;
  fill: var(--text-muted);
}
.donut-legend-list,
.cat-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.donut-leg-row,
.cat-leg-row {
  padding: 9px 11px;
  border-radius: 10px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.donut-leg-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.86rem;
}

/* Horizontal Bars */
.hbars {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.hbar-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hbar-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 0.86rem;
}
.accent-fill {
  background: var(--accent);
}

/* Campaigns Progress */
.campaigns-card {
  padding: 20px;
  margin-bottom: 18px;
}
.camp-progress-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.camp-prog-item {
  padding: 14px;
  border-radius: 12px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.camp-prog-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}
.camp-prog-top h3 {
  margin: 3px 0 0;
  font-size: 0.96rem;
}
.pct-pill {
  padding: 3px 9px;
  border-radius: 8px;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 0.82rem;
}
.camp-prog-nums {
  display: flex;
  justify-content: space-between;
  font-size: 0.82rem;
}

/* Accountability Principles */
.principles-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.principle-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px;
}
.principle-card h3 {
  margin: 0;
  font-size: 0.96rem;
}
.principle-card p {
  line-height: 1.75;
}
.principle-ico {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--primary-soft);
  color: var(--primary);
  display: grid;
  place-items: center;
}

.empty-state,
.empty-chart {
  text-align: center;
  padding: 34px 16px;
  color: var(--text-muted);
  font-size: 0.9rem;
}
.muted { color: var(--text-muted); margin: 0; }
.small { font-size: 0.8rem; }

@media (max-width: 1080px) {
  .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .charts-primary-grid,
  .charts-triple-grid,
  .principles-grid { grid-template-columns: 1fr; }
  .filters-grid { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 680px) {
  .kpi-grid,
  .camp-progress-grid,
  .filters-grid { grid-template-columns: 1fr; }
  .donut-layout { flex-direction: column; align-items: stretch; }
}
@media print {
  .no-print { display: none !important; }
}
</style>
