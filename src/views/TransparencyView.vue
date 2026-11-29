<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowLeft,
  BarChart3,
  HeartHandshake,
  Layers,
  PieChart,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-vue-next'
import PersianDatePicker from '../components/PersianDatePicker.vue'
import ShareBar from '../components/ShareBar.vue'
import { PublicApi } from '../services/api'
import type { TransparencyReport } from '../types'
import { formatNumberFa, formatToman } from '../utils/format'
import { formatIsoMonthToJalali, formatIsoToJalaliFull } from '../utils/jalali'

defineOptions({ name: 'TransparencyView' })

const loading = ref(true)
const purpose = ref('')
const fromDate = ref('')
const toDate = ref('')
const activeMonthIndex = ref<number | null>(null)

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
  amount_distribution: [],
  campaigns: [],
  privacy_policy:
    'جهت حفظ حریم خصوصی نیکوکاران و اعضای مسجد، جزئیات فردی پرداخت‌کنندگان منتشر نمی‌شود و تنها گزارش‌های کلان و نمودارهای تجمیعی نمایش داده می‌شود.',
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
  if (val >= 1_000_000) {
    return `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(val / 1_000_000)} م`
  }
  if (val >= 1_000) {
    return `${new Intl.NumberFormat('fa-IR').format(Math.round(val / 1_000))} هـ`
  }
  return formatNumberFa(val)
}

const maxMonthlyTotal = computed(() => {
  const rows = report.value.monthly_trend || []
  return Math.max(1, ...rows.map((m) => m.total_toman || 0))
})

const selectedMonth = computed(() => {
  const rows = report.value.monthly_trend || []
  if (!rows.length) return null
  if (activeMonthIndex.value !== null && rows[activeMonthIndex.value]) {
    return rows[activeMonthIndex.value]
  }
  return rows[rows.length - 1]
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
    <!-- Hero & Privacy Policy -->
    <section class="card tr-hero">
      <div class="hero-top">
        <div class="hero-copy">
          <div class="kicker-line">
            <ShieldCheck :size="15" />
            <span>گزارش کلان و شفافیت مالی ندای مسجد</span>
          </div>
          <h1 class="page-title">کارنامه شفاف منابع مالی و عملکرد پویش‌ها</h1>
          <p class="muted hero-desc">
            {{ report.privacy_policy }}
          </p>
        </div>
        <div class="hero-tools">
          <ShareBar title="گزارش شفافیت مالی ندای مسجد" />
          <div v-if="report.updated_at" class="meta-inline">
            <span>آخرین به‌روزرسانی:</span>
            <span class="tabular">{{ formatIsoToJalaliFull(report.updated_at) }}</span>
          </div>
        </div>
      </div>

      <!-- Filter Bar with Persian Date Pickers -->
      <div class="tr-toolbar">
        <div class="filter-pills" role="tablist" aria-label="فیلتر موضوع">
          <button
            type="button"
            class="pill-btn"
            :class="{ active: purpose === '' }"
            @click="purpose = ''; loadReport()"
          >
            کل منابع
          </button>
          <button
            type="button"
            class="pill-btn"
            :class="{ active: purpose === 'donation' }"
            @click="purpose = 'donation'; loadReport()"
          >
            نذورات و پویش‌ها
          </button>
          <button
            type="button"
            class="pill-btn"
            :class="{ active: purpose === 'event' }"
            @click="purpose = 'event'; loadReport()"
          >
            رویدادها و برنامه‌ها
          </button>
        </div>

        <div class="date-filters">
          <PersianDatePicker
            v-model="fromDate"
            mode="iso"
            compact
            placeholder="از تاریخ شمسی"
            @change="loadReport"
          />
          <PersianDatePicker
            v-model="toDate"
            mode="iso"
            compact
            placeholder="تا تاریخ شمسی"
            @change="loadReport"
          />
          <button
            v-if="purpose || fromDate || toDate"
            type="button"
            class="btn btn-outline btn-sm"
            @click="resetFilters"
          >
            حذف فیلتر
          </button>
        </div>
      </div>
    </section>

    <!-- Loading State -->
    <div v-if="loading" class="kpi-grid" style="margin-top: 18px">
      <div v-for="i in 4" :key="i" class="skeleton" style="height: 112px; border-radius: 14px" />
    </div>

    <template v-else>
      <!-- 4 Executive KPI Cards -->
      <section class="kpi-grid" aria-label="شاخص‌های کلان مالی">
        <article class="card kpi-card">
          <div class="kpi-head">
            <span class="muted small">مجموع کل مبالغ تاییدشده</span>
            <span class="kpi-ico kpi-ico-primary"><Wallet :size="16" /></span>
          </div>
          <strong class="kpi-val tabular">{{ formatToman(report.summary.total_paid_toman) }}</strong>
          <span class="muted small tabular">در {{ formatNumberFa(report.summary.total_transactions_count) }} مشارکت تاییدشده</span>
        </article>

        <article class="card kpi-card">
          <div class="kpi-head">
            <span class="muted small">سهم نذورات و پویش‌های خیریه</span>
            <span class="kpi-ico kpi-ico-primary"><HeartHandshake :size="16" /></span>
          </div>
          <strong class="kpi-val tabular">{{ formatToman(report.summary.donations_total_toman) }}</strong>
          <span class="muted small tabular">{{ formatNumberFa(report.summary.donations_count) }} مشارکت مردمی</span>
        </article>

        <article class="card kpi-card">
          <div class="kpi-head">
            <span class="muted small">سهم رویدادها و برنامه‌های فرهنگی</span>
            <span class="kpi-ico kpi-ico-accent"><Layers :size="16" /></span>
          </div>
          <strong class="kpi-val tabular">{{ formatToman(report.summary.events_total_toman) }}</strong>
          <span class="muted small tabular">{{ formatNumberFa(report.summary.events_count) }} ثبت‌نام تاییدشده</span>
        </article>

        <article class="card kpi-card">
          <div class="kpi-head">
            <span class="muted small">میانگین هر مشارکت</span>
            <span class="kpi-ico kpi-ico-accent"><TrendingUp :size="16" /></span>
          </div>
          <strong class="kpi-val tabular">{{ formatToman(report.summary.average_amount_toman) }}</strong>
          <span class="muted small tabular">
            تحقق {{ formatNumberFa(report.summary.overall_goal_percent) }}٪ کل اهداف پویش‌ها
          </span>
        </article>
      </section>

      <!-- Charts Row 1: Monthly Trend + Purpose Donut -->
      <section class="charts-grid-main">
        <!-- Monthly Stacked Bar Chart -->
        <article class="card chart-card">
          <div class="chart-head">
            <div>
              <h2 class="chart-title"><BarChart3 :size="17" /> روند ماهانه جذب منابع (تقویم شمسی)</h2>
              <p class="muted small" style="margin: 2px 0 0">تفکیک نذورات و رویدادها در ماه‌های اخیر</p>
            </div>
            <div class="chart-legend">
              <span class="legend-item"><i class="dot dot-primary" /> نذورات</span>
              <span class="legend-item"><i class="dot dot-accent" /> رویدادها</span>
            </div>
          </div>

          <div v-if="report.monthly_trend.length === 0" class="empty-chart muted">
            در بازه انتخابی تراکنش تاییدشده‌ای ثبت نشده است.
          </div>
          <template v-else>
            <div v-if="selectedMonth" class="month-spotlight">
              <strong>{{ formatIsoMonthToJalali(selectedMonth.month) }}</strong>
              <span class="meta-inline tabular">
                <span>کل: <strong>{{ formatToman(selectedMonth.total_toman) }}</strong></span>
                <span class="meta-sep">·</span>
                <span>{{ formatNumberFa(selectedMonth.count) }} مشارکت</span>
              </span>
            </div>

            <div class="monthly-bars">
              <button
                v-for="(m, idx) in report.monthly_trend"
                :key="m.month"
                type="button"
                class="m-col"
                :class="{ 'm-col-active': activeMonthIndex === idx }"
                @mouseenter="activeMonthIndex = idx"
                @focus="activeMonthIndex = idx"
                @click="activeMonthIndex = idx"
              >
                <span class="m-val tabular">{{ fmtShortToman(m.total_toman) }}</span>
                <div class="m-track">
                  <div
                    class="m-stack"
                    :style="{ height: `${Math.max(10, Math.round((m.total_toman / maxMonthlyTotal) * 100))}%` }"
                  >
                    <div
                      v-if="m.events_toman > 0"
                      class="m-seg-event"
                      :style="{ flex: m.events_toman }"
                    />
                    <div
                      v-if="m.donations_toman > 0"
                      class="m-seg-donation"
                      :style="{ flex: m.donations_toman }"
                    />
                  </div>
                </div>
                <span class="m-lbl">{{ formatIsoMonthToJalali(m.month) }}</span>
              </button>
            </div>
          </template>
        </article>

        <!-- SVG Donut Chart: Source Composition -->
        <article class="card chart-card">
          <div class="chart-head">
            <div>
              <h2 class="chart-title"><PieChart :size="17" /> ترکیب منابع مالی</h2>
              <p class="muted small" style="margin: 2px 0 0">سهم نذورات خیریه در برابر رویدادهای فرهنگی</p>
            </div>
          </div>

          <div class="donut-layout">
            <div class="donut-wrap">
              <svg viewBox="0 0 140 140" class="donut-svg" role="img" aria-label="نمودار دایره‌ای ترکیب منابع مالی">
                <circle
                  cx="70"
                  cy="70"
                  :r="DONUT_R"
                  fill="none"
                  stroke="var(--bg-subtle)"
                  stroke-width="18"
                />
                <circle
                  v-for="seg in donutSegments"
                  :key="seg.purpose"
                  cx="70"
                  cy="70"
                  :r="DONUT_R"
                  fill="none"
                  :stroke="seg.color"
                  stroke-width="18"
                  :stroke-dasharray="seg.dasharray"
                  :stroke-dashoffset="seg.dashoffset"
                  transform="rotate(-90 70 70)"
                  stroke-linecap="butt"
                />
              </svg>
              <div class="donut-center">
                <strong class="tabular">{{ formatNumberFa(report.summary.total_transactions_count) }}</strong>
                <span class="muted small">مشارکت</span>
              </div>
            </div>

            <div class="donut-legend-list">
              <div v-for="seg in donutSegments" :key="seg.purpose" class="donut-legend-row">
                <div class="dl-top">
                  <span class="legend-item">
                    <i class="dot" :style="{ background: seg.color }" />
                    <strong>{{ seg.label }}</strong>
                  </span>
                  <strong class="tabular">{{ formatNumberFa(seg.share_percent) }}٪</strong>
                </div>
                <div class="muted small tabular">
                  {{ formatToman(seg.amount_toman) }} · {{ formatNumberFa(seg.count) }} مورد
                </div>
              </div>
            </div>
          </div>
        </article>
      </section>

      <!-- Charts Row 2: Payment Methods + Anonymous Contribution Tiers -->
      <section class="charts-grid-two">
        <article class="card chart-card">
          <h2 class="chart-title" style="margin-bottom: 16px">توزیع شیوه‌های پرداخت</h2>
          <div class="bars-list">
            <div v-for="m in report.by_method" :key="m.method" class="bar-item">
              <div class="bar-meta">
                <strong>{{ m.label }}</strong>
                <span class="muted small tabular">
                  {{ formatToman(m.amount_toman) }} ({{ formatNumberFa(m.share_percent) }}٪)
                </span>
              </div>
              <div class="bar-track">
                <div class="bar-fill bar-fill-primary" :style="{ width: `${m.share_percent}%` }" />
              </div>
              <div class="muted small tabular">{{ formatNumberFa(m.count) }} تراکنش تاییدشده</div>
            </div>
          </div>
        </article>

        <article class="card chart-card">
          <h2 class="chart-title" style="margin-bottom: 16px">توزیع بازه مبالغ مشارکت (گزارش تجمیعی)</h2>
          <div class="bars-list">
            <div v-for="b in report.amount_distribution" :key="b.key" class="bar-item">
              <div class="bar-meta">
                <strong>{{ b.label }}</strong>
                <span class="muted small tabular">
                  {{ formatNumberFa(b.count) }} مشارکت ({{ formatNumberFa(b.share_percent) }}٪)
                </span>
              </div>
              <div class="bar-track">
                <div class="bar-fill bar-fill-accent" :style="{ width: `${b.share_percent}%` }" />
              </div>
              <div class="muted small tabular">مجموع این بازه: {{ formatToman(b.total_toman) }}</div>
            </div>
          </div>
        </article>
      </section>

      <!-- Aggregated Campaigns Progress -->
      <section v-if="report.campaigns.length" class="campaigns-section">
        <div class="section-head">
          <div>
            <h2 class="section-title">عملکرد شفاف پویش‌های نذورات</h2>
            <p class="muted small" style="margin: 2px 0 0">پیشرفت جمعی هر پویش نسبت به هدف تعیین‌شده (بدون افشای هویت فردی)</p>
          </div>
          <RouterLink to="/donations" class="btn btn-outline btn-sm">
            <span>مشارکت در پویش‌ها</span>
            <ArrowLeft :size="14" />
          </RouterLink>
        </div>

        <div class="campaigns-grid">
          <article v-for="c in report.campaigns" :key="c.id" class="card camp-card">
            <div class="camp-top">
              <span class="meta-inline">
                <span>{{ c.category }}</span>
                <span class="meta-sep">·</span>
                <span>{{ c.is_active ? 'فعال' : 'پایان‌یافته' }}</span>
              </span>
              <strong class="camp-pct tabular">{{ formatNumberFa(c.progress_percent) }}٪</strong>
            </div>

            <h3 class="camp-title">{{ c.title }}</h3>

            <div class="bar-track" style="height: 9px">
              <div class="bar-fill bar-fill-primary" :style="{ width: `${c.progress_percent}%` }" />
            </div>

            <div class="camp-nums tabular">
              <div>
                <span class="muted small">جذب‌شده: </span>
                <strong>{{ formatToman(c.collected_amount_toman) }}</strong>
              </div>
              <div v-if="c.goal_amount_toman > 0" class="muted small">
                هدف: {{ formatToman(c.goal_amount_toman) }}
              </div>
            </div>

            <div class="camp-foot">
              <span class="muted small tabular">{{ formatNumberFa(c.contributions_count) }} مشارکت مردمی</span>
              <RouterLink
                v-if="c.is_active"
                :to="`/donations?campaign=${c.slug}`"
                class="camp-link"
              >
                حمایت از این پویش <ArrowLeft :size="13" />
              </RouterLink>
            </div>
          </article>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.tr-hero {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hero-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  flex-wrap: wrap;
}

.hero-copy {
  max-width: 66ch;
}

.kicker-line {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--primary);
}

.page-title {
  margin: 8px 0 8px;
  font-size: clamp(1.45rem, 2.5vw, 2rem);
  font-weight: 800;
  line-height: 1.35;
}

.hero-desc {
  margin: 0;
  line-height: 1.85;
  font-size: 0.92rem;
}

.hero-tools {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.tr-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
}

.filter-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.date-filters {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-top: 18px;
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px;
}

.kpi-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.kpi-ico {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.kpi-ico-primary {
  background: var(--primary-soft);
  color: var(--primary);
}

.kpi-ico-accent {
  background: var(--accent-soft);
  color: var(--accent);
}

.kpi-val {
  font-size: clamp(1.1rem, 1.5vw, 1.35rem);
  font-weight: 800;
  color: var(--text-main);
}

.charts-grid-main {
  display: grid;
  grid-template-columns: 1.45fr 1fr;
  gap: 16px;
  margin-top: 18px;
}

.charts-grid-two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 18px;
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
  margin-bottom: 14px;
}

.chart-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.chart-legend {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 3px;
  display: inline-block;
}

.dot-primary {
  background: var(--primary);
}

.dot-accent {
  background: var(--accent);
}

.month-spotlight {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--bg-subtle);
  margin-bottom: 14px;
  font-size: 0.86rem;
}

.empty-chart {
  padding: 36px 0;
  text-align: center;
  font-size: 0.9rem;
}

.monthly-bars {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  height: 210px;
  overflow-x: auto;
  padding-top: 6px;
}

.m-col {
  flex: 1;
  min-width: 62px;
  height: 100%;
  border: 1px solid transparent;
  background: transparent;
  border-radius: 10px;
  padding: 6px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  color: inherit;
  font-family: inherit;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.m-col:hover,
.m-col-active {
  background: var(--bg-subtle);
  border-color: var(--border-color);
}

.m-val {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--text-muted);
}

.m-track {
  flex: 1;
  width: 100%;
  max-width: 30px;
  border-radius: 8px;
  background: var(--bg-subtle);
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}

.m-stack {
  width: 100%;
  display: flex;
  flex-direction: column;
  border-radius: 8px 8px 0 0;
  overflow: hidden;
}

.m-seg-donation {
  background: var(--primary);
}

.m-seg-event {
  background: var(--accent);
}

.m-lbl {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text-muted);
  white-space: nowrap;
}

/* Donut Chart */
.donut-layout {
  display: flex;
  align-items: center;
  gap: 22px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.donut-wrap {
  position: relative;
  width: 152px;
  height: 152px;
  flex-shrink: 0;
  margin-inline: auto;
}

.donut-svg {
  width: 100%;
  height: 100%;
}

.donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.donut-center strong {
  font-size: 1.3rem;
  font-weight: 800;
}

.donut-legend-list {
  flex: 1;
  min-width: 190px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.donut-legend-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.donut-legend-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.dl-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  font-size: 0.88rem;
}

/* Horizontal Share Bars */
.bars-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.bar-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bar-meta {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  font-size: 0.88rem;
}

.bar-track {
  height: 8px;
  border-radius: 999px;
  background: var(--bg-subtle);
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.35s ease;
}

.bar-fill-primary {
  background: var(--primary);
}

.bar-fill-accent {
  background: var(--accent);
}

/* Campaigns Grid */
.campaigns-section {
  margin-top: 26px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.section-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
}

.campaigns-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.camp-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.camp-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.camp-pct {
  font-size: 0.88rem;
  color: var(--primary);
}

.camp-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  line-height: 1.45;
}

.camp-nums {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 0.84rem;
}

.camp-foot {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.camp-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--primary);
}

.camp-link:hover {
  text-decoration: underline;
}

.muted {
  color: var(--text-muted);
}

.small {
  font-size: 0.81rem;
}

@media (max-width: 1024px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .charts-grid-main,
  .charts-grid-two {
    grid-template-columns: 1fr;
  }
  .campaigns-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .kpi-grid,
  .campaigns-grid {
    grid-template-columns: 1fr;
  }
  .hero-tools {
    align-items: flex-start;
  }
}
</style>
