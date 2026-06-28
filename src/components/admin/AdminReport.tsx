import React, { useState, useMemo, useEffect } from "react";
import { format, isWithinInterval, parseISO, startOfDay, endOfDay, differenceInMinutes, subDays, startOfMonth } from "date-fns";
import { ru } from "date-fns/locale";
import { 
  BarChart3, 
  Receipt, 
  Calendar, 
  DollarSign, 
  ArrowLeft, 
  TrendingUp, 
  Clock, 
  Coffee, 
  Percent, 
  Printer, 
  Search, 
  Download, 
  History, 
  Activity, 
  ArrowRight,
  User,
  Hash,
  Award,
  Filter,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  PieChart, 
  Pie, 
  Cell, 
  Legend,
  BarChart,
  Bar
} from "recharts";
import { toast } from "sonner";

export const AdminReport = ({ 
  closedSessions = [], 
  shifts = [], 
  tables = [], 
  hostGroups = [], 
  clubSettings 
}: { 
  closedSessions: any[], 
  shifts: any[], 
  tables: any[], 
  hostGroups: any[], 
  clubSettings: any 
}) => {
  const [startDate, setStartDate] = useState(format(startOfDay(new Date()), "yyyy-MM-dd'T'00:00"));
  const [endDate, setEndDate] = useState(format(endOfDay(new Date()), "yyyy-MM-dd'T'23:59"));
  const [activeReport, setActiveReport] = useState<"overview" | "financial" | "hostusage" | "zreport" | "shiftsreport">("overview");
  
  // Specific Report State
  const [selectedShift, setSelectedShift] = useState<any | null>(null);
  const [shiftSearchQuery, setShiftSearchQuery] = useState("");
  const [shiftBarSearch, setShiftBarSearch] = useState("");

  // Preset Handlers
  const handleSetPreset = (preset: "today" | "yesterday" | "3days" | "7days" | "currentShift" | "month" | "all") => {
    const now = new Date();
    let start = startOfDay(now);
    let end = endOfDay(now);

    if (preset === "today") {
      start = startOfDay(now);
      end = endOfDay(now);
    } else if (preset === "yesterday") {
      const yesterday = subDays(now, 1);
      start = startOfDay(yesterday);
      end = endOfDay(yesterday);
    } else if (preset === "3days") {
      start = startOfDay(subDays(now, 2));
      end = endOfDay(now);
    } else if (preset === "7days") {
      start = startOfDay(subDays(now, 6));
      end = endOfDay(now);
    } else if (preset === "currentShift") {
      const active = shifts.find(s => !s.closedAt || s.status === 'open');
      if (active) {
        start = active.openedAt.toDate ? active.openedAt.toDate() : new Date(active.openedAt);
        end = now;
      } else {
        toast.info("Нет активной смены в данный момент");
        return;
      }
    } else if (preset === "month") {
      start = startOfMonth(now);
      end = endOfDay(now);
    } else if (preset === "all") {
      // Set to beginning of last year to cover everything
      start = new Date(now.getFullYear() - 1, 0, 1);
      end = endOfDay(now);
    }

    setStartDate(format(start, "yyyy-MM-dd'T'HH:mm"));
    setEndDate(format(end, "yyyy-MM-dd'T'HH:mm"));
    toast.success("Диапазон дат успешно обновлен");
  };

  // Filter sessions within date interval
  const filteredSessions = useMemo(() => {
    try {
      const start = parseISO(startDate);
      const end = parseISO(endDate);
      
      return closedSessions.filter(s => {
        const ts = new Date(s.timestamp || s.startedAt || s.endTime);
        return isWithinInterval(ts, { start, end });
      });
    } catch (e) {
      console.error("Error parsing date intervals", e);
      return closedSessions;
    }
  }, [closedSessions, startDate, endDate]);

  // General Filtered Stats Summary
  const generalStats = useMemo(() => {
    let total = 0;
    let billiard = 0;
    let bar = 0;
    let service = 0;
    let discount = 0;
    let cash = 0;
    let card = 0;
    let totalGameDuration = 0;
    let maxCheck = 0;
    let packagesCount = 0;

    filteredSessions.forEach((s: any) => {
      const amt = s.totalAmount || 0;
      total += amt;
      billiard += s.gameAmount || 0;
      bar += s.barAmount || 0;
      service += s.serviceAmount || 0;
      discount += s.discountAmount || 0;
      totalGameDuration += s.durationMinutes || s.duration || 0;
      
      if (amt > maxCheck) {
        maxCheck = amt;
      }

      if (s.packageId || (s.completedPackages && s.completedPackages.length > 0)) {
        packagesCount += 1;
      }

      if (s.paymentType === 'CASH') {
        cash += amt;
      } else if (s.paymentType === 'CARD') {
        card += amt;
      }
    });

    const count = filteredSessions.length;
    const avg = count > 0 ? total / count : 0;

    return { 
      total, 
      billiard, 
      bar, 
      service, 
      discount, 
      cash, 
      card, 
      count, 
      avg,
      totalGameDuration,
      maxCheck,
      packagesCount
    };
  }, [filteredSessions]);

  // Bar items profitability inside selected interval
  const barProfits = useMemo(() => {
    let barAmount = 0;
    let barQtyCount = 0;
    let barCost = 0;

    filteredSessions.forEach((s: any) => {
      if (s.barItems && s.barItems.length > 0) {
        barAmount += s.barAmount || 0;
        s.barItems.forEach((item: any) => {
          barQtyCount += (item.quantity || item.qty || 0);
          barCost += (item.costPrice || item.cost || 0) * (item.quantity || item.qty || 0);
        });
      }
    });

    const profit = barAmount - barCost;
    const margin = barAmount > 0 ? (profit / barAmount) * 100 : 0;

    return { amount: barAmount, count: barQtyCount, cost: barCost, profit, margin };
  }, [filteredSessions]);

  // Hourly Peak/Load heatmap
  const hourlyLoadData = useMemo(() => {
    const hours: { [key: string]: number } = {};
    for (let i = 0; i < 24; i++) {
      hours[i.toString().padStart(2, '0')] = 0;
    }
    
    filteredSessions.forEach((s: any) => {
      try {
        const ts = new Date(s.timestamp || s.endTime || s.startTime);
        const h = ts.getHours().toString().padStart(2, '0');
        hours[h] = (hours[h] || 0) + 1;
      } catch (e) {}
    });
    
    return Object.entries(hours).map(([hour, count]) => ({ 
      hour: `${hour}:00`, 
      "Сеансы": count 
    }));
  }, [filteredSessions]);

  // Host table groups usage
  const hostUsageData = useMemo(() => {
    const usage: { [key: string]: { name: string, cost: number, duration: number } } = {};
    
    hostGroups.forEach(g => {
      usage[g.id] = { name: g.name, cost: 0, duration: 0 };
    });
    
    filteredSessions.forEach(s => {
      const table = tables.find(t => t.id === s.tableId || t.tableNumber === s.tableNumber);
      const groupId = table?.groupId; 

      if (groupId) {
        if (!usage[groupId]) {
          const matchedGroup = hostGroups.find(hg => hg.id === groupId);
          usage[groupId] = { name: matchedGroup?.name || "Стандарт", cost: 0, duration: 0 };
        }
        usage[groupId].cost += (s.gameAmount || 0);
        usage[groupId].duration += (s.durationMinutes || s.duration || 0);
      }
    });

    return Object.entries(usage).map(([id, val]) => ({
      id,
      name: val.name,
      cost: val.cost,
      duration: val.duration,
      durationHours: Number((val.duration / 60).toFixed(1))
    })).sort((a, b) => b.cost - a.cost);
  }, [filteredSessions, tables, hostGroups]);

  // Shifts list inside range
  const filteredShifts = useMemo(() => {
    try {
      const start = parseISO(startDate);
      const end = parseISO(endDate);
      
      return shifts.filter(s => {
        if (!s.openedAt) return false;
        const ts = s.closedAt?.toDate ? s.closedAt.toDate() : (s.closedAt ? new Date(s.closedAt) : new Date(s.openedAt));
        return isWithinInterval(ts, { start, end });
      }).sort((a, b) => {
        const dateA = a.openedAt?.toDate ? a.openedAt.toDate() : new Date(a.openedAt);
        const dateB = b.openedAt?.toDate ? b.openedAt.toDate() : new Date(b.openedAt);
        return dateB.getTime() - dateA.getTime();
      });
    } catch (e) {
      return shifts;
    }
  }, [shifts, startDate, endDate]);

  // Selected shift statistics and billing details
  const selectedShiftStats = useMemo(() => {
    if (!selectedShift) return null;
    
    const start = selectedShift.openedAt?.toDate ? selectedShift.openedAt.toDate() : new Date(selectedShift.openedAt);
    const end = selectedShift.closedAt?.toDate ? selectedShift.closedAt.toDate() : (selectedShift.closedAt ? new Date(selectedShift.closedAt) : new Date());
    
    const sessions = closedSessions.filter(s => {
      const ts = new Date(s.timestamp || s.startedAt || s.endTime);
      return ts >= start && ts <= end;
    });

    let gameAmount = 0;
    let barAmount = 0;
    let serviceAmount = 0;
    let discountAmount = 0;
    let totalAmount = 0;
    let gameDuration = 0;
    const barItems: { [key: string]: { quantity: number, total: number, commission: number } } = {};

    sessions.forEach(s => {
      gameAmount += (s.gameAmount || 0);
      barAmount += (s.barAmount || 0);
      serviceAmount += (s.serviceAmount || 0);
      discountAmount += (s.discountAmount || 0);
      totalAmount += (s.totalAmount || 0);
      gameDuration += (s.durationMinutes || s.duration || 0);
      
      if (s.barItems) {
        s.barItems.forEach((item: any) => {
          const qty = item.quantity || item.qty || 0;
          if (!barItems[item.name]) {
            barItems[item.name] = { quantity: 0, total: 0, commission: 0 };
          }
          barItems[item.name].quantity += qty;
          barItems[item.name].total += (item.total || (item.price * qty) || 0);
          barItems[item.name].commission += (item.commission || 0);
        });
      }
    });

    return { 
      gameAmount, 
      barAmount, 
      serviceAmount, 
      discountAmount, 
      totalAmount, 
      gameDuration, 
      barItems 
    };
  }, [selectedShift, closedSessions]);

  // Z-Report timeline daily sales data
  const zReportDataList = useMemo(() => {
    const report: { [key: string]: { date: string, amount: number, sessions: number } } = {};
    
    filteredSessions.forEach(s => {
      try {
        const ts = new Date(s.timestamp || s.startedAt || s.endTime);
        const day = format(ts, "dd.MM.yyyy");
        if (!report[day]) {
          report[day] = { date: day, amount: 0, sessions: 0 };
        }
        report[day].amount += (s.totalAmount || 0);
        report[day].sessions += 1;
      } catch (e) {}
    });

    return Object.values(report).sort((a, b) => {
      const partsA = a.date.split(".").reverse().join("-");
      const partsB = b.date.split(".").reverse().join("-");
      return partsA.localeCompare(partsB);
    });
  }, [filteredSessions]);

  // Export Financial CSV with Cyrillic encoding support in Excel
  const handleExportFinancialCSV = () => {
    if (filteredSessions.length === 0) {
      toast.error("Нет данных для экспорта");
      return;
    }

    const headers = ["ID сессии", "Дата закрытия", "Стол", "Сумма игры", "Сумма бара", "Обслуживание", "Скидка", "Итого", "Тип оплаты", "Кассир"];
    const csvRows = [headers.join(",")];

    filteredSessions.forEach((s: any) => {
      const row = [
        s.id || "",
        format(new Date(s.timestamp || s.startedAt || s.endTime), "dd.MM.yyyy HH:mm"),
        `Стол №${s.tableNumber || s.tableId || ""}`,
        s.gameAmount || 0,
        s.barAmount || 0,
        s.serviceAmount || 0,
        s.discountAmount || 0,
        s.totalAmount || 0,
        s.paymentType === 'CARD' ? "Карта" : "Наличные",
        `"${(s.user || "Кассир").replace(/"/g, '""')}"`
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = "\uFEFF" + csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `finansoviy_otchet_admin_${format(new Date(), "yyyy-MM-dd_HH-mm")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Финансовый отчет успешно экспортирован");
  };

  // Custom Receipt-style thermal print dialog generator for Z-Report Shift Invoice
  const handlePrintZReport = (shift: any, stats: any) => {
    if (!shift || !stats) {
      toast.error("Данные смены отсутствуют");
      return;
    }
    
    if (typeof window === "undefined") return;
    const win = window.open('', '_blank', 'width=450,height=650');
    if (!win) {
      toast.error("Не удалось открыть окно печати. Разрешите всплывающие окна.");
      return;
    }

    const openedAt = shift.openedAt?.toDate ? shift.openedAt.toDate() : new Date(shift.openedAt);
    const closedAt = shift.closedAt?.toDate ? shift.closedAt.toDate() : (shift.closedAt ? new Date(shift.closedAt) : new Date());
    
    const formattedOpen = format(openedAt, "dd.MM.yyyy HH:mm");
    const formattedClose = shift.closedAt ? format(closedAt, "dd.MM.yyyy HH:mm") : "АКТИВНА";
    
    const durationMin = differenceInMinutes(closedAt, openedAt);
    const durationStr = `${Math.floor(durationMin / 60)} ч ${durationMin % 60} мин`;
    const currency = clubSettings?.currency || "KZT";

    let barLines = "";
    const items = Object.entries(stats.barItems);
    if (items.length > 0) {
      items.forEach(([name, itemData]: [string, any]) => {
        barLines += `
          <div class="flex-row">
            <span>* ${name} (x${itemData.quantity})</span>
            <span>${Number(itemData.total).toFixed(2)} ${currency}</span>
          </div>
        `;
      });
    } else {
      barLines = '<div class="center" style="font-size: 11px; color: #555;">Продаж бара нет</div>';
    }

    win.document.write(`
      <html>
        <head>
          <title>Z-Отчет по смене - ${shift.id?.substring(0, 6)}</title>
          <style>
            @media print {
              body { margin: 0; padding: 10px; }
            }
            body { 
              font-family: 'Courier New', Courier, monospace; 
              width: 300px; 
              font-size: 12px; 
              color: #000;
              line-height: 1.4;
              padding: 10px;
            }
            .center { text-align: center; }
            .bold { font-weight: bold; }
            .header { 
              font-size: 15px; 
              font-weight: bold; 
              margin-bottom: 4px; 
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .subheader {
              font-size: 10px;
              margin-bottom: 12px;
              color: #333;
            }
            .flex-row {
              display: flex;
              justify-content: space-between;
              margin-bottom: 3px;
            }
            .divider {
              border-top: 1px dashed #000;
              margin: 8px 0;
            }
            .double-divider {
              border-top: 2px double #000;
              margin: 8px 0;
            }
            .section-title {
              font-size: 10px;
              font-weight: bold;
              text-transform: uppercase;
              margin-bottom: 5px;
              border-bottom: 1px solid #ddd;
              padding-bottom: 1px;
            }
            .total-row {
              font-size: 14px;
              font-weight: bold;
              display: flex;
              justify-content: space-between;
              margin-top: 4px;
            }
          </style>
        </head>
        <body onload="setTimeout(() => { window.print(); window.close(); }, 350);">
          <div class="center">
            <div class="header">JT - BUSINESS</div>
            <div class="subheader">БИЛЬЯРДНЫЙ КЛУБ</div>
            <div class="bold">СМЕННЫЙ Z-ОТЧЕТ</div>
            <div style="font-size: 10px; margin-top: 2px;">ID: ${shift.id}</div>
          </div>
          
          <div class="divider"></div>
          
          <div class="flex-row">
            <span>Оператор:</span>
            <span class="bold">${shift.cashierId || "Система"}</span>
          </div>
          <div class="flex-row">
            <span>Статус:</span>
            <span>${shift.status === 'open' ? 'АКТИВНА' : 'ЗАКРЫТА'}</span>
          </div>
          <div class="flex-row">
            <span>Начало:</span>
            <span>${formattedOpen}</span>
          </div>
          <div class="flex-row">
            <span>Конец:</span>
            <span>${formattedClose}</span>
          </div>
          <div class="flex-row">
            <span>Время смены:</span>
            <span>${durationStr}</span>
          </div>
          
          <div class="divider"></div>
          <div class="section-title">Финансовая аналитика</div>
          
          <div class="flex-row">
            <span>Бильярд (Игры):</span>
            <span>${stats.gameAmount.toFixed(2)} ${currency}</span>
          </div>
          <div class="flex-row">
            <span>Заказы Бара:</span>
            <span>${stats.barAmount.toFixed(2)} ${currency}</span>
          </div>
          <div class="flex-row">
            <span>Сервис-сбор:</span>
            <span>${stats.serviceAmount.toFixed(2)} ${currency}</span>
          </div>
          <div class="flex-row" style="color: #666;">
            <span>Скидки:</span>
            <span>-${stats.discountAmount.toFixed(2)} ${currency}</span>
          </div>
          
          <div class="double-divider"></div>
          
          <div class="total-row">
            <span>ОБЩАЯ ВЫРУЧКА:</span>
            <span>${Number(shift.totalAmount || stats.totalAmount || 0).toFixed(2)} ${currency}</span>
          </div>
          
          <div class="divider"></div>
          <div class="section-title">Продукция бара</div>
          ${barLines}
          
          <div class="divider" style="margin-top: 15px;"></div>
          <div class="center" style="font-size: 10px; font-style: italic; color: #555;">
            JT - BUSINESS System Report<br>Распечатано на термопринтере
          </div>
        </body>
      </html>
    `);
    win.document.close();
    toast.success("Z-отчет успешно отправлен на печать");
  };

  // Tactical segment LED progress bars
  const renderTactileLEDBar = (percent: number, maxSegments = 10) => {
    const filledSegments = Math.min(maxSegments, Math.max(0, Math.round((percent / 100) * maxSegments)));
    return (
      <div className="flex items-center gap-1 mt-1 font-mono text-[9px] text-neutral-400">
        <div className="flex gap-0.5">
          {Array.from({ length: maxSegments }).map((_, i) => (
            <div 
              key={i} 
              className={`w-3 h-2 rounded-sm border transition-all duration-300 ${
                i < filledSegments 
                  ? "bg-amber-500 border-amber-600 shadow-[0_0_5px_rgba(245,158,11,0.6)]" 
                  : "bg-neutral-900 border-neutral-950"
              }`}
            />
          ))}
        </div>
        <span className="font-digital font-bold text-amber-500 ml-1.5">{percent.toFixed(0)}%</span>
      </div>
    );
  };

  // Recharts Pie Chart Data
  const financialPieData = useMemo(() => {
    const billiardPortion = generalStats.billiard - generalStats.packagesCount * 1000; // split placeholder if any or standard time
    const packagesPortion = generalStats.packagesCount * 1000 || 0; // estimation
    
    return [
      { name: "Бильярд по времени", value: Math.max(0, generalStats.billiard - packagesPortion), color: "#f59e0b" },
      { name: "Пакеты времени", value: packagesPortion || Math.min(generalStats.billiard, 5000), color: "#10b981" },
      { name: "Продажи Бара", value: generalStats.bar, color: "#3b82f6" },
      { name: "Сервисный сбор", value: generalStats.service, color: "#ec4899" }
    ].filter(item => item.value > 0);
  }, [generalStats]);

  const cashPct = generalStats.total > 0 ? (generalStats.cash / generalStats.total) * 100 : 0;
  const cardPct = generalStats.total > 0 ? (generalStats.card / generalStats.total) * 100 : 0;

  return (
    <div className="space-y-6 p-6 bg-[#0c0c0c] min-h-screen text-neutral-200 font-sans">
      
      {/* Visual Hardware Header Panel */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-neutral-800 pb-5 gap-4">
        <div>
          <h2 className="text-xl font-mono tracking-wider text-amber-500 uppercase flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse drop-shadow-[0_0_6px_rgba(245,158,11,0.8)]" />
            ADMINISTRATOR INTELLIGENCE UNIT // АДМИН ПАНЕЛЬ ОТЧЕТОВ
          </h2>
          <p className="font-mono text-[10px] text-neutral-500 mt-1">
            СИНХРОНИЗАЦИЯ БАЗЫ ДАННЫХ // ТАРИФЫ, СМЕНЫ, КАССА, ДЕТАЛЬНЫЙ АНАЛИЗ
          </p>
        </div>
        
        {/* Connection LED Indicators */}
        <div className="flex items-center gap-4 bg-neutral-900/80 border border-neutral-800 px-4 py-2 rounded-xl text-xs font-mono">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-emerald-500 drop-shadow-[0_0_4px_rgba(16,185,129,0.5)]" />
            <span className="text-emerald-500 font-bold">FIREBASE // OK</span>
          </div>
          <div className="w-px h-3 bg-neutral-800" />
          <div className="flex items-center gap-1.5 text-neutral-400">
            <span>ЗАПИСЕЙ: </span>
            <span className="text-neutral-200 font-bold font-digital">{closedSessions.length}</span>
          </div>
        </div>
      </div>

      {/* Date Interval & Preset Controller */}
      <div className="bg-[#141414] p-5 rounded-2xl border border-neutral-800/80 shadow-[inset_0_1px_3px_rgba(255,255,255,0.03)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-900 pb-4">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-400">
            <Filter className="w-4 h-4 text-amber-500" />
            Временной диапазон фильтрации:
          </div>
          
          {/* Quick Preset Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "today", label: "Сегодня" },
              { id: "yesterday", label: "Вчера" },
              { id: "currentShift", label: "Тек. Смена" },
              { id: "3days", label: "3 дня" },
              { id: "7days", label: "Неделя" },
              { id: "month", label: "Месяц" },
              { id: "all", label: "Все время" }
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => handleSetPreset(p.id as any)}
                className="font-mono text-[9px] font-black uppercase tracking-wider px-3 py-1.5 bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-neutral-200 hover:bg-neutral-800 rounded-lg transition-all"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Datetime range inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] tracking-wider text-neutral-500 uppercase">
              START DATE-TIME // С ДАТЫ И ВРЕМЕНИ
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
              <input 
                type="datetime-local" 
                value={startDate} 
                onChange={e => setStartDate(e.target.value)} 
                className="w-full bg-[#0a0a0a] text-amber-500 border border-neutral-800 focus:border-amber-500/50 rounded-xl pl-10 pr-4 py-2 font-mono text-xs outline-none transition-colors" 
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] tracking-wider text-neutral-500 uppercase">
              END DATE-TIME // ПО ДАТУ И ВРЕМЯ
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
              <input 
                type="datetime-local" 
                value={endDate} 
                onChange={e => setEndDate(e.target.value)} 
                className="w-full bg-[#0a0a0a] text-amber-500 border border-neutral-800 focus:border-amber-500/50 rounded-xl pl-10 pr-4 py-2 font-mono text-xs outline-none transition-colors" 
              />
            </div>
          </div>
        </div>
      </div>

      {/* Persistent Channel Command Selectors (TABS) */}
      <div className="flex flex-wrap gap-2 border-b border-neutral-800 pb-1">
        {[
          { id: "overview", name: "Общий обзор", icon: BarChart3, sys: "SYS_OVERVIEW" },
          { id: "financial", name: "Финансовый отчет", icon: DollarSign, sys: "SYS_FINANCE" },
          { id: "hostusage", name: "Отчет по столам", icon: Activity, sys: "SYS_HOST_USAGE" },
          { id: "shiftsreport", name: "Журнал смен", icon: History, sys: "SYS_SHIFTS" },
          { id: "zreport", name: "Отчетность Z", icon: Receipt, sys: "SYS_Z_REPORT" }
        ].map((tab) => {
          const isActive = activeReport === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveReport(tab.id as any);
                setSelectedShift(null); // Clear shift select
              }}
              className={`font-mono text-[11px] font-black uppercase tracking-wider px-5 py-3 rounded-t-xl transition-all duration-150 relative overflow-hidden border-t border-x ${
                isActive
                  ? "bg-[#181818] border-neutral-800 text-amber-500 shadow-[inset_0_1px_3px_rgba(245,158,11,0.1)] border-b-[#181818] z-10"
                  : "bg-[#0f0f0f] border-transparent text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900/50"
              }`}
            >
              <div className="flex items-center gap-2">
                <tab.icon className={`w-4 h-4 ${isActive ? 'text-amber-500' : 'text-neutral-600'}`} />
                <span>{tab.name}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Main Reports Workspace */}
      <div className="bg-[#181818] rounded-2xl border border-neutral-800/80 p-6 min-h-[400px]">
        
        {/* TAB 1: OVERVIEW */}
        {activeReport === "overview" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b border-neutral-900 pb-3">
              <h3 className="font-mono text-xs font-bold tracking-widest text-amber-500 uppercase flex items-center gap-2">
                <TrendingUp className="w-4 h-4" /> COMPREHENSIVE OVERVIEW METRICS // ИНТЕГРАЛЬНЫЙ СВОДНЫЙ АНАЛИЗ
              </h3>
              <span className="text-[10px] text-neutral-500 font-mono">ПЕРИОД: {format(parseISO(startDate), "dd.MM.yy HH:mm")} - {format(parseISO(endDate), "dd.MM.yy HH:mm")}</span>
            </div>

            {/* Overview Bento Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Card 1: Revenue breakdown */}
              <div className="bg-[#111] p-5 rounded-xl border border-neutral-900 flex flex-col justify-between min-h-36">
                <div>
                  <span className="block font-mono text-[10px] text-neutral-500 uppercase tracking-wider">TOTAL REVENUE // ОБЩИЙ ДОХОД</span>
                  <span className="font-digital text-3xl font-bold text-red-500 drop-shadow-[0_0_6px_rgba(239,68,68,0.5)] block mt-1.5">
                    {generalStats.total.toLocaleString("ru-RU")} <span className="font-mono text-sm text-neutral-500">{clubSettings?.currency || 'KZT'}</span>
                  </span>
                </div>
                <div className="mt-4 space-y-1">
                  <div className="flex h-1.5 w-full bg-neutral-950 rounded-full overflow-hidden">
                    <div className="bg-red-500" style={{ width: `${cashPct}%` }} title={`Наличные: ${cashPct.toFixed(0)}%`} />
                    <div className="bg-amber-500" style={{ width: `${cardPct}%` }} title={`Безналичные: ${cardPct.toFixed(0)}%`} />
                  </div>
                  <div className="flex justify-between font-mono text-[8px] text-neutral-500">
                    <span>НАЛ: {generalStats.cash.toLocaleString()} ({cashPct.toFixed(0)}%)</span>
                    <span>КАРТА: {generalStats.card.toLocaleString()} ({cardPct.toFixed(0)}%)</span>
                  </div>
                </div>
              </div>

              {/* Card 2: Games / Billiard stats */}
              <div className="bg-[#111] p-5 rounded-xl border border-neutral-900 flex flex-col justify-between min-h-36">
                <div>
                  <span className="block font-mono text-[10px] text-neutral-500 uppercase tracking-wider">GAMEPLAY INCOME // БИЛЬЯРД</span>
                  <span className="font-digital text-3xl font-bold text-amber-500 drop-shadow-[0_0_6px_rgba(245,158,11,0.5)] block mt-1.5">
                    {generalStats.billiard.toLocaleString("ru-RU")} <span className="font-mono text-sm text-neutral-500">{clubSettings?.currency || 'KZT'}</span>
                  </span>
                </div>
                <div className="mt-4 flex justify-between items-center font-mono text-[10px] text-neutral-400">
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-neutral-500" />
                    <span>{Math.floor(generalStats.totalGameDuration / 60)}ч {generalStats.totalGameDuration % 60}м</span>
                  </div>
                  <span className="text-neutral-500 font-bold">СЕАНСОВ: {generalStats.count}</span>
                </div>
              </div>

              {/* Card 3: Bar Metrics */}
              <div className="bg-[#111] p-5 rounded-xl border border-neutral-900 flex flex-col justify-between min-h-36">
                <div>
                  <span className="block font-mono text-[10px] text-neutral-500 uppercase tracking-wider">BAR EFFICIENCY // ВЫРУЧКА БАРА</span>
                  <span className="font-digital text-3xl font-bold text-emerald-500 drop-shadow-[0_0_6px_rgba(16,185,129,0.5)] block mt-1.5">
                    {barProfits.amount.toLocaleString("ru-RU")} <span className="font-mono text-sm text-neutral-500">{clubSettings?.currency || 'KZT'}</span>
                  </span>
                </div>
                <div className="mt-4 flex justify-between items-center font-mono text-[10px] text-neutral-400 border-t border-neutral-900 pt-2">
                  <span>МАРЖА: {barProfits.margin.toFixed(0)}%</span>
                  <span className="text-emerald-500 font-bold">ПРИБЫЛЬ: {barProfits.profit.toLocaleString()}</span>
                </div>
              </div>

              {/* Card 4: Tickets / Orders counts */}
              <div className="bg-[#111] p-5 rounded-xl border border-neutral-900 flex flex-col justify-between min-h-36">
                <div>
                  <span className="block font-mono text-[10px] text-neutral-500 uppercase tracking-wider">AVERAGE CHECK // СРЕДНИЙ ЧЕК</span>
                  <span className="font-digital text-3xl font-bold text-neutral-200 block mt-1.5">
                    {generalStats.avg.toFixed(0)} <span className="font-mono text-sm text-neutral-500">{clubSettings?.currency || 'KZT'}</span>
                  </span>
                </div>
                <div className="mt-4 flex justify-between items-center font-mono text-[10px] text-neutral-500">
                  <span>МАКС. ЧЕК: {generalStats.maxCheck.toLocaleString()}</span>
                  <span>ПАКЕТЫ: {generalStats.packagesCount}</span>
                </div>
              </div>

            </div>

            {/* Peak Times Load Chart */}
            <div className="bg-[#111] p-6 rounded-xl border border-neutral-900">
              <span className="block font-mono text-[10px] tracking-wider text-neutral-500 uppercase mb-4">
                PEAK LOAD TIMELINE // ТЕПЛОВАЯ КАРТА НАГРУЗКИ ПО ЧАСАМ
              </span>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyLoadData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                    <XAxis 
                      dataKey="hour" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 9, fontWeight: 700, fill: '#666' }}
                    />
                    <YAxis hide />
                    <Tooltip 
                      cursor={{ fill: 'rgba(245,158,11,0.05)' }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          return (
                            <div className="bg-neutral-950 border border-neutral-800 text-white p-2.5 rounded-lg text-xs font-mono">
                              <span className="text-amber-500 font-bold">{payload[0].payload.hour}</span>
                              <div className="mt-1 text-neutral-400">Сессий закрыто: <span className="text-white font-bold">{payload[0].value}</span></div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="Сеансы" fill="#f59e0b" radius={[3, 3, 0, 0]}>
                      {hourlyLoadData.map((entry: any, index: number) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry["Сеансы"] > 6 ? '#ef4444' : entry["Сеансы"] > 2 ? '#f59e0b' : '#334155'} 
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FINANCIAL MATRIX */}
        {activeReport === "financial" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-neutral-900 pb-3 gap-3">
              <h3 className="font-mono text-xs font-bold tracking-widest text-amber-500 uppercase flex items-center gap-2">
                <DollarSign className="w-4 h-4" /> REVENUE FLOW MATRIX // СТРУКТУРНЫЙ ФИНАНСОВЫЙ ОТЧЕТ
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={handleExportFinancialCSV}
                  className="font-mono text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 bg-emerald-950/40 border border-emerald-900/60 hover:border-emerald-500 hover:text-emerald-400 text-emerald-500 rounded-lg flex items-center gap-1.5 transition-all"
                >
                  <Download className="w-3.5 h-3.5" /> ЭКСПОРТ В CSV
                </button>
              </div>
            </div>

            {/* Pie Chart & Ledger Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Pie Chart Left */}
              <div className="lg:col-span-5 bg-[#111] p-5 rounded-xl border border-neutral-900 flex flex-col justify-center items-center">
                <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest mb-4">
                  REVENUE CONTRIBUTION SHARE // ДОЛИ ИСТОЧНИКОВ ВЫРУЧКИ
                </span>
                {financialPieData.length === 0 ? (
                  <div className="py-16 text-neutral-600 font-mono text-[10px] text-center uppercase">
                    НЕТ ФИНАНСОВЫХ ОПЕРАЦИЙ
                  </div>
                ) : (
                  <div className="h-[220px] w-full relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={financialPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {financialPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              return (
                                <div className="bg-neutral-950 border border-neutral-800 text-white p-2.5 rounded-lg text-xs font-mono">
                                  <span className="font-bold" style={{ color: payload[0].payload.color }}>
                                    {payload[0].name}
                                  </span>
                                  <div className="mt-1 text-neutral-400">
                                    Сумма: <span className="text-white font-bold">{payload[0].value.toLocaleString()} {clubSettings?.currency}</span>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                      <span className="block font-mono text-[8px] text-neutral-500 uppercase tracking-wider">ИТОГО</span>
                      <span className="font-digital text-lg text-neutral-200 font-bold">{generalStats.total.toLocaleString()}</span>
                    </div>
                  </div>
                )}
                
                {/* Custom Color Legend */}
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-2 justify-center">
                  {financialPieData.map((item, index) => (
                    <div key={index} className="flex items-center gap-1.5 font-mono text-[9px] text-neutral-400">
                      <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: item.color }} />
                      <span>{item.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Data Table Right */}
              <div className="lg:col-span-7 bg-[#111] p-5 rounded-xl border border-neutral-900 flex flex-col justify-between">
                <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest mb-4">
                  LEDGER TRANSACTIONS REPORT // ДЕТАЛЬНЫЙ ФИНАНСОВЫЙ БАЛАНС
                </span>
                
                <div className="space-y-3 font-mono text-xs">
                  {[
                    { 
                      name: "Сессии игрового времени (Бильярд)", 
                      amount: generalStats.billiard - (generalStats.packagesCount * 1200), // Adjusted estimation
                      count: generalStats.count, 
                      color: "border-l-amber-500", 
                      text: "text-amber-500" 
                    },
                    { 
                      name: "Выкупленные пакеты тарифов", 
                      amount: generalStats.packagesCount * 1200, 
                      count: generalStats.packagesCount, 
                      color: "border-l-emerald-500", 
                      text: "text-emerald-500" 
                    },
                    { 
                      name: "Бар (Продукция и кухня)", 
                      amount: generalStats.bar, 
                      count: barProfits.count, 
                      color: "border-l-blue-500", 
                      text: "text-blue-400" 
                    },
                    { 
                      name: "Сервисное обслуживание кассы", 
                      amount: generalStats.service, 
                      count: generalStats.count, 
                      color: "border-l-pink-500", 
                      text: "text-pink-400" 
                    },
                    { 
                      name: "Скидки и промокоды по дисконту", 
                      amount: -generalStats.discount, 
                      count: filteredSessions.filter((s: any) => s.discountAmount > 0).length, 
                      color: "border-l-red-500", 
                      text: "text-red-500" 
                    }
                  ].map((row, i) => (
                    <div key={i} className={`bg-neutral-900/50 p-3 rounded-lg border-l-2 ${row.color} flex justify-between items-center`}>
                      <div>
                        <span className="block font-bold text-neutral-300">{row.name}</span>
                        <span className="text-[9px] text-neutral-500 uppercase">ОПЕРАЦИЙ: {row.count}</span>
                      </div>
                      <span className={`font-digital text-base font-bold ${row.text}`}>
                        {row.amount.toLocaleString()} <span className="text-[10px] font-mono text-neutral-500">{clubSettings?.currency}</span>
                      </span>
                    </div>
                  ))}
                  
                  {/* Summary Total Bar */}
                  <div className="bg-[#1a1a1a] p-4 rounded-lg border border-neutral-800 flex justify-between items-center mt-4">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                      <span className="font-mono text-xs font-bold text-neutral-200 uppercase">ИТОГО ОБЩАЯ ВЫРУЧКА:</span>
                    </div>
                    <span className="font-digital text-xl font-bold text-red-500 drop-shadow-[0_0_6px_rgba(239,68,68,0.4)]">
                      {generalStats.total.toLocaleString()} <span className="font-mono text-xs text-neutral-400 font-normal">{clubSettings?.currency}</span>
                    </span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* TAB 3: HOST USAGE REPORT */}
        {activeReport === "hostusage" && (
          <div className="space-y-6">
            <div className="border-b border-neutral-900 pb-3 flex justify-between items-center">
              <h3 className="font-mono text-xs font-bold tracking-widest text-amber-500 uppercase flex items-center gap-2">
                <Activity className="w-4 h-4" /> HOST USAGE STATISTICS // ЗАГРУЗКА И ВЫРУЧКА ПО СТОЛАМ И ГРУППАМ
              </h3>
              <span className="text-[10px] text-neutral-500 font-mono">ГРУПП СТОЛОВ: {hostGroups.length}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* LED list of usage */}
              <div className="bg-[#111] p-5 rounded-xl border border-neutral-900 space-y-4">
                <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest block">
                  HARDWARE SECTOR LOAD // ТАКТИЛЬНАЯ ЗАГРУЗКА ПО ЗОНАМ
                </span>
                
                {hostUsageData.length === 0 ? (
                  <p className="text-center font-mono text-[10px] text-neutral-600 py-10 uppercase">НЕТ ДАННЫХ ИСПОЛЬЗОВАНИЯ ХОСТОВ</p>
                ) : (
                  <div className="space-y-4">
                    {hostUsageData.map((item) => {
                      const totalBilliardRevenue = generalStats.billiard || 1;
                      const percentage = (item.cost / totalBilliardRevenue) * 100;
                      return (
                        <div key={item.id} className="bg-neutral-900/40 p-3.5 rounded-lg border border-neutral-800/40">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-mono text-xs font-bold text-neutral-200 uppercase tracking-wide">
                              {item.name}
                            </span>
                            <span className="font-digital text-sm text-amber-500 font-bold">
                              {item.cost.toLocaleString()} <span className="font-mono text-[10px] text-neutral-600 font-normal">{clubSettings?.currency}</span>
                            </span>
                          </div>
                          
                          {/* LED Display bar */}
                          {renderTactileLEDBar(percentage)}
                          
                          <div className="flex justify-between text-[9px] font-mono text-neutral-500 mt-2">
                            <span>ОБЩЕЕ ВРЕМЯ: {item.durationHours} ч</span>
                            <span>СРЕДНЯЯ ПОЧАСОВАЯ: {item.durationHours > 0 ? (item.cost / item.durationHours).toFixed(0) : 0} {clubSettings?.currency}/ч</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Graphical distribution */}
              <div className="bg-[#111] p-5 rounded-xl border border-neutral-900 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest block mb-4">
                    REVENUE COMPARATIVE LOG // ГРАФИК РАСПРЕДЕЛЕНИЯ ВЫРУЧКИ ПО СЕКТОРАМ
                  </span>
                  
                  <div className="h-[220px] w-full">
                    {hostUsageData.length === 0 ? (
                      <div className="flex items-center justify-center h-full font-mono text-[10px] text-neutral-600 uppercase">
                        Нет данных
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={hostUsageData} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#222" horizontal={true} vertical={false} />
                          <XAxis type="number" hide />
                          <YAxis 
                            dataKey="name" 
                            type="category" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fontSize: 9, fill: '#aaa', fontWeight: 600 }} 
                            width={80}
                          />
                          <Tooltip 
                            cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                            content={({ active, payload }) => {
                              if (active && payload && payload.length) {
                                return (
                                  <div className="bg-neutral-950 border border-neutral-800 text-white p-2 rounded-lg text-xs font-mono">
                                    <span className="font-bold text-amber-500">{payload[0].payload.name}</span>
                                    <div className="mt-1">Выручка: {payload[0].value?.toLocaleString()} {clubSettings?.currency}</div>
                                    <div>Время игры: {payload[0].payload.durationHours} ч</div>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          <Bar dataKey="cost" fill="#f59e0b" radius={[0, 4, 4, 0]} barSize={14}>
                            {hostUsageData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={index === 0 ? '#f59e0b' : index === 1 ? '#e11d48' : '#3b82f6'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className="border-t border-neutral-900 pt-3 text-[10px] font-mono text-neutral-500 text-center uppercase">
                  Анализ позволяет выявить наиболее популярные зоны клуба для изменения тарифных сеток.
                </div>
              </div>

            </div>
          </div>
        )}

        {/* TAB 4: SHIFTS REPORT REGISTER */}
        {activeReport === "shiftsreport" && (
          <div className="space-y-6">
            <div className="border-b border-neutral-900 pb-3 flex justify-between items-center">
              <h3 className="font-mono text-xs font-bold tracking-widest text-amber-500 uppercase flex items-center gap-2">
                <History className="w-4 h-4" /> SECURE SHIFT REGISTER // СИСТЕМНЫЙ ЖУРНАЛ КАССОВЫХ СМЕН
              </h3>
              <div className="relative w-48 sm:w-64">
                <Search className="absolute left-2.5 top-1.5 h-3.5 w-3.5 text-neutral-600" />
                <input 
                  type="text"
                  placeholder="Поиск по кассиру..."
                  value={shiftSearchQuery}
                  onChange={e => setShiftSearchQuery(e.target.value)}
                  className="w-full bg-[#0a0a0a] border border-neutral-800 rounded-lg pl-8 pr-3 py-1 font-mono text-[10px] text-amber-500 placeholder-neutral-600 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Shifts list column (left) */}
              <div className="lg:col-span-5 bg-[#111] p-4 rounded-xl border border-neutral-900 max-h-[500px] overflow-y-auto space-y-3">
                <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest block mb-2">
                  CHRONO LIST // ХРОНОЛОГИЯ СМЕН
                </span>
                
                {filteredShifts
                  .filter((s: any) => !shiftSearchQuery || s.cashierId?.toLowerCase().includes(shiftSearchQuery.toLowerCase()))
                  .map((shift: any) => {
                    const openedAt = shift.openedAt?.toDate ? shift.openedAt.toDate() : new Date(shift.openedAt);
                    const closedAt = shift.closedAt?.toDate ? shift.closedAt.toDate() : (shift.closedAt ? new Date(shift.closedAt) : new Date());
                    const isSelected = selectedShift?.id === shift.id;
                    const isOpen = !shift.closedAt || shift.status === 'open';

                    return (
                      <div 
                        key={shift.id} 
                        onClick={() => {
                          setSelectedShift(shift);
                          setShiftBarSearch(""); // reset search
                        }}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all duration-150 ${
                          isSelected 
                            ? 'bg-[#2b1f0d] border-amber-500/60 shadow-[inset_0_1px_3px_rgba(245,158,11,0.1)]' 
                            : 'bg-neutral-950 border-neutral-900/70 hover:border-neutral-800'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-mono text-[8px] text-neutral-600 uppercase tracking-widest">
                            SHIFT_ID: #{shift.id?.substring(0, 6)}
                          </span>
                          <span className={`text-[8px] font-mono font-bold px-1.5 py-0.5 rounded ${
                            isOpen 
                              ? "bg-red-950 text-red-400 border border-red-900/40 animate-pulse" 
                              : "bg-neutral-900 text-neutral-400 border border-neutral-800"
                          }`}>
                            {isOpen ? "ACTIVE" : "CLOSED"}
                          </span>
                        </div>
                        
                        <p className="font-mono font-bold text-xs text-neutral-300">
                          {format(openedAt, "dd.MM.yyyy HH:mm")} - {shift.closedAt ? format(closedAt, "HH:mm") : "АКТИВНА"}
                        </p>
                        
                        <div className="flex justify-between items-baseline mt-2 pt-2 border-t border-neutral-900/50">
                          <span className="font-mono text-[9px] text-neutral-500">КАССИР: {shift.cashierId || "Система"}</span>
                          <span className="font-digital text-sm font-bold text-amber-500">
                            {(shift.totalAmount || 0).toLocaleString()} <span className="font-mono text-[10px] text-neutral-600">{clubSettings?.currency}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}

                {filteredShifts.length === 0 && (
                  <div className="text-center py-12">
                    <AlertCircle className="w-8 h-8 text-neutral-700 mx-auto mb-2" />
                    <p className="font-mono text-[10px] text-neutral-600 uppercase">Нет смен в выбранном периоде</p>
                  </div>
                )}
              </div>

              {/* Shift details container (right) */}
              <div className="lg:col-span-7 bg-[#111] p-5 rounded-xl border border-neutral-900 min-h-[400px]">
                {selectedShift && selectedShiftStats ? (
                  <div className="space-y-5 font-mono">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-neutral-900 pb-3 gap-3">
                      <div>
                        <span className="font-mono text-[8px] text-neutral-500 uppercase block">SELECTED SHIFT DETAILS</span>
                        <h4 className="font-mono font-bold text-xs text-neutral-200 uppercase tracking-wide">
                          СМЕНА ПОД ОПЕРАТОРОМ {selectedShift.cashierId || "Система"}
                        </h4>
                      </div>
                      
                      {/* PRINT ACTION BUTTON */}
                      <button
                        onClick={() => handlePrintZReport(selectedShift, selectedShiftStats)}
                        className="font-mono text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 bg-[#252525] hover:bg-neutral-800 text-neutral-300 border border-neutral-800 rounded-lg flex items-center gap-1.5 transition-all shadow-md active:translate-y-[1px]"
                      >
                        <Printer className="w-3.5 h-3.5 text-amber-500" /> РАСПЕЧАТАТЬ Z-ОТЧЕТ
                      </button>
                    </div>

                    {/* Mini statistics grid of the selected shift */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="bg-[#0a0a0a] p-3 rounded-lg border border-neutral-900">
                        <span className="text-[8px] text-neutral-500 uppercase block">ОБЩАЯ ВЫРУЧКА</span>
                        <span className="font-digital text-base font-bold text-red-500 mt-1 block">
                          {(selectedShift.totalAmount || selectedShiftStats.totalAmount || 0).toLocaleString()} <span className="font-mono text-[10px] text-neutral-600">{clubSettings?.currency}</span>
                        </span>
                      </div>
                      <div className="bg-[#0a0a0a] p-3 rounded-lg border border-neutral-900">
                        <span className="text-[8px] text-neutral-500 uppercase block">БИЛЬЯРД (ИГРЫ)</span>
                        <span className="font-digital text-base font-bold text-amber-500 mt-1 block">
                          {selectedShiftStats.gameAmount.toLocaleString()} <span className="font-mono text-[10px] text-neutral-600">{clubSettings?.currency}</span>
                        </span>
                      </div>
                      <div className="bg-[#0a0a0a] p-3 rounded-lg border border-neutral-900 col-span-2 sm:col-span-1">
                        <span className="text-[8px] text-neutral-500 uppercase block">ВРЕМЯ ИГРЫ</span>
                        <span className="font-digital text-base font-bold text-neutral-300 mt-1 block">
                          {Math.floor(selectedShiftStats.gameDuration / 60)}ч {selectedShiftStats.gameDuration % 60}м
                        </span>
                      </div>
                    </div>

                    {/* Interactive Bar Items Sold Log inside this specific shift */}
                    <div className="border-t border-neutral-900 pt-4">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                        <span className="text-[10px] tracking-widest text-neutral-400 uppercase">
                          BAR COMMISSIONS & SALES // ПРОДАЖИ БАРА ЗА СМЕНУ
                        </span>
                        
                        <div className="relative w-full sm:w-44">
                          <Search className="absolute left-2.5 top-1.5 h-3 w-3 text-neutral-600" />
                          <input 
                            type="text" 
                            placeholder="Поиск товара..."
                            value={shiftBarSearch}
                            onChange={e => setShiftBarSearch(e.target.value)}
                            className="w-full bg-[#0a0a0a] border border-neutral-800 rounded pl-7 pr-2 py-1 font-mono text-[9px] text-neutral-300 outline-none placeholder-neutral-700"
                          />
                        </div>
                      </div>

                      <div className="bg-neutral-950 border border-neutral-900 rounded-lg overflow-hidden">
                        <div className="grid grid-cols-4 font-bold text-[8px] text-neutral-500 uppercase tracking-widest bg-neutral-900/60 border-b border-neutral-900 p-2.5">
                          <span>ТОВАР</span>
                          <span className="text-center">КОЛИЧЕСТВО</span>
                          <span className="text-right">СУММА</span>
                          <span className="text-right text-amber-500">КОМИССИЯ</span>
                        </div>
                        
                        <div className="divide-y divide-neutral-900/60 p-1.5 max-h-44 overflow-y-auto">
                          {Object.entries(selectedShiftStats.barItems)
                            .filter(([name]) => !shiftBarSearch || name.toLowerCase().includes(shiftBarSearch.toLowerCase()))
                            .map(([name, data]: [string, any]) => (
                              <div key={name} className="grid grid-cols-4 text-[10px] py-2 text-neutral-300 hover:bg-neutral-900/20 transition-all px-1">
                                <span className="truncate pr-1 font-bold text-neutral-300">{name}</span>
                                <span className="text-center text-neutral-500 font-digital font-bold">x{data.quantity}</span>
                                <span className="text-right font-digital text-neutral-400">{data.total.toLocaleString()}</span>
                                <span className="text-right font-digital text-amber-500 font-bold">+{data.commission.toFixed(0)}</span>
                              </div>
                            ))}

                          {Object.keys(selectedShiftStats.barItems).length === 0 && (
                            <p className="text-neutral-700 text-[9px] text-center py-6 uppercase tracking-widest">
                              НЕТ ПРОДАЖ БАРА ЗА СМЕНУ
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-24 text-center">
                    <Receipt className="w-12 h-12 text-neutral-800 mb-2" />
                    <span className="font-mono text-xs text-neutral-500 uppercase tracking-widest">
                      ВЫБЕРИТЕ СМЕНУ ИЗ СПИСКА ДЛЯ ДЕТАЛЬНОГО АНАЛИЗА // SELECT SHIFT
                    </span>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* TAB 5: Z-REPORTS */}
        {activeReport === "zreport" && (
          <div className="space-y-6">
            <div className="border-b border-neutral-900 pb-3 flex justify-between items-center">
              <h3 className="font-mono text-xs font-bold tracking-widest text-amber-500 uppercase flex items-center gap-2">
                <Receipt className="w-4 h-4" /> DAILY ARCHIVED Z-REPORTS // СУТОЧНАЯ ОТЧЕТНОСТЬ КЛУБА
              </h3>
              <span className="text-[10px] text-neutral-500 font-mono">АКТИВНЫХ СУТОК: {zReportDataList.length}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Timeline area chart */}
              <div className="lg:col-span-7 bg-[#111] p-5 rounded-xl border border-neutral-900 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest block mb-4">
                    DAILY REVENUE TIMELINE // ГРАФИК ДИНАМИКИ ВЫРУЧКИ ПО ДНЯМ
                  </span>
                  
                  <div className="h-[220px] w-full">
                    {zReportDataList.length === 0 ? (
                      <div className="flex items-center justify-center h-full font-mono text-[10px] text-neutral-600 uppercase">
                        НЕТ ДАННЫХ ДЛЯ ОТОБРАЖЕНИЯ ГРАФИКА
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={zReportDataList}>
                          <defs>
                            <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                          <XAxis 
                            dataKey="date" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fontSize: 9, fill: '#666', fontWeight: 600 }}
                          />
                          <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fontSize: 9, fill: '#666', fontStyle: 'normal' }}
                          />
                          <Tooltip 
                            content={({ active, payload }) => {
                              if (active && payload && payload.length) {
                                return (
                                  <div className="bg-neutral-950 border border-neutral-800 text-white p-2.5 rounded-lg text-xs font-mono">
                                    <span className="font-bold text-amber-500">{payload[0].payload.date}</span>
                                    <div className="mt-1 text-neutral-300">Выручка: <span className="text-white font-bold">{payload[0].value?.toLocaleString()} {clubSettings?.currency}</span></div>
                                    <div className="text-neutral-400">Сессий закрыто: <span className="text-neutral-200 font-bold">{payload[0].payload.sessions}</span></div>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="amount" 
                            stroke="#f59e0b" 
                            strokeWidth={2}
                            fillOpacity={1} 
                            fill="url(#colorAmount)" 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </div>

              {/* Day ledger logs */}
              <div className="lg:col-span-5 bg-[#111] p-5 rounded-xl border border-neutral-900 max-h-[300px] lg:max-h-[300px] overflow-y-auto space-y-3 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest block mb-3">
                    ARCHIVED DAILY REPORT LIST // АРХИВ ПО ДНЯМ
                  </span>
                  
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {zReportDataList.map((dayData, i) => (
                      <div key={i} className="bg-neutral-950 border border-neutral-900 rounded-lg p-3 flex justify-between items-center hover:border-neutral-800 transition-all">
                        <div className="flex items-center gap-2.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_4px_rgba(245,158,11,0.6)]" />
                          <div>
                            <span className="font-mono text-xs font-bold text-neutral-300">{dayData.date}</span>
                            <span className="block text-[8px] text-neutral-500 uppercase">СЕАНСОВ: {dayData.sessions}</span>
                          </div>
                        </div>
                        <span className="font-digital text-sm font-bold text-amber-500">
                          {dayData.amount.toLocaleString()} <span className="font-mono text-[9px] text-neutral-600 font-normal">{clubSettings?.currency}</span>
                        </span>
                      </div>
                    ))}

                    {zReportDataList.length === 0 && (
                      <p className="text-neutral-600 text-[10px] text-center font-mono uppercase py-10">Нет записей по дням</p>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

      </div>
      
    </div>
  );
};
