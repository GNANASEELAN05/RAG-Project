'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useProjectStore } from '@/hooks/useProjectStore';
import { useAuthStore } from '@/hooks/useAuthStore';
import {
  MessageSquare,
  Users,
  Hash,
  AlertCircle,
  TrendingUp,
  Smile,
  HelpCircle,
  Activity,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Clock,
  ExternalLink,
  LayoutDashboard,
  FolderPlus,
  ShieldAlert,
  CheckCircle,
  Database,
  ChevronLeft,
  Award
} from 'lucide-react';
import { analyticsService, DashboardData, FAQData, TrendData, UnansweredQuery } from '@/services/analytics';
import { evaluationService, EvalMetricsData, RAGEvalLog } from '@/services/evaluation';

export default function DashboardPage() {
  const router = useRouter();
  const hasRedirected = useRef(false);
  const { selectedProjectId, setIsCreateModalOpen } = useProjectStore();
  const { isAuthenticated, isLoading: authLoading } = useAuthStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pollingActive, setPollingActive] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hoveredTrendIndex, setHoveredTrendIndex] = useState<number | null>(null);
  const [expandedFaqIndex, setExpandedFaqIndex] = useState<number | null>(null);

  // RAG Evaluation States
  const [activeTab, setActiveTab] = useState<'analytics' | 'evaluation'>('analytics');
  const [evalData, setEvalData] = useState<EvalMetricsData | null>(null);
  const [evalLogs, setEvalLogs] = useState<RAGEvalLog[]>([]);
  const [evalPage, setEvalPage] = useState(1);
  const [totalEvalCount, setTotalEvalCount] = useState(0);
  const [evalLoading, setEvalLoading] = useState(false);
  const [expandedEvalIndex, setExpandedEvalIndex] = useState<number | null>(null);

  const fetchEvalData = async () => {
    if (!selectedProjectId) return;
    setEvalLoading(true);
    const metrics = await evaluationService.getMetrics(selectedProjectId);
    if (metrics) {
      setEvalData(metrics);
    }
    const logsRes = await evaluationService.getLogs(selectedProjectId, evalPage, 10);
    if (logsRes) {
      setEvalLogs(logsRes.logs);
      setTotalEvalCount(logsRes.total_count);
    }
    setEvalLoading(false);
  };

  useEffect(() => {
    if (activeTab === 'evaluation') {
      fetchEvalData();
    }
  }, [selectedProjectId, activeTab, evalPage]);
  
  const fetchDashboardData = async (showRefreshIndicator = false) => {
    if (!selectedProjectId) return;
    if (showRefreshIndicator) setIsRefreshing(true);
    
    const dashboardData = await analyticsService.getDashboardData(selectedProjectId);
    if (dashboardData) {
      setData(dashboardData);
    }
    setLoading(false);
    setIsRefreshing(false);
  };

  // Poll for data every 5 seconds
  useEffect(() => {
    if (!selectedProjectId) return;
    
    setLoading(true);
    fetchDashboardData();

    const interval = setInterval(() => {
      if (pollingActive) {
        fetchDashboardData(true);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [selectedProjectId, pollingActive]);

  // Safe redirect using useEffect
  useEffect(() => {
    if (!authLoading && !isAuthenticated && !hasRedirected.current) {
      hasRedirected.current = true;
      router.replace('/login');
    }
  }, [authLoading, isAuthenticated, router]);

  if (authLoading) {
    return (
      <div className="flex justify-center items-center p-24">
        <span className="text-slate-500 font-medium">Loading...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center p-24">
        <h2 className="text-xl font-bold mb-4">Authentication Required</h2>
        <button 
          onClick={() => router.push('/login')}
          className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
        >
          Login
        </button>
      </div>
    );
  }

  if (!selectedProjectId) {
    return (
      <div className="w-full py-12 flex flex-col items-center justify-center min-h-[80vh]">
        <div className="w-full max-w-md text-center space-y-6 animate-fade-in">
          <div className="bg-indigo-50 dark:bg-indigo-900/10 w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm border border-indigo-100 dark:border-indigo-900/50">
            <LayoutDashboard className="w-10 h-10 text-indigo-600 dark:text-indigo-400" />
          </div>
          
          <div className="space-y-2">
            <h1 className="text-3xl font-black tracking-tight text-foreground">Welcome to MakeRAG</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              Get started by creating a project to view real-time visitor analytics, upload files, and configure your AI chat system.
            </p>
          </div>

          <div className="pt-4">
            <button 
              onClick={() => setIsCreateModalOpen(true)}
              className="w-full py-4 text-base font-semibold rounded-xl shadow-md hover:shadow-lg hover:scale-[1.02] transition-all flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              <FolderPlus className="w-5 h-5" />
              Create Your First Project
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-10rem)] w-full">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
        <p className="mt-4 text-slate-500 dark:text-slate-400 text-sm font-medium">Loading real-time analytics...</p>
      </div>
    );
  }

  // Summary counts
  const totalQueries = data?.summary.total_queries ?? 0;
  const totalSessions = data?.summary.total_sessions ?? 0;
  const avgChatsPerSession = data?.summary.avg_queries_per_session ?? 0;
  const unansweredCount = data?.summary.unanswered_count ?? 0;

  // Sentiment percentages
  const sentiment = data?.sentiment || { POSITIVE: 0, NEUTRAL: 0, NEGATIVE: 0 };
  const totalSent = sentiment.POSITIVE + sentiment.NEUTRAL + sentiment.NEGATIVE;
  const posPct = totalSent > 0 ? Math.round((sentiment.POSITIVE / totalSent) * 100) : 0;
  const neuPct = totalSent > 0 ? Math.round((sentiment.NEUTRAL / totalSent) * 100) : 0;
  const negPct = totalSent > 0 ? Math.round((sentiment.NEGATIVE / totalSent) * 100) : 0;

  // Determine dominant sentiment
  let dominantSentiment = 'Neutral';
  let dominantColor = 'text-slate-500';
  if (sentiment.POSITIVE > sentiment.NEUTRAL && sentiment.POSITIVE > sentiment.NEGATIVE) {
    dominantSentiment = 'Positive';
    dominantColor = 'text-emerald-500';
  } else if (sentiment.NEGATIVE > sentiment.POSITIVE && sentiment.NEGATIVE > sentiment.NEUTRAL) {
    dominantSentiment = 'Negative';
    dominantColor = 'text-rose-500';
  }

  // Custom SVG Trend Line Chart logic
  const trends = data?.trends || [];
  const chartHeight = 160;
  const chartWidth = 500;
  const paddingX = 40;
  const paddingY = 20;

  const maxChats = Math.max(...trends.map(t => t.chats), 5);

  const getCoordinates = (index: number, val: number) => {
    if (trends.length <= 1) return { x: paddingX, y: chartHeight / 2 };
    const x = paddingX + (index / (trends.length - 1)) * (chartWidth - paddingX * 2);
    const y = chartHeight - paddingY - (val / maxChats) * (chartHeight - paddingY * 2);
    return { x, y };
  };

  // Generate SVG path for trend line
  let linePath = '';
  let areaPath = '';
  if (trends.length > 0) {
    const coords = trends.map((t, idx) => getCoordinates(idx, t.chats));
    linePath = `M ${coords[0].x} ${coords[0].y}`;
    areaPath = `M ${coords[0].x} ${chartHeight - paddingY}`;
    areaPath += ` L ${coords[0].x} ${coords[0].y}`;
    
    for (let i = 1; i < coords.length; i++) {
      linePath += ` L ${coords[i].x} ${coords[i].y}`;
      areaPath += ` L ${coords[i].x} ${coords[i].y}`;
    }
    
    areaPath += ` L ${coords[coords.length - 1].x} ${chartHeight - paddingY} Z`;
  }

  // Custom SVG Donut Chart logic
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeWidth = 14;

  const getDashOffset = (percentage: number) => {
    return circumference - (percentage / 100) * circumference;
  };

  // Calculate offsets for stacking segments
  const posOffset = 0;
  const neuOffset = getDashOffset(posPct);
  const negOffset = getDashOffset(posPct + neuPct);

  return (
    <div className="space-y-6 w-full animate-fade-in pb-10">
      
      {/* Real-time Indicator Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-card border border-border rounded-2xl shadow-sm p-5">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            {activeTab === 'analytics' ? <Activity className="w-6 h-6" /> : <Award className="w-6 h-6" />}
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-foreground">
              {activeTab === 'analytics' ? 'Widget User Analytics' : 'RAG Pipeline Health & Evaluations'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {activeTab === 'analytics' 
                ? 'Live statistics from external website widget interactions' 
                : 'Continuous monitoring of RAG faithfulness, relevance, and retrieval precision'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-center">
          {activeTab === 'analytics' ? (
            <>
              <button
                onClick={() => setPollingActive(!pollingActive)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  pollingActive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-800/50'
                    : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${pollingActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                {pollingActive ? 'Real-Time Sync Active' : 'Real-Time Sync Paused'}
              </button>

              <button
                onClick={() => fetchDashboardData(true)}
                disabled={isRefreshing}
                className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors border border-border bg-background disabled:opacity-50"
                title="Refresh statistics manually"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-indigo-500' : ''}`} />
              </button>
            </>
          ) : (
            <button
              onClick={() => fetchEvalData()}
              disabled={evalLoading}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-md transition-all hover:scale-[1.02] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${evalLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Metrics</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-border pb-1">
        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2.5 font-semibold text-sm transition-all relative border-b-2 -mb-[3px] ${
            activeTab === 'analytics'
              ? 'text-indigo-600 border-indigo-600 dark:text-indigo-400 dark:border-indigo-400 font-bold'
              : 'text-slate-500 border-transparent hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <LayoutDashboard className="w-4 h-4" />
            <span>Widget User Analytics</span>
          </div>
        </button>
        <button
          onClick={() => setActiveTab('evaluation')}
          className={`px-4 py-2.5 font-semibold text-sm transition-all relative border-b-2 -mb-[3px] ${
            activeTab === 'evaluation'
              ? 'text-indigo-600 border-indigo-600 dark:text-indigo-400 dark:border-indigo-400 font-bold'
              : 'text-slate-500 border-transparent hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4" />
            <span>RAG Pipeline Health</span>
          </div>
        </button>
      </div>

      {activeTab === 'analytics' ? (
        <>
          {/* Summary Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Queries */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-24 h-24 rounded-full bg-indigo-500/5 group-hover:scale-110 transition-transform duration-500"></div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Total Chats</span>
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <MessageSquare className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-1">
            <h3 className="text-3xl font-black text-foreground">{totalQueries}</h3>
            <p className="text-xs text-slate-400">Total chatbot submissions</p>
          </div>
        </div>

        {/* Card 2: Total Sessions */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-24 h-24 rounded-full bg-sky-500/5 group-hover:scale-110 transition-transform duration-500"></div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Widget Visitors</span>
            <div className="p-2.5 bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-1">
            <h3 className="text-3xl font-black text-foreground">{totalSessions}</h3>
            <p className="text-xs text-slate-400">Unique widget chat sessions</p>
          </div>
        </div>

        {/* Card 3: Avg Chats / Session */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-24 h-24 rounded-full bg-emerald-500/5 group-hover:scale-110 transition-transform duration-500"></div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Engagement</span>
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <Hash className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-1">
            <h3 className="text-3xl font-black text-foreground">{avgChatsPerSession}</h3>
            <p className="text-xs text-slate-400">Average messages per visitor</p>
          </div>
        </div>

        {/* Card 4: Unanswered Queries */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-24 h-24 rounded-full bg-rose-500/5 group-hover:scale-110 transition-transform duration-500"></div>
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Unanswered Queries</span>
            <div className={`p-2.5 rounded-xl ${unansweredCount > 0 ? 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
              <AlertCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="space-y-1">
            <h3 className="text-3xl font-black text-foreground">{unansweredCount}</h3>
            <p className="text-xs text-slate-400">Required knowledge updates</p>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Trend Chart (Line) */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-6 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-500" />
                Conversation Trends
              </h2>
              <span className="text-xs text-slate-400">Last 14 Days</span>
            </div>

            {trends.length === 0 ? (
              <div className="h-40 flex items-center justify-center text-slate-400 text-sm">
                No chat logs recorded yet in this range
              </div>
            ) : (
              <div className="relative w-full overflow-x-auto select-none pt-4">
                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto overflow-visible">
                  <defs>
                    <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity="0.00" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Grid lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((r, i) => {
                    const yVal = paddingY + r * (chartHeight - paddingY * 2);
                    const gridLabel = Math.round(maxChats - r * maxChats);
                    return (
                      <g key={i}>
                        <line
                          x1={paddingX}
                          y1={yVal}
                          x2={chartWidth - paddingX}
                          y2={yVal}
                          className="stroke-slate-200 dark:stroke-slate-800"
                          strokeDasharray="4"
                        />
                        <text
                          x={paddingX - 10}
                          y={yVal + 4}
                          textAnchor="end"
                          className="fill-slate-400 text-[10px] font-mono"
                        >
                          {gridLabel}
                        </text>
                      </g>
                    );
                  })}

                  {/* Area gradient under line */}
                  <path d={areaPath} fill="url(#chartGradient)" />

                  {/* Trend line */}
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Active Dots & Interactive Hover Regions */}
                  {trends.map((t, idx) => {
                    const { x, y } = getCoordinates(idx, t.chats);
                    const isHovered = hoveredTrendIndex === idx;

                    return (
                      <g key={idx}>
                        {/* Hover trigger circle */}
                        <circle
                          cx={x}
                          cy={y}
                          r={20}
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredTrendIndex(idx)}
                          onMouseLeave={() => setHoveredTrendIndex(null)}
                        />

                        {/* Chart data point dot */}
                        <circle
                          cx={x}
                          cy={y}
                          r={isHovered ? 6 : 4}
                          className="fill-indigo-600 dark:fill-indigo-400 stroke-white dark:stroke-slate-900"
                          strokeWidth={isHovered ? 2 : 1.5}
                        />

                        {/* Date Label on Bottom (Selected intervals to avoid clutter) */}
                        {(idx === 0 || idx === Math.round(trends.length / 2) || idx === trends.length - 1) && (
                          <text
                            x={x}
                            y={chartHeight - 4}
                            textAnchor="middle"
                            className="fill-slate-400 text-[9px] font-medium"
                          >
                            {new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Live Interactive Tooltip */}
                {hoveredTrendIndex !== null && trends[hoveredTrendIndex] && (
                  <div 
                    className="absolute bg-slate-900 text-white dark:bg-white dark:text-slate-950 p-2.5 rounded-xl text-xs shadow-xl pointer-events-none transition-all"
                    style={{
                      left: `${Math.min(
                        chartWidth - 140, 
                        Math.max(10, getCoordinates(hoveredTrendIndex, trends[hoveredTrendIndex].chats).x - 60)
                      )}px`,
                      top: '0px'
                    }}
                  >
                    <p className="font-bold text-[10px] text-slate-400 dark:text-slate-500 uppercase tracking-wide">
                      {new Date(trends[hoveredTrendIndex].date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </p>
                    <p className="mt-1 flex items-center justify-between gap-4 font-semibold text-xs">
                      <span>Chats:</span>
                      <span className="text-indigo-400 dark:text-indigo-600 font-bold">{trends[hoveredTrendIndex].chats}</span>
                    </p>
                    <p className="flex items-center justify-between gap-4 font-semibold text-[11px] text-slate-300 dark:text-slate-600">
                      <span>Sessions:</span>
                      <span className="font-bold">{trends[hoveredTrendIndex].sessions}</span>
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="border-t border-border mt-4 pt-3 flex justify-between items-center text-xs text-slate-400">
            <span>Graph shows conversation volumes daily</span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-indigo-500 inline-block rounded-full"></span> Chats
            </span>
          </div>
        </div>

        {/* Sentiment Chart (Donut) */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2 mb-4">
              <Smile className="w-4 h-4 text-emerald-500" />
              Sentiment Analysis
            </h2>

            {totalSent === 0 ? (
              <div className="h-44 flex items-center justify-center text-slate-400 text-sm">
                Awaiting sentiment logs
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-4">
                <div className="relative w-32 h-32">
                  <svg viewBox="0 0 120 120" className="w-full h-full transform -rotate-90">
                    {/* Background track circle */}
                    <circle
                      cx="60"
                      cy="60"
                      r={radius}
                      fill="transparent"
                      className="stroke-slate-100 dark:stroke-slate-800"
                      strokeWidth={strokeWidth}
                    />

                    {/* Positive Slice */}
                    {posPct > 0 && (
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="transparent"
                        className="stroke-emerald-500"
                        strokeWidth={strokeWidth}
                        strokeDasharray={circumference}
                        strokeDashoffset={posOffset}
                      />
                    )}

                    {/* Neutral Slice */}
                    {neuPct > 0 && (
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="transparent"
                        className="stroke-slate-400 dark:stroke-slate-600"
                        strokeWidth={strokeWidth}
                        strokeDasharray={circumference}
                        strokeDashoffset={neuOffset}
                      />
                    )}

                    {/* Negative Slice */}
                    {negPct > 0 && (
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="transparent"
                        className="stroke-rose-500"
                        strokeWidth={strokeWidth}
                        strokeDasharray={circumference}
                        strokeDashoffset={negOffset}
                      />
                    )}
                  </svg>

                  {/* Center Text */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Dominant</span>
                    <span className={`text-sm font-black ${dominantColor}`}>{dominantSentiment}</span>
                  </div>
                </div>

                {/* Legends */}
                <div className="w-full grid grid-cols-3 gap-2 mt-6 text-center text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-center gap-1.5 text-slate-500">
                      <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></span>
                      <span>Pos</span>
                    </div>
                    <span className="font-extrabold text-foreground">{posPct}%</span>
                  </div>
                  
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-center gap-1.5 text-slate-500">
                      <span className="w-2.5 h-2.5 bg-slate-400 dark:bg-slate-600 rounded-full"></span>
                      <span>Neu</span>
                    </div>
                    <span className="font-extrabold text-foreground">{neuPct}%</span>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center justify-center gap-1.5 text-slate-500">
                      <span className="w-2.5 h-2.5 bg-rose-500 rounded-full"></span>
                      <span>Neg</span>
                    </div>
                    <span className="font-extrabold text-foreground">{negPct}%</span>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <div className="border-t border-border mt-4 pt-3 text-center text-xs text-slate-400">
            Based on sentiment classifications of {totalSent} chats
          </div>
        </div>
      </div>

      {/* Lower Details Grid: FAQs & Unanswered Queries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* FAQ Grouping & Clustering */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
              <HelpCircle className="w-4.5 h-4.5 text-indigo-500" />
              FAQ Detection
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Similar user queries dynamically clustered into core questions (real-time classification)
            </p>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[360px] space-y-3 pr-1">
            {!data?.faqs || data.faqs.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-400 text-sm">
                No user questions found to generate FAQs
              </div>
            ) : (
              data.faqs.map((faq, index) => {
                const isExpanded = expandedFaqIndex === index;
                return (
                  <div
                    key={index}
                    className="border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 rounded-xl overflow-hidden transition-all duration-200"
                  >
                    <button
                      onClick={() => setExpandedFaqIndex(isExpanded ? null : index)}
                      className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-100/50 dark:hover:bg-slate-800/50 transition-colors focus:outline-none"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-50 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 font-bold text-xs flex items-center justify-center">
                          {index + 1}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm line-clamp-2">
                          {faq.question}
                        </span>
                      </div>
                      
                      <div className="flex items-center gap-3 ml-2 flex-shrink-0">
                        <span className="px-2.5 py-1 bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-300 font-bold text-xs rounded-full">
                          {faq.count} chats
                        </span>
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 border-t border-slate-100 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50">
                        <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2 mt-3">
                          Phrasing Variations
                        </p>
                        <ul className="space-y-1.5">
                          {faq.variations.map((v, vIdx) => (
                            <li key={vIdx} className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                              <span className="text-indigo-400 mt-1 flex-shrink-0">•</span>
                              <span className="italic">"{v}"</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Unanswered Queries Table */}
        <div className="bg-card border border-border rounded-2xl shadow-sm p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
              <AlertCircle className="w-4.5 h-4.5 text-rose-500" />
              Unanswered Queries
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Questions widget users asked that document resources did not cover
            </p>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[360px] space-y-3 pr-1">
            {!data?.unanswered_queries || data.unanswered_queries.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-400 text-sm">
                Perfect! No unanswered queries detected
              </div>
            ) : (
              data.unanswered_queries.map((q) => (
                <div
                  key={q.id}
                  className="p-4 border border-rose-100 dark:border-rose-950 bg-rose-50/20 dark:bg-rose-900/5 rounded-xl space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm leading-relaxed">
                      "{q.message}"
                    </span>
                    <span className="flex-shrink-0 text-[10px] text-rose-600 bg-rose-50 dark:bg-rose-950/50 dark:text-rose-400 px-2 py-0.5 rounded-full font-bold">
                      Unresolved
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-[10px] text-slate-400 font-medium">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(q.created_at).toLocaleString(undefined, { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}
                    </span>
                    <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500">
                      Sess: {q.session_id.substring(0, 10)}...
                    </span>
                  </div>

                  {q.answer && (
                    <div className="pt-2 border-t border-rose-100/50 dark:border-rose-950/30">
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Bot Fallback Answer
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                        "{q.answer}"
                      </p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  ) : (
        /* RAG Pipeline Health Dashboard JSX */
        <div className="space-y-6">
          {evalLoading && !evalData ? (
            <div className="flex flex-col items-center justify-center py-20 w-full animate-fade-in">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
              <p className="mt-4 text-slate-500 dark:text-slate-400 text-sm font-medium">Evaluating pipeline metrics...</p>
            </div>
          ) : (
            <>
              {/* Evaluation Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in">
                {/* Card 1: Faithfulness */}
                <div className="bg-card border border-border rounded-2xl shadow-sm p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
                  <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-24 h-24 rounded-full bg-emerald-500/5 group-hover:scale-110 transition-transform duration-500"></div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Faithfulness</span>
                    <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-xl">
                      <CheckCircle className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-3xl font-black text-foreground">
                      {evalData ? `${(evalData.summary.faithfulness * 100).toFixed(0)}%` : '0%'}
                    </h3>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div 
                        className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                        style={{ width: `${evalData ? evalData.summary.faithfulness * 100 : 0}%` }}
                      ></div>
                    </div>
                    <p className="text-[10px] text-slate-400">Answer is grounded strictly in context</p>
                  </div>
                </div>

                {/* Card 2: Answer Relevance */}
                <div className="bg-card border border-border rounded-2xl shadow-sm p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
                  <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-24 h-24 rounded-full bg-indigo-500/5 group-hover:scale-110 transition-transform duration-500"></div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Answer Relevance</span>
                    <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 rounded-xl">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-3xl font-black text-foreground">
                      {evalData ? `${(evalData.summary.answer_relevance * 100).toFixed(0)}%` : '0%'}
                    </h3>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div 
                        className="bg-indigo-500 h-full rounded-full transition-all duration-500" 
                        style={{ width: `${evalData ? evalData.summary.answer_relevance * 100 : 0}%` }}
                      ></div>
                    </div>
                    <p className="text-[10px] text-slate-400">Answer addresses user's query directly</p>
                  </div>
                </div>

                {/* Card 3: Retrieval Precision */}
                <div className="bg-card border border-border rounded-2xl shadow-sm p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
                  <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-24 h-24 rounded-full bg-sky-500/5 group-hover:scale-110 transition-transform duration-500"></div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Retrieval Precision</span>
                    <div className="p-2.5 bg-sky-50 dark:bg-sky-950/30 text-sky-600 dark:text-sky-400 rounded-xl">
                      <Database className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-3xl font-black text-foreground">
                      {evalData ? `${(evalData.summary.retrieval_precision * 100).toFixed(0)}%` : '0%'}
                    </h3>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div 
                        className="bg-sky-500 h-full rounded-full transition-all duration-500" 
                        style={{ width: `${evalData ? evalData.summary.retrieval_precision * 100 : 0}%` }}
                      ></div>
                    </div>
                    <p className="text-[10px] text-slate-400">Retrieved chunks are relevant to the query</p>
                  </div>
                </div>

                {/* Card 4: Total Graded */}
                <div className="bg-card border border-border rounded-2xl shadow-sm p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
                  <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-24 h-24 rounded-full bg-slate-500/5 group-hover:scale-110 transition-transform duration-500"></div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">Evaluated Chats</span>
                    <div className="p-2.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl">
                      <Award className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-3xl font-black text-foreground">
                      {evalData ? evalData.summary.total_evaluations : 0}
                    </h3>
                    <div className="h-2"></div>
                    <p className="text-[10px] text-slate-400">Total queries graded in production</p>
                  </div>
                </div>
              </div>

              {/* Evaluation Trends Line Chart */}
              <div className="bg-card border border-border rounded-2xl shadow-sm p-6 animate-fade-in">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-indigo-500" />
                    Continuous Metrics Monitoring
                  </h2>
                  <div className="flex items-center gap-4 text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-emerald-500">
                      <span className="w-2.5 h-0.5 bg-emerald-500 inline-block rounded-full"></span> Faithfulness
                    </span>
                    <span className="flex items-center gap-1.5 text-indigo-500">
                      <span className="w-2.5 h-0.5 bg-indigo-500 inline-block rounded-full"></span> Relevance
                    </span>
                    <span className="flex items-center gap-1.5 text-sky-500">
                      <span className="w-2.5 h-0.5 bg-sky-500 inline-block rounded-full"></span> Precision
                    </span>
                  </div>
                </div>

                {!evalData || evalData.trends.length === 0 ? (
                  <div className="h-40 flex items-center justify-center text-slate-400 text-sm">
                    No evaluation trend data available
                  </div>
                ) : (
                  <div className="relative w-full pt-4 overflow-x-auto select-none">
                    <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto overflow-visible">
                      {/* Horizontal Grid lines */}
                      {[0, 0.25, 0.5, 0.75, 1].map((r, i) => {
                        const yVal = paddingY + r * (chartHeight - paddingY * 2);
                        const scoreLabel = `${((1.0 - r) * 100).toFixed(0)}%`;
                        return (
                          <g key={i}>
                            <line
                              x1={paddingX}
                              y1={yVal}
                              x2={chartWidth - paddingX}
                              y2={yVal}
                              className="stroke-slate-200 dark:stroke-slate-800"
                              strokeDasharray="4"
                            />
                            <text
                              x={paddingX - 10}
                              y={yVal + 4}
                              textAnchor="end"
                              className="fill-slate-400 text-[9px] font-mono"
                            >
                              {scoreLabel}
                            </text>
                          </g>
                        );
                      })}

                      {/* Trend Lines generation */}
                      {(() => {
                        const trends = evalData.trends;
                        const getCoords = (idx: number, val: number) => {
                          const x = paddingX + (idx / (trends.length - 1)) * (chartWidth - paddingX * 2);
                          const y = chartHeight - paddingY - val * (chartHeight - paddingY * 2);
                          return { x, y };
                        };

                        let fPath = '', rPath = '', pPath = '';
                        if (trends.length > 0) {
                          const fCoords = trends.map((t, idx) => getCoords(idx, t.faithfulness));
                          const rCoords = trends.map((t, idx) => getCoords(idx, t.answer_relevance));
                          const pCoords = trends.map((t, idx) => getCoords(idx, t.retrieval_precision));

                          fPath = `M ${fCoords[0].x} ${fCoords[0].y}`;
                          rPath = `M ${rCoords[0].x} ${rCoords[0].y}`;
                          pPath = `M ${pCoords[0].x} ${pCoords[0].y}`;

                          for (let i = 1; i < trends.length; i++) {
                            fPath += ` L ${fCoords[i].x} ${fCoords[i].y}`;
                            rPath += ` L ${rCoords[i].x} ${rCoords[i].y}`;
                            pPath += ` L ${pCoords[i].x} ${pCoords[i].y}`;
                          }
                        }

                        return (
                          <>
                            {/* Faithfulness Line */}
                            <path d={fPath} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                            {/* Relevance Line */}
                            <path d={rPath} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                            {/* Precision Line */}
                            <path d={pPath} fill="none" stroke="#0ea5e9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                            {/* Render Dates on X axis */}
                            {trends.map((t, idx) => {
                              const x = paddingX + (idx / (trends.length - 1)) * (chartWidth - paddingX * 2);
                              return (idx === 0 || idx === Math.round(trends.length / 2) || idx === trends.length - 1) && (
                                <text key={idx} x={x} y={chartHeight - 4} textAnchor="middle" className="fill-slate-400 text-[9px] font-medium">
                                  {new Date(t.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                </text>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>
                  </div>
                )}
              </div>

              {/* Detailed Evaluation Logs Table */}
              <div className="bg-card border border-border rounded-2xl shadow-sm p-6 animate-fade-in">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
                    <Database className="w-4.5 h-4.5 text-indigo-500" />
                    Production Evaluation Logs
                  </h2>
                  <span className="text-xs text-slate-400">Real-time performance details</span>
                </div>

                <div className="overflow-x-auto border border-border rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900 border-b border-border text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="p-4 w-[250px]">Query</th>
                        <th className="p-4 w-[180px] text-center">Faithfulness</th>
                        <th className="p-4 w-[180px] text-center">Relevance</th>
                        <th className="p-4 w-[180px] text-center">Precision</th>
                        <th className="p-4 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-sm">
                      {evalLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-slate-400 text-sm">
                            Awaiting the first chatbot interaction to evaluate
                          </td>
                        </tr>
                      ) : (
                        evalLogs.map((log, index) => {
                          const isExpanded = expandedEvalIndex === index;
                          
                          const scoreColor = (score: number) => {
                            if (score >= 0.8) return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50';
                            if (score >= 0.5) return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/50';
                            return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/50';
                          };

                          return (
                            <React.Fragment key={log.id}>
                              <tr 
                                onClick={() => setExpandedEvalIndex(isExpanded ? null : index)}
                                className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 cursor-pointer transition-colors"
                              >
                                <td className="p-4">
                                  <div className="font-semibold text-foreground line-clamp-1 flex items-center gap-2">
                                    {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                                    <span>{log.query}</span>
                                  </div>
                                </td>
                                <td className="p-4 text-center">
                                  <span className={`px-2.5 py-1 border text-xs font-bold rounded-full ${scoreColor(log.faithfulness)}`}>
                                    {(log.faithfulness * 100).toFixed(0)}%
                                  </span>
                                </td>
                                <td className="p-4 text-center">
                                  <span className={`px-2.5 py-1 border text-xs font-bold rounded-full ${scoreColor(log.answer_relevance)}`}>
                                    {(log.answer_relevance * 100).toFixed(0)}%
                                  </span>
                                </td>
                                <td className="p-4 text-center">
                                  <span className={`px-2.5 py-1 border text-xs font-bold rounded-full ${scoreColor(log.retrieval_precision)}`}>
                                    {(log.retrieval_precision * 100).toFixed(0)}%
                                  </span>
                                </td>
                                <td className="p-4 text-right text-xs text-slate-400 font-medium">
                                  {new Date(log.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="bg-slate-50/20 dark:bg-slate-900/10">
                                  <td colSpan={5} className="p-5 border-t border-b border-border space-y-4">
                                    <div className="space-y-1.5">
                                      <h4 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">User Question</h4>
                                      <p className="text-foreground font-medium text-sm pl-3 border-l-2 border-indigo-500">"{log.query}"</p>
                                    </div>
                                    <div className="space-y-1.5">
                                      <h4 className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wide">AI Answer</h4>
                                      <p className="text-slate-600 dark:text-slate-300 text-sm whitespace-pre-wrap pl-3 border-l-2 border-slate-300 dark:border-slate-700">
                                        {log.answer}
                                      </p>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                {totalEvalCount > 10 && (
                  <div className="flex items-center justify-between mt-4 text-xs font-semibold text-slate-500">
                    <button 
                      onClick={() => setEvalPage(prev => Math.max(1, prev - 1))}
                      disabled={evalPage === 1}
                      className="flex items-center gap-1 px-3 py-1.5 border border-border hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-50"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Previous
                    </button>
                    <span>Page {evalPage} of {Math.ceil(totalEvalCount / 10)}</span>
                    <button 
                      onClick={() => setEvalPage(prev => (prev * 10 < totalEvalCount ? prev + 1 : prev))}
                      disabled={evalPage * 10 >= totalEvalCount}
                      className="flex items-center gap-1 px-3 py-1.5 border border-border hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-50"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

    </div>
  );
}
