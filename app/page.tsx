'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { getSchedule, getScheduleLogs, pauseSchedule, resumeSchedule, triggerScheduleNow, cronToHuman } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RiDashboardLine, RiStockLine, RiFileList3Line, RiSettings4Line, RiAddLine, RiDeleteBinLine, RiPlayLine, RiPauseLine, RiRefreshLine, RiArrowDownSLine, RiArrowUpSLine, RiMailLine, RiTimeLine, RiBarChartLine, RiLineChartLine, RiCheckLine, RiCloseLine, RiLoader4Line } from 'react-icons/ri'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface NewsItem {
  headline: string
  description: string
}

interface StockReport {
  ticker: string
  company_name: string
  sentiment_score: number
  sentiment_label: string
  technical_signal: string
  current_price: string
  price_change_pct: string
  key_news: NewsItem[]
  rsi: string
  macd: string
  moving_averages: string
  support_level: string
  resistance_level: string
  actionable_highlights: string[]
}

interface ReportSummary {
  date: string
  stocks_analyzed: number
  overall_market_sentiment: string
  delivery_status: string
  recipient_email: string
}

interface ManagerResponse {
  report_summary: ReportSummary
  stock_reports: StockReport[]
}

interface WatchlistItem {
  ticker: string
  companyName: string
  dateAdded: string
}

interface SavedReport {
  id: string
  date: string
  deliveryStatus: string
  sentiment: string
  stocksAnalyzed: number
  data: ManagerResponse
}

interface AppSettings {
  recipientEmail: string
  scheduleHour: string
  scheduleMinute: string
  timezone: string
  includeNews: boolean
  includeTechnical: boolean
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MANAGER_AGENT_ID = '699982ce734fd2b9b899426e'
const SCHEDULE_ID = '699982d4399dfadeac37e694'

const DEFAULT_WATCHLIST: WatchlistItem[] = [
  { ticker: 'AAPL', companyName: 'Apple Inc.', dateAdded: '2025-01-15' },
  { ticker: 'GOOGL', companyName: 'Alphabet Inc.', dateAdded: '2025-01-15' },
  { ticker: 'MSFT', companyName: 'Microsoft Corporation', dateAdded: '2025-01-15' },
  { ticker: 'TSLA', companyName: 'Tesla Inc.', dateAdded: '2025-01-15' },
  { ticker: 'NVDA', companyName: 'NVIDIA Corporation', dateAdded: '2025-01-15' },
]

const DEFAULT_SETTINGS: AppSettings = {
  recipientEmail: '',
  scheduleHour: '8',
  scheduleMinute: '0',
  timezone: 'America/New_York',
  includeNews: true,
  includeTechnical: true,
}

const TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'UTC',
]

const SAMPLE_REPORT: ManagerResponse = {
  report_summary: {
    date: '2025-02-21',
    stocks_analyzed: 5,
    overall_market_sentiment: 'Moderately Bullish',
    delivery_status: 'Sent',
    recipient_email: 'investor@example.com',
  },
  stock_reports: [
    {
      ticker: 'AAPL',
      company_name: 'Apple Inc.',
      sentiment_score: 0.72,
      sentiment_label: 'Positive',
      technical_signal: 'Buy',
      current_price: '$189.45',
      price_change_pct: '+1.23%',
      key_news: [
        { headline: 'Apple Vision Pro Sales Exceed Expectations', description: 'Q4 revenue from Vision Pro surpassed analyst estimates by 15%, driving renewed investor confidence.' },
        { headline: 'Services Revenue Hits Record High', description: 'Apple Services division reported $24.2B in quarterly revenue, marking 18% year-over-year growth.' },
      ],
      rsi: '58.3',
      macd: 'Bullish Crossover',
      moving_averages: 'Above 50-day and 200-day SMA',
      support_level: '$182.50',
      resistance_level: '$195.00',
      actionable_highlights: ['Strong buy signal on MACD crossover', 'Services growth accelerating', 'Watch for breakout above $195 resistance'],
    },
    {
      ticker: 'GOOGL',
      company_name: 'Alphabet Inc.',
      sentiment_score: 0.65,
      sentiment_label: 'Positive',
      technical_signal: 'Hold',
      current_price: '$174.82',
      price_change_pct: '+0.45%',
      key_news: [
        { headline: 'Gemini AI Adoption Grows Across Enterprise', description: 'Google Cloud revenue boosted by Gemini AI integration, with 40% growth in enterprise contracts.' },
      ],
      rsi: '52.1',
      macd: 'Neutral',
      moving_averages: 'Trading near 50-day SMA',
      support_level: '$168.00',
      resistance_level: '$180.00',
      actionable_highlights: ['Cloud revenue growth is a catalyst', 'Consolidating near resistance', 'Wait for confirmed breakout'],
    },
    {
      ticker: 'MSFT',
      company_name: 'Microsoft Corporation',
      sentiment_score: 0.78,
      sentiment_label: 'Positive',
      technical_signal: 'Strong Buy',
      current_price: '$425.60',
      price_change_pct: '+2.10%',
      key_news: [
        { headline: 'Azure Revenue Surges on AI Demand', description: 'Microsoft Azure cloud posted 35% growth, primarily driven by AI workloads and Copilot enterprise deployments.' },
        { headline: 'Copilot Reaches 100M Users', description: 'Microsoft 365 Copilot has crossed the 100 million active user milestone ahead of schedule.' },
      ],
      rsi: '63.7',
      macd: 'Strong Bullish',
      moving_averages: 'Well above 50-day and 200-day SMA',
      support_level: '$410.00',
      resistance_level: '$440.00',
      actionable_highlights: ['Strongest technical setup among FAANG', 'AI monetization is accelerating', 'Consider adding on any pullback to $415'],
    },
    {
      ticker: 'TSLA',
      company_name: 'Tesla Inc.',
      sentiment_score: 0.38,
      sentiment_label: 'Mixed',
      technical_signal: 'Sell',
      current_price: '$215.30',
      price_change_pct: '-3.45%',
      key_news: [
        { headline: 'Tesla Faces Increased Competition in China', description: 'BYD and NIO continue to gain market share in China, pressuring Tesla margins in its second-largest market.' },
      ],
      rsi: '35.2',
      macd: 'Bearish Divergence',
      moving_averages: 'Below 50-day SMA, near 200-day SMA',
      support_level: '$200.00',
      resistance_level: '$230.00',
      actionable_highlights: ['Approaching oversold territory', 'Watch $200 support level closely', 'Reduced margin guidance is a concern'],
    },
    {
      ticker: 'NVDA',
      company_name: 'NVIDIA Corporation',
      sentiment_score: 0.85,
      sentiment_label: 'Very Positive',
      technical_signal: 'Strong Buy',
      current_price: '$875.40',
      price_change_pct: '+4.20%',
      key_news: [
        { headline: 'NVIDIA Blackwell GPU Demand Outstrips Supply', description: 'Data center customers have placed orders exceeding current Blackwell production capacity through 2026.' },
        { headline: 'Record Quarterly Revenue of $35.1B', description: 'NVIDIA beat consensus estimates with record revenue, driven by unprecedented AI infrastructure spending.' },
      ],
      rsi: '71.5',
      macd: 'Very Bullish',
      moving_averages: 'Far above all major moving averages',
      support_level: '$820.00',
      resistance_level: '$900.00',
      actionable_highlights: ['Momentum remains strong despite elevated RSI', 'AI capex cycle has years to run', 'Consider taking partial profits near $900'],
    },
  ],
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-medium">{part}</strong> : part)
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-medium text-sm mt-3 mb-1 tracking-wide">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-medium text-base mt-3 mb-1 tracking-wide">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-medium text-lg mt-4 mb-2 tracking-wide">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function getSentimentColor(label: string): string {
  const l = (label ?? '').toLowerCase()
  if (l.includes('very positive') || l.includes('strong')) return 'bg-emerald-100 text-emerald-800 border-emerald-200'
  if (l.includes('positive') || l.includes('bullish')) return 'bg-green-100 text-green-800 border-green-200'
  if (l.includes('negative') || l.includes('bearish')) return 'bg-red-100 text-red-800 border-red-200'
  if (l.includes('mixed') || l.includes('neutral')) return 'bg-amber-100 text-amber-800 border-amber-200'
  return 'bg-muted text-muted-foreground'
}

function getSignalColor(signal: string): string {
  const s = (signal ?? '').toLowerCase()
  if (s.includes('strong buy')) return 'bg-emerald-100 text-emerald-800 border-emerald-200'
  if (s.includes('buy')) return 'bg-green-100 text-green-800 border-green-200'
  if (s.includes('sell')) return 'bg-red-100 text-red-800 border-red-200'
  if (s.includes('hold')) return 'bg-amber-100 text-amber-800 border-amber-200'
  return 'bg-muted text-muted-foreground'
}

function getPriceChangeColor(pct: string): string {
  const p = pct ?? ''
  if (p.startsWith('+')) return 'text-green-700'
  if (p.startsWith('-')) return 'text-red-700'
  return 'text-foreground'
}

function parseManagerResponse(raw: unknown): ManagerResponse | null {
  if (!raw) return null
  let data: unknown = raw
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return null }
  }
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>
    if (obj.report_summary) return data as ManagerResponse
    if (obj.result && typeof obj.result === 'object') {
      const inner = obj.result as Record<string, unknown>
      if (inner.report_summary) return obj.result as ManagerResponse
    }
    if (obj.response && typeof obj.response === 'object') {
      const resp = obj.response as Record<string, unknown>
      if (resp.result && typeof resp.result === 'object') {
        const innerResult = resp.result as Record<string, unknown>
        if (innerResult.report_summary) return resp.result as ManagerResponse
      }
    }
  }
  return null
}

function generateReportId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const stored = localStorage.getItem(key)
    if (stored) return JSON.parse(stored)
  } catch {}
  return fallback
}

function saveToStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-medium mb-2 tracking-wide">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground text-sm tracking-wider uppercase">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

type NavView = 'dashboard' | 'watchlist' | 'history' | 'settings'

function AppSidebar({ activeView, onNavigate, scheduleStatus }: { activeView: NavView; onNavigate: (v: NavView) => void; scheduleStatus: string }) {
  const navItems: { id: NavView; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <RiDashboardLine className="w-5 h-5" /> },
    { id: 'watchlist', label: 'Watchlist', icon: <RiStockLine className="w-5 h-5" /> },
    { id: 'history', label: 'Report History', icon: <RiFileList3Line className="w-5 h-5" /> },
    { id: 'settings', label: 'Settings', icon: <RiSettings4Line className="w-5 h-5" /> },
  ]

  return (
    <div className="w-64 min-h-screen border-r border-border flex flex-col shrink-0" style={{ backgroundColor: 'hsl(30 8% 97%)' }}>
      <div className="p-8 pb-6">
        <h1 className="font-serif text-xl tracking-widest uppercase text-foreground">StockPulse</h1>
        <p className="text-xs text-muted-foreground tracking-wider mt-1 uppercase">Portfolio Intelligence</p>
      </div>
      <Separator />
      <nav className="flex-1 py-6">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            className={`w-full flex items-center gap-3 px-8 py-3 text-sm tracking-wider uppercase transition-all duration-200 ${activeView === item.id ? 'border-l-2 border-primary bg-muted/50 text-foreground' : 'border-l-2 border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'}`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <Separator />
      <div className="p-6">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${scheduleStatus === 'active' ? 'bg-green-500' : scheduleStatus === 'paused' ? 'bg-amber-500' : 'bg-muted-foreground'}`} />
          <span className="text-xs text-muted-foreground tracking-wider uppercase">
            Schedule {scheduleStatus === 'active' ? 'Active' : scheduleStatus === 'paused' ? 'Paused' : 'Unknown'}
          </span>
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <Card className="border border-border">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground tracking-wider uppercase mb-2">{label}</p>
            <p className="text-lg font-medium tracking-wide">{value}</p>
          </div>
          <div className="text-muted-foreground">{icon}</div>
        </div>
      </CardContent>
    </Card>
  )
}

function StockReportCard({ report, defaultExpanded }: { report: StockReport; defaultExpanded?: boolean }) {
  const [expanded, setExpanded] = useState(defaultExpanded ?? false)

  return (
    <Card className="border border-border">
      <CardContent className="p-0">
        <button onClick={() => setExpanded(!expanded)} className="w-full p-6 flex items-center justify-between text-left">
          <div className="flex items-center gap-6">
            <div>
              <div className="flex items-center gap-3">
                <span className="font-medium text-base tracking-wider">{report?.ticker ?? 'N/A'}</span>
                <span className="text-sm text-muted-foreground">{report?.company_name ?? ''}</span>
              </div>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-sm font-medium">{report?.current_price ?? '--'}</span>
                <span className={`text-sm ${getPriceChangeColor(report?.price_change_pct ?? '')}`}>{report?.price_change_pct ?? '--'}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1 text-xs tracking-wider uppercase border ${getSentimentColor(report?.sentiment_label ?? '')}`}>{report?.sentiment_label ?? 'N/A'}</span>
            <span className={`px-3 py-1 text-xs tracking-wider uppercase border ${getSignalColor(report?.technical_signal ?? '')}`}>{report?.technical_signal ?? 'N/A'}</span>
            {expanded ? <RiArrowUpSLine className="w-5 h-5 text-muted-foreground" /> : <RiArrowDownSLine className="w-5 h-5 text-muted-foreground" />}
          </div>
        </button>
        {expanded && (
          <div className="px-6 pb-6 border-t border-border pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h4 className="text-xs tracking-wider uppercase text-muted-foreground mb-4">Technical Indicators</h4>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">RSI</span>
                    <span>{report?.rsi ?? '--'}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">MACD</span>
                    <span>{report?.macd ?? '--'}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Moving Averages</span>
                    <span className="text-right max-w-[200px]">{report?.moving_averages ?? '--'}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Support</span>
                    <span>{report?.support_level ?? '--'}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Resistance</span>
                    <span>{report?.resistance_level ?? '--'}</span>
                  </div>
                </div>
                <div className="mt-6">
                  <p className="text-xs text-muted-foreground tracking-wider uppercase mb-2">Sentiment Score</p>
                  <div className="w-full bg-muted h-2">
                    <div className="h-2 bg-primary transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, (report?.sentiment_score ?? 0) * 100))}%` }} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{((report?.sentiment_score ?? 0) * 100).toFixed(0)}%</p>
                </div>
              </div>
              <div>
                <h4 className="text-xs tracking-wider uppercase text-muted-foreground mb-4">Key News</h4>
                <div className="space-y-4">
                  {Array.isArray(report?.key_news) && report.key_news.map((news, i) => (
                    <div key={i}>
                      <p className="text-sm font-medium">{news?.headline ?? ''}</p>
                      <p className="text-xs text-muted-foreground mt-1">{news?.description ?? ''}</p>
                    </div>
                  ))}
                  {(!Array.isArray(report?.key_news) || report.key_news.length === 0) && (
                    <p className="text-sm text-muted-foreground">No news available</p>
                  )}
                </div>
                <h4 className="text-xs tracking-wider uppercase text-muted-foreground mb-3 mt-6">Actionable Highlights</h4>
                <ul className="space-y-2">
                  {Array.isArray(report?.actionable_highlights) && report.actionable_highlights.map((h, i) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <RiCheckLine className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                      <span>{h}</span>
                    </li>
                  ))}
                  {(!Array.isArray(report?.actionable_highlights) || report.actionable_highlights.length === 0) && (
                    <p className="text-sm text-muted-foreground">No highlights available</p>
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function DashboardView({
  watchlist,
  latestReport,
  isAnalyzing,
  onRunAnalysis,
  sampleMode,
  schedule,
  analysisError,
  activeAgentId,
}: {
  watchlist: WatchlistItem[]
  latestReport: ManagerResponse | null
  isAnalyzing: boolean
  onRunAnalysis: () => void
  sampleMode: boolean
  schedule: Schedule | null
  analysisError: string | null
  activeAgentId: string | null
}) {
  const reportData = sampleMode && !latestReport ? SAMPLE_REPORT : latestReport
  const stockReports = Array.isArray(reportData?.stock_reports) ? reportData.stock_reports : []
  const summary = reportData?.report_summary

  const nextRunDisplay = schedule?.next_run_time ? new Date(schedule.next_run_time).toLocaleString() : '--'
  const lastReportDisplay = summary?.date ?? '--'
  const sentimentDisplay = summary?.overall_market_sentiment ?? '--'

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-medium tracking-wider">Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1">Portfolio overview and latest analysis</p>
        </div>
        <Button onClick={onRunAnalysis} disabled={isAnalyzing || watchlist.length === 0} className="tracking-wider uppercase text-xs px-6 py-5 bg-primary text-primary-foreground hover:bg-primary/90">
          {isAnalyzing ? (
            <span className="flex items-center"><RiLoader4Line className="w-4 h-4 mr-2 animate-spin" /> Analyzing...</span>
          ) : (
            <span className="flex items-center"><RiPlayLine className="w-4 h-4 mr-2" /> Run Analysis Now</span>
          )}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Stocks Tracked" value={String(watchlist.length)} icon={<RiStockLine className="w-5 h-5" />} />
        <StatCard label="Last Report" value={lastReportDisplay} icon={<RiFileList3Line className="w-5 h-5" />} />
        <StatCard label="Next Scheduled" value={nextRunDisplay} icon={<RiTimeLine className="w-5 h-5" />} />
        <StatCard label="Market Sentiment" value={sentimentDisplay} icon={<RiBarChartLine className="w-5 h-5" />} />
      </div>

      {isAnalyzing && (
        <Card className="border border-border">
          <CardContent className="p-12 text-center">
            <RiLoader4Line className="w-8 h-8 mx-auto mb-4 animate-spin text-primary" />
            <p className="text-sm tracking-wider uppercase text-muted-foreground">Analyzing your portfolio</p>
            <p className="text-xs text-muted-foreground mt-2">This may take a few minutes. The manager agent is coordinating sentiment and technical analysis.</p>
            {activeAgentId && (
              <p className="text-xs text-muted-foreground mt-1">Active Agent: {activeAgentId}</p>
            )}
          </CardContent>
        </Card>
      )}

      {analysisError && !isAnalyzing && (
        <Card className="border border-destructive/30">
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <RiCloseLine className="w-5 h-5 text-destructive mt-0.5" />
              <div>
                <p className="text-sm font-medium">Analysis Failed</p>
                <p className="text-xs text-muted-foreground mt-1">{analysisError}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {!isAnalyzing && reportData && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm tracking-wider uppercase text-muted-foreground">
              Latest Report {sampleMode && !latestReport ? '(Sample Data)' : ''}
            </h3>
            {summary && (
              <div className="flex items-center gap-4">
                <span className={`px-3 py-1 text-xs tracking-wider uppercase border ${getSentimentColor(summary?.overall_market_sentiment ?? '')}`}>{summary?.overall_market_sentiment ?? ''}</span>
                {summary?.delivery_status && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <RiMailLine className="w-3.5 h-3.5" />
                    <span>{summary.delivery_status}</span>
                  </div>
                )}
                {summary?.recipient_email && (
                  <span className="text-xs text-muted-foreground">{summary.recipient_email}</span>
                )}
              </div>
            )}
          </div>
          <div className="space-y-3">
            {stockReports.map((report, i) => (
              <StockReportCard key={report?.ticker ?? i} report={report} defaultExpanded={i === 0} />
            ))}
          </div>
        </div>
      )}

      {!isAnalyzing && !reportData && !analysisError && (
        <Card className="border border-border">
          <CardContent className="p-12 text-center">
            <RiLineChartLine className="w-10 h-10 mx-auto mb-4 text-muted-foreground" />
            <p className="text-sm tracking-wider uppercase text-muted-foreground mb-2">No reports yet</p>
            <p className="text-xs text-muted-foreground">Click &quot;Run Analysis Now&quot; to generate your first stock analysis report, or enable sample data to preview the interface.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function WatchlistView({ watchlist, setWatchlist }: { watchlist: WatchlistItem[]; setWatchlist: (w: WatchlistItem[]) => void }) {
  const [newTicker, setNewTicker] = useState('')
  const [newCompany, setNewCompany] = useState('')

  const handleAdd = () => {
    const ticker = newTicker.trim().toUpperCase()
    if (!ticker) return
    if (watchlist.some((w) => w.ticker === ticker)) return
    const updated = [...watchlist, { ticker, companyName: newCompany.trim() || ticker, dateAdded: new Date().toISOString().split('T')[0] }]
    setWatchlist(updated)
    saveToStorage('sp_watchlist', updated)
    setNewTicker('')
    setNewCompany('')
  }

  const handleRemove = (ticker: string) => {
    const updated = watchlist.filter((w) => w.ticker !== ticker)
    setWatchlist(updated)
    saveToStorage('sp_watchlist', updated)
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-medium tracking-wider">Watchlist</h2>
        <p className="text-sm text-muted-foreground mt-1">Manage the stocks you want to track and analyze</p>
      </div>

      <Card className="border border-border">
        <CardContent className="p-6">
          <div className="flex gap-3">
            <div className="flex-1">
              <Label className="text-xs tracking-wider uppercase text-muted-foreground">Ticker Symbol</Label>
              <Input value={newTicker} onChange={(e) => setNewTicker(e.target.value)} placeholder="e.g. AAPL" className="mt-1 uppercase" onKeyDown={(e) => { if (e.key === 'Enter') handleAdd() }} />
            </div>
            <div className="flex-1">
              <Label className="text-xs tracking-wider uppercase text-muted-foreground">Company Name (optional)</Label>
              <Input value={newCompany} onChange={(e) => setNewCompany(e.target.value)} placeholder="e.g. Apple Inc." className="mt-1" onKeyDown={(e) => { if (e.key === 'Enter') handleAdd() }} />
            </div>
            <div className="flex items-end">
              <Button onClick={handleAdd} disabled={!newTicker.trim()} className="tracking-wider uppercase text-xs px-6 bg-primary text-primary-foreground hover:bg-primary/90">
                <RiAddLine className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {watchlist.length > 0 ? (
        <Card className="border border-border">
          <CardContent className="p-0">
            <div className="grid grid-cols-4 px-6 py-3 border-b border-border text-xs tracking-wider uppercase text-muted-foreground">
              <span>Ticker</span>
              <span>Company</span>
              <span>Date Added</span>
              <span className="text-right">Action</span>
            </div>
            {watchlist.map((item) => (
              <div key={item.ticker} className="grid grid-cols-4 px-6 py-4 border-b border-border last:border-b-0 items-center">
                <span className="font-medium tracking-wider">{item.ticker}</span>
                <span className="text-sm text-muted-foreground">{item.companyName}</span>
                <span className="text-sm text-muted-foreground">{item.dateAdded}</span>
                <div className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => handleRemove(item.ticker)} className="text-muted-foreground hover:text-destructive">
                    <RiDeleteBinLine className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : (
        <Card className="border border-border">
          <CardContent className="p-12 text-center">
            <RiStockLine className="w-10 h-10 mx-auto mb-4 text-muted-foreground" />
            <p className="text-sm tracking-wider uppercase text-muted-foreground mb-2">No stocks in watchlist</p>
            <p className="text-xs text-muted-foreground">Add ticker symbols above to begin tracking stocks.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function HistoryView({ reports, sampleMode }: { reports: SavedReport[]; sampleMode: boolean }) {
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const displayReports: SavedReport[] = sampleMode && reports.length === 0
    ? [{ id: 'sample-1', date: '2025-02-21', deliveryStatus: 'Sent', sentiment: 'Moderately Bullish', stocksAnalyzed: 5, data: SAMPLE_REPORT }]
    : reports

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-medium tracking-wider">Report History</h2>
        <p className="text-sm text-muted-foreground mt-1">Browse past stock analysis reports</p>
      </div>

      {displayReports.length > 0 ? (
        <div className="space-y-4">
          {displayReports.map((r) => {
            const isExpanded = expandedId === r.id
            const stockReports = Array.isArray(r.data?.stock_reports) ? r.data.stock_reports : []
            return (
              <Card key={r.id} className="border border-border">
                <CardContent className="p-0">
                  <button onClick={() => setExpandedId(isExpanded ? null : r.id)} className="w-full p-6 flex items-center justify-between text-left">
                    <div className="flex items-center gap-6">
                      <div className="text-center min-w-[100px]">
                        <p className="text-base font-medium">{r.date}</p>
                        <p className="text-xs text-muted-foreground tracking-wider uppercase">{r.stocksAnalyzed} stocks</p>
                      </div>
                      <Separator orientation="vertical" className="h-10" />
                      <div>
                        <span className={`px-3 py-1 text-xs tracking-wider uppercase border ${getSentimentColor(r.sentiment)}`}>{r.sentiment}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <RiMailLine className="w-3.5 h-3.5" />
                        <span>{r.deliveryStatus}</span>
                      </div>
                      {isExpanded ? <RiArrowUpSLine className="w-5 h-5 text-muted-foreground" /> : <RiArrowDownSLine className="w-5 h-5 text-muted-foreground" />}
                    </div>
                  </button>
                  {isExpanded && (
                    <div className="px-6 pb-6 border-t border-border pt-6 space-y-3">
                      {stockReports.map((sr, i) => (
                        <StockReportCard key={sr?.ticker ?? i} report={sr} />
                      ))}
                      {stockReports.length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-4">No stock reports in this analysis.</p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card className="border border-border">
          <CardContent className="p-12 text-center">
            <RiFileList3Line className="w-10 h-10 mx-auto mb-4 text-muted-foreground" />
            <p className="text-sm tracking-wider uppercase text-muted-foreground mb-2">No report history</p>
            <p className="text-xs text-muted-foreground">Reports will appear here after you run an analysis from the Dashboard.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function SettingsView({
  settings,
  setSettings,
  schedule,
  scheduleLoading,
  scheduleLogs,
  onToggleSchedule,
  onTriggerNow,
  onRefreshSchedule,
}: {
  settings: AppSettings
  setSettings: (s: AppSettings) => void
  schedule: Schedule | null
  scheduleLoading: boolean
  scheduleLogs: ExecutionLog[]
  onToggleSchedule: () => void
  onTriggerNow: () => void
  onRefreshSchedule: () => void
}) {
  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    saveToStorage('sp_settings', settings)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const isValidEmail = (email: string) => !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-medium tracking-wider">Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">Configure your report preferences and schedule</p>
      </div>

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="border border-border bg-secondary/50">
          <TabsTrigger value="general" className="tracking-wider uppercase text-xs data-[state=active]:bg-card">General</TabsTrigger>
          <TabsTrigger value="schedule" className="tracking-wider uppercase text-xs data-[state=active]:bg-card">Schedule</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="mt-6 space-y-6">
          <Card className="border border-border">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm tracking-wider uppercase font-medium">Email Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-xs tracking-wider uppercase text-muted-foreground">Recipient Email</Label>
                <Input
                  type="email"
                  value={settings.recipientEmail}
                  onChange={(e) => setSettings({ ...settings, recipientEmail: e.target.value })}
                  placeholder="your@email.com"
                  className={`mt-1 ${!isValidEmail(settings.recipientEmail) ? 'border-destructive' : ''}`}
                />
                {!isValidEmail(settings.recipientEmail) && (
                  <p className="text-xs text-destructive mt-1">Please enter a valid email address</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm tracking-wider uppercase font-medium">Report Preferences</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm">Include News and Sentiment</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">Analyze news headlines and market sentiment for each stock</p>
                </div>
                <Switch checked={settings.includeNews} onCheckedChange={(checked) => setSettings({ ...settings, includeNews: checked })} />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm">Include Technical Indicators</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">RSI, MACD, moving averages, support and resistance levels</p>
                </div>
                <Switch checked={settings.includeTechnical} onCheckedChange={(checked) => setSettings({ ...settings, includeTechnical: checked })} />
              </div>
            </CardContent>
          </Card>

          <Button onClick={handleSave} className="tracking-wider uppercase text-xs px-8 bg-primary text-primary-foreground hover:bg-primary/90">
            {saved ? <span className="flex items-center"><RiCheckLine className="w-4 h-4 mr-2" /> Saved</span> : 'Save Settings'}
          </Button>
        </TabsContent>

        <TabsContent value="schedule" className="mt-6 space-y-6">
          <Card className="border border-border">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm tracking-wider uppercase font-medium">Schedule Management</CardTitle>
                <Button variant="ghost" size="sm" onClick={onRefreshSchedule} disabled={scheduleLoading} className="text-xs">
                  <RiRefreshLine className={`w-4 h-4 ${scheduleLoading ? 'animate-spin' : ''}`} />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {schedule ? (
                <>
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-xs tracking-wider uppercase text-muted-foreground mb-1">Status</p>
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${schedule.is_active ? 'bg-green-500' : 'bg-amber-500'}`} />
                        <span className="text-sm">{schedule.is_active ? 'Active' : 'Paused'}</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs tracking-wider uppercase text-muted-foreground mb-1">Frequency</p>
                      <p className="text-sm">{schedule?.cron_expression ? cronToHuman(schedule.cron_expression) : '--'}</p>
                    </div>
                    <div>
                      <p className="text-xs tracking-wider uppercase text-muted-foreground mb-1">Next Run</p>
                      <p className="text-sm">{schedule.next_run_time ? new Date(schedule.next_run_time).toLocaleString() : '--'}</p>
                    </div>
                    <div>
                      <p className="text-xs tracking-wider uppercase text-muted-foreground mb-1">Last Run</p>
                      <p className="text-sm">{schedule.last_run_at ? new Date(schedule.last_run_at).toLocaleString() : '--'}</p>
                    </div>
                    <div>
                      <p className="text-xs tracking-wider uppercase text-muted-foreground mb-1">Timezone</p>
                      <p className="text-sm">{schedule.timezone ?? '--'}</p>
                    </div>
                    <div>
                      <p className="text-xs tracking-wider uppercase text-muted-foreground mb-1">Last Run Status</p>
                      <p className="text-sm">{schedule.last_run_success === null ? '--' : schedule.last_run_success ? 'Success' : 'Failed'}</p>
                    </div>
                  </div>
                  <Separator />
                  <div className="flex gap-3">
                    <Button onClick={onToggleSchedule} disabled={scheduleLoading} variant="outline" className="tracking-wider uppercase text-xs">
                      {scheduleLoading ? (
                        <RiLoader4Line className="w-4 h-4 mr-2 animate-spin" />
                      ) : schedule.is_active ? (
                        <RiPauseLine className="w-4 h-4 mr-2" />
                      ) : (
                        <RiPlayLine className="w-4 h-4 mr-2" />
                      )}
                      {schedule.is_active ? 'Pause Schedule' : 'Resume Schedule'}
                    </Button>
                    <Button onClick={onTriggerNow} disabled={scheduleLoading} className="tracking-wider uppercase text-xs bg-primary text-primary-foreground hover:bg-primary/90">
                      <RiPlayLine className="w-4 h-4 mr-2" /> Trigger Now
                    </Button>
                  </div>
                </>
              ) : (
                <div className="text-center py-6">
                  {scheduleLoading ? (
                    <RiLoader4Line className="w-6 h-6 mx-auto animate-spin text-muted-foreground" />
                  ) : (
                    <p className="text-sm text-muted-foreground">Schedule data unavailable. Click refresh to retry.</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border border-border">
            <CardHeader className="pb-4">
              <CardTitle className="text-sm tracking-wider uppercase font-medium">Preferred Schedule Time</CardTitle>
              <p className="text-xs text-muted-foreground">Configure when you would like reports to be generated</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label className="text-xs tracking-wider uppercase text-muted-foreground">Hour</Label>
                  <Select value={settings.scheduleHour} onValueChange={(v) => setSettings({ ...settings, scheduleHour: v })}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>{String(i).padStart(2, '0')}:00</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs tracking-wider uppercase text-muted-foreground">Minute</Label>
                  <Select value={settings.scheduleMinute} onValueChange={(v) => setSettings({ ...settings, scheduleMinute: v })}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['0', '15', '30', '45'].map((m) => (
                        <SelectItem key={m} value={m}>:{m.padStart(2, '0')}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs tracking-wider uppercase text-muted-foreground">Timezone</Label>
                  <Select value={settings.timezone} onValueChange={(v) => setSettings({ ...settings, timezone: v })}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TIMEZONES.map((tz) => (
                        <SelectItem key={tz} value={tz}>{tz.replace(/_/g, ' ')}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={handleSave} className="tracking-wider uppercase text-xs px-8 bg-primary text-primary-foreground hover:bg-primary/90">
                {saved ? <span className="flex items-center"><RiCheckLine className="w-4 h-4 mr-2" /> Saved</span> : 'Save Preferences'}
              </Button>
            </CardContent>
          </Card>

          {scheduleLogs.length > 0 && (
            <Card className="border border-border">
              <CardHeader className="pb-4">
                <CardTitle className="text-sm tracking-wider uppercase font-medium">Recent Executions</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="grid grid-cols-4 px-6 py-3 border-b border-border text-xs tracking-wider uppercase text-muted-foreground">
                  <span>Date</span>
                  <span>Status</span>
                  <span>Attempt</span>
                  <span>Response</span>
                </div>
                {scheduleLogs.map((log) => (
                  <div key={log.id} className="grid grid-cols-4 px-6 py-3 border-b border-border last:border-b-0 text-sm items-center">
                    <span className="text-muted-foreground text-xs">{log.executed_at ? new Date(log.executed_at).toLocaleString() : '--'}</span>
                    <span>
                      <span className={`px-2 py-0.5 text-xs border ${log.success ? 'bg-green-100 text-green-800 border-green-200' : 'bg-red-100 text-red-800 border-red-200'}`}>
                        {log.success ? 'Success' : 'Failed'}
                      </span>
                    </span>
                    <span className="text-muted-foreground text-xs">{log.attempt ?? '--'}/{log.max_attempts ?? '--'}</span>
                    <span className="text-muted-foreground text-xs truncate">{log.error_message ?? 'OK'}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}

function AgentStatusBar({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Stock Analysis Manager', purpose: 'Orchestrates analysis workflow' },
    { id: '6999829966df46343521c134', name: 'News & Sentiment Agent', purpose: 'Analyzes news sentiment' },
    { id: '699982992654671e440992d2', name: 'Technical Analysis Agent', purpose: 'Computes technical indicators' },
  ]

  return (
    <Card className="border border-border">
      <CardContent className="p-4">
        <p className="text-xs tracking-wider uppercase text-muted-foreground mb-3">Agent Status</p>
        <div className="flex flex-wrap gap-6">
          {agents.map((agent) => (
            <div key={agent.id} className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${activeAgentId === agent.id ? 'bg-primary animate-pulse' : 'bg-muted-foreground/40'}`} />
              <div>
                <p className="text-xs font-medium">{agent.name}</p>
                <p className="text-[10px] text-muted-foreground">{agent.purpose}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function Page() {
  const [activeView, setActiveView] = useState<NavView>('dashboard')
  const [sampleMode, setSampleMode] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [latestReport, setLatestReport] = useState<ManagerResponse | null>(null)

  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([])
  const [reports, setReports] = useState<SavedReport[]>([])
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)

  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])

  // Load from localStorage on mount
  useEffect(() => {
    setWatchlist(loadFromStorage<WatchlistItem[]>('sp_watchlist', DEFAULT_WATCHLIST))
    setReports(loadFromStorage<SavedReport[]>('sp_reports', []))
    setSettings(loadFromStorage<AppSettings>('sp_settings', DEFAULT_SETTINGS))
  }, [])

  // Load schedule data
  const loadSchedule = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const result = await getSchedule(SCHEDULE_ID)
      if (result.success && result.schedule) {
        setSchedule(result.schedule)
      }
    } catch {}

    try {
      const logsResult = await getScheduleLogs(SCHEDULE_ID, { limit: 5 })
      if (logsResult.success && Array.isArray(logsResult.executions)) {
        setScheduleLogs(logsResult.executions)
      }
    } catch {}

    setScheduleLoading(false)
  }, [])

  useEffect(() => {
    loadSchedule()
  }, [loadSchedule])

  const handleToggleSchedule = async () => {
    if (!schedule) return
    setScheduleLoading(true)
    if (schedule.is_active) {
      await pauseSchedule(SCHEDULE_ID)
    } else {
      await resumeSchedule(SCHEDULE_ID)
    }
    // Refresh schedule to sync state
    await loadSchedule()
  }

  const handleTriggerNow = async () => {
    setScheduleLoading(true)
    await triggerScheduleNow(SCHEDULE_ID)
    setScheduleLoading(false)
  }

  const handleRunAnalysis = async () => {
    if (watchlist.length === 0) return
    setIsAnalyzing(true)
    setAnalysisError(null)
    setActiveAgentId(MANAGER_AGENT_ID)

    const tickers = watchlist.map((w) => w.ticker).join(', ')
    let message = `Analyze the following stocks: ${tickers}.`
    if (settings.recipientEmail) {
      message += ` Send the report to: ${settings.recipientEmail}.`
    }
    if (!settings.includeNews) {
      message += ' Skip news and sentiment analysis.'
    }
    if (!settings.includeTechnical) {
      message += ' Skip technical analysis.'
    }

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID)
      setActiveAgentId(null)

      if (result.success) {
        let parsedData: unknown = result?.response?.result
        if (typeof parsedData === 'string') {
          try { parsedData = JSON.parse(parsedData as string) } catch {}
        }

        if (parsedData && typeof parsedData === 'object') {
          const obj = parsedData as Record<string, unknown>
          if (!obj.report_summary) {
            if (obj.result && typeof obj.result === 'object') {
              parsedData = obj.result
            } else if (obj.response && typeof obj.response === 'object') {
              const resp = obj.response as Record<string, unknown>
              if (resp.result) {
                parsedData = resp.result
              }
            }
          }
        }

        const reportData = parseManagerResponse(parsedData)

        if (reportData && reportData.report_summary) {
          setLatestReport(reportData)

          const savedReport: SavedReport = {
            id: generateReportId(),
            date: reportData.report_summary?.date ?? new Date().toISOString().split('T')[0],
            deliveryStatus: reportData.report_summary?.delivery_status ?? 'Unknown',
            sentiment: reportData.report_summary?.overall_market_sentiment ?? 'Unknown',
            stocksAnalyzed: reportData.report_summary?.stocks_analyzed ?? 0,
            data: reportData,
          }
          const updatedReports = [savedReport, ...reports]
          setReports(updatedReports)
          saveToStorage('sp_reports', updatedReports)
        } else {
          setAnalysisError('The analysis completed but the response format was unexpected. Please try again.')
        }
      } else {
        setAnalysisError(result?.error ?? result?.response?.message ?? 'Analysis failed. Please try again.')
      }
    } catch (err) {
      setActiveAgentId(null)
      setAnalysisError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    }

    setIsAnalyzing(false)
  }

  const scheduleStatusLabel = schedule ? (schedule.is_active ? 'active' : 'paused') : 'unknown'

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        <AppSidebar activeView={activeView} onNavigate={setActiveView} scheduleStatus={scheduleStatusLabel} />

        <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
          <header className="border-b border-border px-8 py-4 flex items-center justify-between shrink-0">
            <div />
            <div className="flex items-center gap-4">
              <Label className="text-xs tracking-wider uppercase text-muted-foreground">Sample Data</Label>
              <Switch checked={sampleMode} onCheckedChange={setSampleMode} />
            </div>
          </header>

          <div className="flex-1 overflow-y-auto">
            <main className="p-8 max-w-6xl mx-auto w-full">
              {activeView === 'dashboard' && (
                <DashboardView
                  watchlist={watchlist}
                  latestReport={latestReport}
                  isAnalyzing={isAnalyzing}
                  onRunAnalysis={handleRunAnalysis}
                  sampleMode={sampleMode}
                  schedule={schedule}
                  analysisError={analysisError}
                  activeAgentId={activeAgentId}
                />
              )}

              {activeView === 'watchlist' && (
                <WatchlistView watchlist={watchlist} setWatchlist={setWatchlist} />
              )}

              {activeView === 'history' && (
                <HistoryView reports={reports} sampleMode={sampleMode} />
              )}

              {activeView === 'settings' && (
                <SettingsView
                  settings={settings}
                  setSettings={setSettings}
                  schedule={schedule}
                  scheduleLoading={scheduleLoading}
                  scheduleLogs={scheduleLogs}
                  onToggleSchedule={handleToggleSchedule}
                  onTriggerNow={handleTriggerNow}
                  onRefreshSchedule={loadSchedule}
                />
              )}

              <div className="mt-12 mb-8">
                <AgentStatusBar activeAgentId={activeAgentId} />
              </div>
            </main>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
