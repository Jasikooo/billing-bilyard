import React, { useState, useEffect, useMemo } from "react";
import { format, startOfDay, endOfDay, subDays } from "date-fns";
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Activity, 
  Coffee, 
  Clock, 
  Utensils, 
  Percent, 
  AlertCircle, 
  Calendar, 
  Download, 
  FileSpreadsheet, 
  FileText, 
  Sparkles, 
  RefreshCw, 
  TableProperties,
  ArrowUpRight,
  HelpCircle,
  Lightbulb
} from "lucide-react";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  PieChart, 
  Pie, 
  Cell, 
  Legend 
} from "recharts";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";

// Modern colors for dashboard metrics
const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
const STRUCTURE_COLORS = ["#10b981", "#f59e0b", "#3b82f6"];

interface AnalyticsDashboardProps {
  clubSettings: any;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({ clubSettings }) => {
  const [period, setPeriod] = useState<"today" | "week" | "month" | "custom">("week");
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 7), "yyyy-MM-dd'T'00:00"));
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd'T'HH:mm"));
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingPDF, setExportingPDF] = useState(false);
  const [barGrouping, setBarGrouping] = useState<"all" | "category">("all");

  const currency = clubSettings?.currency || "KZT";

  const fetchAnalytics = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      let url = `/api/analytics?period=${period}`;
      if (period === "custom") {
        url += `&startDate=${startDate}&endDate=${endDate}`;
      }
      
      const res = await fetch(url);
      if (!res.ok) throw new Error("Ошибка при запросе аналитики");
      const json = await res.json();
      setData(json);
    } catch (error) {
      console.error("Error loading analytics:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [period, startDate, endDate]);

  // Excel Export Handler
  const handleExportExcel = () => {
    if (!data) return;

    // Convert KPI summary data to CSV
    const kpis = [
      { "Показатель": "Общая выручка", "Текущий период": `${data.currKPIs.revenue} ${currency}`, "Прошлый период": `${data.prevKPIs.revenue} ${currency}` },
      { "Показатель": "Бильярд", "Текущий период": `${data.currKPIs.gameRevenue} ${currency}`, "Прошлый период": `${data.prevKPIs.gameRevenue} ${currency}` },
      { "Показатель": "Бар", "Текущий период": `${data.currKPIs.barRevenue} ${currency}`, "Прошлый период": `${data.prevKPIs.barRevenue} ${currency}` },
      { "Показатель": "Кол-во сессий", "Текущий период": data.currKPIs.sessionsCount, "Прошлый период": data.prevKPIs.sessionsCount },
      { "Показатель": "Средний чек", "Текущий период": `${Math.round(data.currKPIs.avgTicket)} ${currency}`, "Прошлый период": `${Math.round(data.prevKPIs.avgTicket)} ${currency}` },
      { "Показатель": "Сыграно часов", "Текущий период": Math.round(data.currKPIs.totalHours), "Прошлый период": Math.round(data.prevKPIs.totalHours) }
    ];

    const tables = data.tablesStats.map((t: any) => ({
      "Стол №": t.number,
      "Сессии": t.sessions,
      "Часы игры": t.hours,
      "Коэф. загрузки (%)": `${t.utilization}%`,
      "Выручка": `${t.revenue} ${currency}`,
      "Выручка/час": `${t.revPerHour} ${currency}`
    }));

    const barItems = data.topBarItems.map((b: any) => ({
      "Название": b.name,
      "Категория": b.category,
      "Количество": b.quantity,
      "Выручка": `${b.revenue} ${currency}`
    }));

    // Generate unified CSV export
    const generateCSV = (array: any[], title: string) => {
      if (array.length === 0) return "";
      const headers = Object.keys(array[0]).join(",");
      const rows = array.map(row => 
        Object.values(row).map(val => `"${String(val).replace(/"/g, '""')}"`).join(",")
      );
      return `\n=== ${title} ===\n` + [headers, ...rows].join("\n") + "\n";
    };

    let csvContent = "\uFEFF"; // BOM for Excel
    csvContent += `ОТЧЕТ АНАЛИТИКИ - JT BUSINESS\nПериод: ${period.toUpperCase()} (${startDate} - ${endDate})\n`;
    csvContent += generateCSV(kpis, "ОСНОВНЫЕ ПОКАЗАТЕЛИ KPI");
    csvContent += generateCSV(tables, "СТАТИСТИКА ПО СТОЛАМ");
    csvContent += generateCSV(barItems, "ТОП-10 ПРОДАЖ БАРА");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `analytics_report_${period}_${format(new Date(), "yyyyMMdd")}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // PDF Export (uses html2canvas and jsPDF to generate and download a real PDF file)
  const handleExportPDF = async () => {
    const element = document.getElementById("analytics-print-area");
    if (!element) return;

    setExportingPDF(true);
    try {
      // Create high-resolution canvas of the analytics area
      const canvas = await html2canvas(element, {
        scale: 2, // Better crispness for charts
        useCORS: true,
        logging: false,
        backgroundColor: "#f8fafc", // Tailwind slate-50 background for clean look
        ignoreElements: (el) => {
          return el.classList.contains("no-print");
        },
        onclone: (clonedDoc) => {
          // Process all <style> elements to replace oklch and oklab colors with standard hex colors
          const styles = clonedDoc.querySelectorAll("style");
          styles.forEach((style) => {
            if (style.textContent) {
              style.textContent = style.textContent
                .replace(/oklch\([^)]+\)/g, "#475569")
                .replace(/oklab\([^)]+\)/g, "#475569");
            }
          });

          // Process inline styles
          const allElements = clonedDoc.querySelectorAll("[style]");
          allElements.forEach((el) => {
            const inlineStyle = el.getAttribute("style");
            if (inlineStyle) {
              let updatedStyle = inlineStyle;
              if (inlineStyle.includes("oklch")) {
                updatedStyle = updatedStyle.replace(/oklch\([^)]+\)/g, "#475569");
              }
              if (inlineStyle.includes("oklab")) {
                updatedStyle = updatedStyle.replace(/oklab\([^)]+\)/g, "#475569");
              }
              if (updatedStyle !== inlineStyle) {
                el.setAttribute("style", updatedStyle);
              }
            }
          });
        }
      });

      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      
      const pdfWidth = 210; // A4 width in mm
      const pdfPageHeight = 297; // A4 height in mm
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      let heightLeft = imgHeight;
      let position = 0;

      // First page
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pdfPageHeight;

      // Subsequent pages if content is taller than A4 page height
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pdfPageHeight;
      }

      pdf.save(`analytics_report_${period}_${format(new Date(), "yyyyMMdd_HHmm")}.pdf`);
    } catch (err) {
      console.error("Failed to export PDF using html2canvas:", err);
      // Fallback to standard print dialog if canvas generation fails
      window.print();
    } finally {
      setExportingPDF(false);
    }
  };

  // Calculation helpers
  const getTrendElement = (curr: number, prev: number, isPercent = false) => {
    if (prev === 0) return { percent: 0, text: "0%", color: "text-neutral-400", isUp: true };
    const diff = curr - prev;
    const percent = Math.round((diff / prev) * 100);
    const isUp = percent >= 0;
    
    return {
      percent,
      text: `${isUp ? "+" : ""}${percent}%`,
      color: percent === 0 ? "text-neutral-400" : isUp ? "text-emerald-500" : "text-rose-500",
      isUp
    };
  };

  // Grouped bar charts
  const groupedBarData = useMemo(() => {
    if (!data || !data.topBarItems) return [];
    if (barGrouping === "all") return data.topBarItems;

    // Group by category
    const catMap: { [key: string]: number } = {};
    data.topBarItems.forEach((b: any) => {
      catMap[b.category] = (catMap[b.category] || 0) + b.revenue;
    });
    return Object.entries(catMap).map(([name, value]) => ({ name, revenue: value }));
  }, [data, barGrouping]);

  if (loading) {
    return (
      <div className="space-y-6 w-full animate-pulse">
        {/* Controls Skeleton */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white border border-neutral-200 p-4 rounded-2xl">
          <div className="h-8 w-64 bg-slate-200 rounded-lg"></div>
          <div className="h-10 w-80 bg-slate-200 rounded-lg"></div>
        </div>

        {/* 6 KPIs Skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white border border-neutral-200 p-4 rounded-2xl h-32 flex flex-col justify-between">
              <div className="h-4 w-16 bg-slate-200 rounded"></div>
              <div className="h-8 w-24 bg-slate-200 rounded"></div>
              <div className="h-3 w-20 bg-slate-200 rounded"></div>
            </div>
          ))}
        </div>

        {/* Main Charts Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-neutral-200 p-6 rounded-2xl h-96"></div>
          <div className="bg-white border border-neutral-200 p-6 rounded-2xl h-96"></div>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const trends = {
    revenue: getTrendElement(data.currKPIs.revenue, data.prevKPIs.revenue),
    gameRevenue: getTrendElement(data.currKPIs.gameRevenue, data.prevKPIs.gameRevenue),
    barRevenue: getTrendElement(data.currKPIs.barRevenue, data.prevKPIs.barRevenue),
    sessions: getTrendElement(data.currKPIs.sessionsCount, data.prevKPIs.sessionsCount),
    avgTicket: getTrendElement(data.currKPIs.avgTicket, data.prevKPIs.avgTicket),
    hours: getTrendElement(data.currKPIs.totalHours, data.prevKPIs.totalHours)
  };

  return (
    <div className="space-y-6 w-full print:p-0" id="analytics-print-area">
      {/* Printable styles */}
      <style>{`
        @media print {
          body * { visibility: hidden; background: white !important; color: black !important; }
          #analytics-print-area, #analytics-print-area * { visibility: visible; }
          #analytics-print-area { position: absolute; left: 0; top: 0; width: 100%; }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* Control bar / Selector */}
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl text-white shadow-xl no-print">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/10 rounded-xl text-amber-500">
            <Sparkles className="w-5 h-5 animate-spin" style={{ animationDuration: "12s" }} />
          </div>
          <div>
            <h2 className="text-lg font-black tracking-tight">АНАЛИТИЧЕСКИЙ ЦЕНТР</h2>
            <p className="text-[10px] font-mono font-bold text-amber-500 uppercase tracking-wider">Интерактивный дашборд владельца</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Period switch */}
          <div className="bg-slate-950 p-1 rounded-xl border border-slate-800 flex gap-1 text-[11px] font-mono font-black">
            <button 
              onClick={() => setPeriod("today")}
              className={`px-3 py-1.5 rounded-lg transition-all ${period === "today" ? "bg-amber-500 text-slate-950" : "hover:text-amber-500"}`}
            >
              СЕГОДНЯ
            </button>
            <button 
              onClick={() => setPeriod("week")}
              className={`px-3 py-1.5 rounded-lg transition-all ${period === "week" ? "bg-amber-500 text-slate-950" : "hover:text-amber-500"}`}
            >
              НЕДЕЛЯ
            </button>
            <button 
              onClick={() => setPeriod("month")}
              className={`px-3 py-1.5 rounded-lg transition-all ${period === "month" ? "bg-amber-500 text-slate-950" : "hover:text-amber-500"}`}
            >
              МЕСЯЦ
            </button>
            <button 
              onClick={() => setPeriod("custom")}
              className={`px-3 py-1.5 rounded-lg transition-all ${period === "custom" ? "bg-amber-500 text-slate-950" : "hover:text-amber-500"}`}
            >
              ПЕРИОД
            </button>
          </div>

          {/* Custom Date Pickers */}
          {period === "custom" && (
            <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 text-xs font-mono">
              <Calendar className="w-3.5 h-3.5 text-neutral-500" />
              <input 
                type="datetime-local" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent border-none text-white focus:outline-none w-40 cursor-pointer"
              />
              <span className="text-neutral-500">→</span>
              <input 
                type="datetime-local" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent border-none text-white focus:outline-none w-40 cursor-pointer"
              />
            </div>
          )}

          {/* Export buttons */}
          <div className="flex gap-2">
            <button 
              onClick={handleExportExcel}
              title="Экспорт в CSV / Excel"
              className="p-2 bg-slate-950 hover:bg-slate-800 rounded-xl border border-slate-800 transition-all text-emerald-500 flex items-center justify-center gap-2 text-xs font-mono font-bold"
            >
              <FileSpreadsheet className="w-4 h-4" /> EXCEL
            </button>
            <button 
              onClick={handleExportPDF}
              disabled={exportingPDF}
              title={exportingPDF ? "Генерируем PDF..." : "Печать отчета / PDF"}
              className={`p-2 bg-slate-950 hover:bg-slate-800 rounded-xl border border-slate-800 transition-all text-amber-500 flex items-center justify-center gap-2 text-xs font-mono font-bold ${exportingPDF ? "opacity-60 cursor-not-allowed" : ""}`}
            >
              {exportingPDF ? (
                <RefreshCw className="w-4.5 h-4.5 animate-spin text-amber-500" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              {exportingPDF ? "СКАЧИВАНИЕ..." : "PDF"}
            </button>
            <button 
              onClick={() => fetchAnalytics(true)}
              className="p-2 bg-slate-950 hover:bg-slate-800 rounded-xl border border-slate-800 transition-all text-blue-400"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* 6 KPI Cards with Trends */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {/* KPI 1: Total Revenue */}
        <div className="bg-white border-2 border-neutral-200 p-4 rounded-2xl flex flex-col justify-between shadow-[0_4px_12px_rgba(0,0,0,0.03)] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest">Общая Выручка</span>
            <DollarSign className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2">
            <div className="text-lg font-black font-mono tracking-tight text-neutral-900">
              {data.currKPIs.revenue.toLocaleString()} <span className="text-[10px] font-normal text-neutral-500">{currency}</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-neutral-100 pt-2 text-[10px]">
            <span className="text-neutral-500">Динамика:</span>
            <span className={`font-mono font-black flex items-center gap-0.5 ${trends.revenue.color}`}>
              {trends.revenue.isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {trends.revenue.text}
            </span>
          </div>
        </div>

        {/* KPI 2: Game Revenue */}
        <div className="bg-white border-2 border-neutral-200 p-4 rounded-2xl flex flex-col justify-between shadow-[0_4px_12px_rgba(0,0,0,0.03)] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest">Бильярд</span>
            <Activity className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2">
            <div className="text-lg font-black font-mono tracking-tight text-neutral-900">
              {data.currKPIs.gameRevenue.toLocaleString()} <span className="text-[10px] font-normal text-neutral-500">{currency}</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-neutral-100 pt-2 text-[10px]">
            <span className="text-neutral-500">Динамика:</span>
            <span className={`font-mono font-black flex items-center gap-0.5 ${trends.gameRevenue.color}`}>
              {trends.gameRevenue.isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {trends.gameRevenue.text}
            </span>
          </div>
        </div>

        {/* KPI 3: Bar Revenue */}
        <div className="bg-white border-2 border-neutral-200 p-4 rounded-2xl flex flex-col justify-between shadow-[0_4px_12px_rgba(0,0,0,0.03)] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest">Барная стойка</span>
            <Coffee className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2">
            <div className="text-lg font-black font-mono tracking-tight text-neutral-900">
              {data.currKPIs.barRevenue.toLocaleString()} <span className="text-[10px] font-normal text-neutral-500">{currency}</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-neutral-100 pt-2 text-[10px]">
            <span className="text-neutral-500">Динамика:</span>
            <span className={`font-mono font-black flex items-center gap-0.5 ${trends.barRevenue.color}`}>
              {trends.barRevenue.isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {trends.barRevenue.text}
            </span>
          </div>
        </div>

        {/* KPI 4: Sessions count */}
        <div className="bg-white border-2 border-neutral-200 p-4 rounded-2xl flex flex-col justify-between shadow-[0_4px_12px_rgba(0,0,0,0.03)] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-violet-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest">Кол-во сессий</span>
            <TableProperties className="w-4 h-4 text-violet-500" />
          </div>
          <div className="mt-2">
            <div className="text-lg font-black font-mono tracking-tight text-neutral-900">
              {data.currKPIs.sessionsCount.toLocaleString()} <span className="text-[10px] font-normal text-neutral-500">шт</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-neutral-100 pt-2 text-[10px]">
            <span className="text-neutral-500">Динамика:</span>
            <span className={`font-mono font-black flex items-center gap-0.5 ${trends.sessions.color}`}>
              {trends.sessions.isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {trends.sessions.text}
            </span>
          </div>
        </div>

        {/* KPI 5: Average Check */}
        <div className="bg-white border-2 border-neutral-200 p-4 rounded-2xl flex flex-col justify-between shadow-[0_4px_12px_rgba(0,0,0,0.03)] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-pink-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest">Средний чек</span>
            <Percent className="w-4 h-4 text-pink-500" />
          </div>
          <div className="mt-2">
            <div className="text-lg font-black font-mono tracking-tight text-neutral-900">
              {Math.round(data.currKPIs.avgTicket).toLocaleString()} <span className="text-[10px] font-normal text-neutral-500">{currency}</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-neutral-100 pt-2 text-[10px]">
            <span className="text-neutral-500">Динамика:</span>
            <span className={`font-mono font-black flex items-center gap-0.5 ${trends.avgTicket.color}`}>
              {trends.avgTicket.isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {trends.avgTicket.text}
            </span>
          </div>
        </div>

        {/* KPI 6: Played Hours */}
        <div className="bg-white border-2 border-neutral-200 p-4 rounded-2xl flex flex-col justify-between shadow-[0_4px_12px_rgba(0,0,0,0.03)] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-sky-500/5 rounded-bl-full pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-black text-neutral-400 uppercase tracking-widest">Сыграно часов</span>
            <Clock className="w-4 h-4 text-sky-500" />
          </div>
          <div className="mt-2">
            <div className="text-lg font-black font-mono tracking-tight text-neutral-900">
              {Math.round(data.currKPIs.totalHours).toLocaleString()} <span className="text-[10px] font-normal text-neutral-500">ч</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-neutral-100 pt-2 text-[10px]">
            <span className="text-neutral-500">Динамика:</span>
            <span className={`font-mono font-black flex items-center gap-0.5 ${trends.hours.color}`}>
              {trends.hours.isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {trends.hours.text}
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: Daily Revenue Chart + Income Structure (Donut) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Revenue line chart */}
        <div className="lg:col-span-2 bg-white border-2 border-neutral-200 p-6 rounded-3xl shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col justify-between">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-sm font-black font-mono uppercase text-slate-900">ДИНАМИКА ВЫРУЧКИ ПО ДНЯМ</h3>
              <p className="text-[10px] font-mono text-neutral-500 uppercase">График распределения доходов по категориям</p>
            </div>
            <div className="flex gap-4 text-[10px] font-mono font-black">
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> ВСЕГО</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> БИЛЬЯРД</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> БАР</div>
            </div>
          </div>

          <div className="h-72 w-full text-[10px] font-mono">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.dailyRevenue} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="totalColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0}/>
                  </linearGradient>
                  <linearGradient id="gameColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                  </linearGradient>
                  <linearGradient id="barColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" />
                <XAxis dataKey="date" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: "#0f172a", 
                    borderColor: "#334155", 
                    borderRadius: "12px",
                    color: "white",
                    fontFamily: "monospace"
                  }}
                />
                <Area type="monotone" dataKey="amount" stroke="#3b82f6" strokeWidth={2.5} fillOpacity={1} fill="url(#totalColor)" />
                <Area type="monotone" dataKey="gameAmount" stroke="#10b981" strokeWidth={1.5} fillOpacity={1} fill="url(#gameColor)" />
                <Area type="monotone" dataKey="barAmount" stroke="#f59e0b" strokeWidth={1.5} fillOpacity={1} fill="url(#barColor)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Structure of revenue (donut chart) */}
        <div className="bg-white border-2 border-neutral-200 p-6 rounded-3xl shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-black font-mono uppercase text-slate-900">СТРУКТУРА ДОХОДОВ</h3>
            <p className="text-[10px] font-mono text-neutral-500 uppercase">Соотношение направлений клуба</p>
          </div>

          <div className="h-56 w-full relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.revenueStructure.filter((x: any) => x.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={85}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {data.revenueStructure.filter((x: any) => x.value > 0).map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={STRUCTURE_COLORS[index % STRUCTURE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: "#0f172a", 
                    borderColor: "#334155", 
                    borderRadius: "8px",
                    color: "white",
                    fontFamily: "monospace",
                    fontSize: "10px"
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            
            {/* Center Summary */}
            <div className="absolute text-center">
              <span className="text-[10px] font-mono font-bold text-neutral-400 uppercase tracking-widest block">Итого</span>
              <span className="text-xl font-black font-mono text-slate-900">{data.currKPIs.revenue.toLocaleString()}</span>
              <span className="text-[9px] font-mono text-neutral-500 block">{currency}</span>
            </div>
          </div>

          <div className="space-y-2 border-t border-neutral-100 pt-4">
            {data.revenueStructure.map((entry: any, index: number) => {
              const share = data.currKPIs.revenue > 0 ? Math.round((entry.value / data.currKPIs.revenue) * 100) : 0;
              return (
                <div key={entry.name} className="flex justify-between items-center text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-md" style={{ backgroundColor: STRUCTURE_COLORS[index] }} />
                    <span className="text-neutral-600 font-bold">{entry.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-black text-slate-900">{entry.value.toLocaleString()} {currency}</span>
                    <span className="text-neutral-400 font-bold ml-1.5">({share}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: Automated Insights Panel */}
      <div className="bg-slate-950 border border-slate-900 p-6 rounded-3xl shadow-xl text-white relative overflow-hidden">
        {/* Ambient design accent */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-bl-full pointer-events-none" />
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-amber-500/10 rounded-xl text-amber-500">
            <Lightbulb className="w-5 h-5 animate-bounce" />
          </div>
          <div>
            <h3 className="text-sm font-black font-mono uppercase tracking-widest text-amber-500">ИНТЕЛЛЕКТУАЛЬНЫЕ ИНСАЙТЫ // СИСТЕМНЫЙ АНАЛИЗ</h3>
            <p className="text-[9px] font-mono text-neutral-500 uppercase">Автоматически сгенерированные бизнес-выводы по текущим данным</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.insights.length > 0 ? (
            data.insights.map((insight: string, idx: number) => {
              // Extract bold text and format simply
              const parts = insight.split("**");
              return (
                <div key={idx} className="flex gap-3 bg-slate-900/60 p-4 rounded-2xl border border-slate-800/40 relative">
                  <div className="text-amber-500 font-mono font-bold text-xs mt-0.5">0{idx + 1}.</div>
                  <div className="text-xs text-neutral-300 leading-relaxed font-mono">
                    {parts.map((p, pIdx) => pIdx % 2 === 1 ? <strong key={pIdx} className="text-white font-black">{p}</strong> : p)}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-2 text-center py-6 text-xs font-mono text-neutral-500">
              Слишком мало данных для генерации выводов за данный период. Попробуйте выбрать больший временной диапазон.
            </div>
          )}
        </div>
      </div>

      {/* Row 4: Table Statistics (Бильярдные Столы) */}
      <div className="bg-white border-2 border-neutral-200 p-6 rounded-3xl shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-neutral-100 rounded-xl text-slate-800">
            <TableProperties className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black font-mono uppercase text-slate-900">ЭФФЕКТИВНОСТЬ ИГРОВЫХ СТОЛОВ</h3>
            <p className="text-[10px] font-mono text-neutral-500 uppercase">Показатели загрузки и доходности каждого стола</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-neutral-100 font-mono text-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-100 text-neutral-500 uppercase text-[9px] font-black tracking-wider">
                <th className="p-4">СТОЛ №</th>
                <th className="p-4 text-center">ИГРОВЫЕ СЕССИИ</th>
                <th className="p-4 text-center">СЫГРАНО ЧАСОВ</th>
                <th className="p-4">КОЭФ. ЗАГРУЗКИ</th>
                <th className="p-4 text-right">ВЫРУЧКА</th>
                <th className="p-4 text-right">ВЫРУЧКА В ЧАС</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {data.tablesStats.length > 0 ? (
                data.tablesStats.map((t: any) => {
                  let loadColor = "bg-rose-500 text-rose-500";
                  let loadBg = "bg-rose-50";
                  if (t.utilization > 25) {
                    loadColor = "bg-amber-500 text-amber-500";
                    loadBg = "bg-amber-50";
                  }
                  if (t.utilization > 50) {
                    loadColor = "bg-emerald-500 text-emerald-500";
                    loadBg = "bg-emerald-50";
                  }

                  return (
                    <tr key={t.number} className="hover:bg-neutral-50/50 transition-all font-bold">
                      <td className="p-4 text-slate-900 font-black">Стол №{t.number}</td>
                      <td className="p-4 text-center text-neutral-600">{t.sessions} шт</td>
                      <td className="p-4 text-center text-neutral-600">{t.hours} ч</td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className="w-24 bg-neutral-100 rounded-full h-2 overflow-hidden">
                            <div className={`h-full ${loadColor.split(" ")[0]}`} style={{ width: `${t.utilization}%` }} />
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] ${loadBg} ${loadColor.split(" ")[1]}`}>
                            {t.utilization}%
                          </span>
                        </div>
                      </td>
                      <td className="p-4 text-right text-slate-900 font-black">{t.revenue.toLocaleString()} {currency}</td>
                      <td className="p-4 text-right text-neutral-600">{t.revPerHour.toLocaleString()} {currency}/ч</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-neutral-400">Нет завершенных сессий столов за данный период</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row 5: Top 10 Bar Items + Peak Hours/Days */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top 10 Bar items */}
        <div className="bg-white border-2 border-neutral-200 p-6 rounded-3xl shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col justify-between">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-neutral-100 rounded-xl text-slate-800">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black font-mono uppercase text-slate-900">ТОП-10 ТОВАРОВ БАРА</h3>
                <p className="text-[10px] font-mono text-neutral-500 uppercase">Лидеры продаж и выручки</p>
              </div>
            </div>

            <div className="bg-neutral-100 p-0.5 rounded-lg flex border border-neutral-200 text-[10px] font-mono font-black no-print">
              <button 
                onClick={() => setBarGrouping("all")}
                className={`px-2.5 py-1 rounded transition-all ${barGrouping === "all" ? "bg-white text-slate-900 shadow-sm" : "text-neutral-500"}`}
              >
                ОТДЕЛЬНО
              </button>
              <button 
                onClick={() => setBarGrouping("category")}
                className={`px-2.5 py-1 rounded transition-all ${barGrouping === "category" ? "bg-white text-slate-900 shadow-sm" : "text-neutral-500"}`}
              >
                КАТЕГОРИИ
              </button>
            </div>
          </div>

          <div className="space-y-3 font-mono text-xs">
            {groupedBarData.length > 0 ? (
              groupedBarData.map((b: any, index: number) => {
                const maxVal = groupedBarData[0]?.revenue || 1;
                const widthPercent = Math.min(100, (b.revenue / maxVal) * 100);
                return (
                  <div key={index} className="space-y-1">
                    <div className="flex justify-between items-center font-bold">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-neutral-400 font-bold">#{index + 1}</span>
                        <span className="text-slate-900 font-black">{b.name}</span>
                        {barGrouping === "all" && (
                          <span className="text-[9px] px-1.5 py-0.2 bg-slate-100 text-slate-500 rounded font-normal">
                            {b.category}
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="text-slate-900 font-black">{b.revenue.toLocaleString()} {currency}</span>
                        {b.quantity && <span className="text-neutral-400 text-[10px] ml-1.5">({b.quantity} шт)</span>}
                      </div>
                    </div>
                    <div className="w-full bg-neutral-100 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-amber-500 h-full rounded-full" style={{ width: `${widthPercent}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-12 text-center text-neutral-400">Нет продаж бара за данный период</div>
            )}
          </div>
        </div>

        {/* Peak Hours Analysis */}
        <div className="bg-white border-2 border-neutral-200 p-6 rounded-3xl shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-black font-mono uppercase text-slate-900">ПОСЕЩАЕМОСТЬ ПО ЧАСАМ (ПИК)</h3>
            <p className="text-[10px] font-mono text-neutral-500 uppercase">Нагрузка на клуб в течение суток</p>
          </div>

          <div className="h-52 w-full mt-4 text-[9px] font-mono">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.peakHours} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f1f1" vertical={false} />
                <XAxis dataKey="hour" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: "#0f172a", 
                    borderColor: "#334155", 
                    borderRadius: "8px",
                    color: "white",
                    fontFamily: "monospace"
                  }}
                />
                <Bar dataKey="revenue" fill="#3b82f6" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="border-t border-neutral-100 pt-4 mt-4">
            <h4 className="text-xs font-black font-mono uppercase text-slate-900 mb-2">НАГРУЗКА ПО ДНЯМ НЕДЕЛИ</h4>
            <div className="grid grid-cols-7 gap-1 text-center font-mono">
              {data.orderedDays.map((d: any) => {
                const maxDayVal = Math.max(...data.orderedDays.map((x: any) => x.revenue)) || 1;
                const fillHeight = Math.min(100, (d.revenue / maxDayVal) * 100);
                return (
                  <div key={d.day} className="flex flex-col items-center gap-1.5">
                    <div className="h-16 w-full bg-neutral-100 rounded-lg overflow-hidden flex items-end">
                      <div className="bg-emerald-500 w-full rounded-b-lg transition-all" style={{ height: `${fillHeight}%` }} />
                    </div>
                    <span className="text-[10px] font-black text-slate-700">{d.day}</span>
                    <span className="text-[8px] text-neutral-400 font-bold block truncate max-w-full">
                      {d.revenue > 0 ? `${Math.round(d.revenue / 1000)}k` : "0"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
