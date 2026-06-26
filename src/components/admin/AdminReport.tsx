import React, { useState, useMemo } from "react";
import { format, isWithinInterval, parseISO, startOfDay, endOfDay } from "date-fns";
import { BarChart3, Receipt, Calendar, DollarSign, ArrowLeft } from "lucide-react";

export const AdminReport = ({ closedSessions, shifts, tables, hostGroups, clubSettings }: { closedSessions: any[], shifts: any[], tables: any[], hostGroups: any[], clubSettings: any }) => {
  const [startDate, setStartDate] = useState(format(startOfDay(new Date()), "yyyy-MM-dd'T'HH:mm"));
  const [endDate, setEndDate] = useState(format(endOfDay(new Date()), "yyyy-MM-dd'T'HH:mm"));
  const [activeReport, setActiveReport] = useState<"overview" | "financial" | "hostusage" | "zreport" | "shiftsreport" | null>(null);
  const [selectedShift, setSelectedShift] = useState<any | null>(null);

  const filteredSessions = useMemo(() => {
    const start = parseISO(startDate);
    const end = parseISO(endDate);
    
    return closedSessions.filter(s => {
      const ts = new Date(s.timestamp || s.startedAt); // Try to get timestamp
      return isWithinInterval(ts, { start, end });
    });
  }, [closedSessions, startDate, endDate]);

  const selectedShiftStats = useMemo(() => {
    if (!selectedShift) return null;
    const start = selectedShift.openedAt.toDate ? selectedShift.openedAt.toDate() : new Date(selectedShift.openedAt);
    const end = selectedShift.closedAt.toDate ? selectedShift.closedAt.toDate() : new Date(selectedShift.closedAt);
    
    const sessions = filteredSessions.filter(s => {
        const ts = new Date(s.timestamp || s.startedAt);
        return ts >= start && ts <= end;
    });

    let gameAmount = 0, gameDuration = 0;
    const barItems: { [key: string]: { quantity: number, total: number, commission: number } } = {};

    sessions.forEach(s => {
        gameAmount += (s.gameAmount || 0);
        gameDuration += (s.duration || 0);
        
        if (s.barItems) {
            s.barItems.forEach((item: any) => {
                if (!barItems[item.name]) barItems[item.name] = { quantity: 0, total: 0, commission: 0 };
                barItems[item.name].quantity += (item.quantity || 0);
                barItems[item.name].total += (item.total || (item.price * item.quantity) || 0);
                barItems[item.name].commission += (item.commission || 0);
            });
        }
    });

    return { gameAmount, gameDuration, barItems };
  }, [selectedShift, filteredSessions]);

  const financialData = useMemo(() => {
    let sessionAmount = 0, sessionCount = 0;
    let packageAmount = 0, packageCount = 0;
    let barAmount = 0, barCount = 0;
    let barCost = 0;

    filteredSessions.forEach(s => {
        if (s.packageId) {
            packageAmount += s.gameAmount || 0;
            packageCount++;
        } else {
            sessionAmount += s.gameAmount || 0;
            sessionCount++;
        }
        
        if (s.barItems && s.barItems.length > 0) {
            barAmount += s.barAmount || 0;
            s.barItems.forEach((item: any) => {
                barCount += (item.quantity || 0);
                // DEBUG: Log the full item to find the cost property
                console.log("DEBUG: Bar item:", item);
                barCost += (item.costPrice || item.cost || 0) * (item.quantity || 0);
            });
        }
    });

    return {
        session: { amount: sessionAmount, count: sessionCount, cost: 0, profit: sessionAmount },
        package: { amount: packageAmount, count: packageCount, cost: 0, profit: packageAmount },
        bar: { amount: barAmount, count: barCount, cost: barCost, profit: barAmount - barCost },
        total: sessionAmount + packageAmount + barAmount,
        totalCost: barCost,
        totalProfit: sessionAmount + packageAmount + (barAmount - barCost),
        totalCount: sessionCount + packageCount + barCount
    };
  }, [filteredSessions]);

  const hostUsageData = useMemo(() => {
    const usage: { [key: string]: { cost: number, duration: number } } = {};
    hostGroups.forEach(g => {
        usage[g.id] = { cost: 0, duration: 0 };
    });
    
    filteredSessions.forEach(s => {
        const table = tables.find(t => t.id === s.tableId);
        const groupId = table?.groupId; 

        if (groupId) {
            if (!usage[groupId]) {
                 usage[groupId] = { cost: 0, duration: 0 };
            }
            usage[groupId].cost += (s.gameAmount || 0);
            usage[groupId].duration += (s.duration || 0);
        }
    });

    return usage;
  }, [filteredSessions, tables, hostGroups]);

  const filteredShifts = useMemo(() => {
      const start = parseISO(startDate);
      const end = parseISO(endDate);
      
      return shifts.filter(s => {
        if (!s.closedAt) return false;
        const ts = s.closedAt.toDate ? s.closedAt.toDate() : new Date(s.closedAt);
        return isWithinInterval(ts, { start, end });
      }).sort((a, b) => {
        const dateA = a.closedAt.toDate ? a.closedAt.toDate() : new Date(a.closedAt);
        const dateB = b.closedAt.toDate ? b.closedAt.toDate() : new Date(b.closedAt);
        return dateB.getTime() - dateA.getTime();
      });
    }, [shifts, startDate, endDate]);

  const zReportData = useMemo(() => {
    const report: { [key: string]: number } = {};
    filteredSessions.forEach(s => {
        const ts = new Date(s.timestamp || s.startedAt);
        const day = format(ts, "dd.MM.yyyy");
        if (!report[day]) report[day] = 0;
        report[day] += (s.gameAmount || 0);
    });
    return report;
  }, [filteredSessions]);

  const reports = [
    { id: "overview", name: "Обзорный отчёт", icon: BarChart3, label: "SYS_OVERVIEW" },
    { id: "financial", name: "Финансовый отчёт", icon: DollarSign, label: "SYS_FINANCE" },
    { id: "hostusage", name: "Отчёт хостов", icon: BarChart3, label: "SYS_HOST_USAGE" },
    { id: "shiftsreport", name: "Отчёт о сменах", icon: Calendar, label: "SYS_SHIFTS" },
    { id: "zreport", name: "Журнал Z отчётов", icon: Receipt, label: "SYS_Z_REPORT" },
  ];

  return (
    <div className="space-y-6 p-6 bg-[#0a0a0a] min-h-screen text-neutral-200">
      <div className="flex items-center justify-between border-b border-neutral-800 pb-4">
        <div>
          <h2 className="text-xl font-mono tracking-widest text-amber-500 uppercase flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#ff3333] animate-pulse drop-shadow-[0_0_6px_rgba(255,51,51,0.8)]" />
            ADMIN REPORT PANEL // ОТЧЕТЫ АДМИНИСТРАТОРА
          </h2>
          <p className="font-mono text-[10px] text-neutral-600 mt-1">SYSTEM CONTROLLER v1.02 // SECURE REGISTRATION</p>
        </div>
        <div className="font-digital text-[#ff3333] drop-shadow-[0_0_6px_rgba(255,51,51,0.5)] bg-black/40 border border-neutral-900 px-3 py-1 rounded text-sm tracking-wider uppercase">
          SECURE
        </div>
      </div>
      
      {!activeReport ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
          {reports.map(report => (
            <button
              key={report.id}
              className="h-36 bg-[#1a1a1a] border border-neutral-800 rounded-xl shadow-device p-5 flex flex-col justify-between items-center text-center cursor-pointer transition-all duration-150 hover:bg-neutral-800/30 text-neutral-200 shadow-[0_4px_0_#000,0_5px_10px_rgba(0,0,0,0.5)] active:translate-y-[2px] active:shadow-[0_2px_0_#000,inset_0_2px_5px_rgba(0,0,0,0.5)] relative overflow-hidden group"
              onClick={() => setActiveReport(report.id as any)}
            >
              {/* Glass Glare */}
              <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/3 to-transparent pointer-events-none transform skew-x-12" />
              
              <div className="flex items-center justify-between w-full font-mono text-[9px] text-neutral-600 tracking-wider">
                <span>{report.label}</span>
                <span className="group-hover:text-amber-500 transition-colors">▶ RUN</span>
              </div>
              
              <div className="my-2 p-2 rounded-full bg-[#0d0d0d] border border-neutral-900 shadow-inner">
                <report.icon className="w-7 h-7 text-amber-500 group-hover:text-[#ff3333] transition-colors duration-300 drop-shadow-[0_0_3px_rgba(245,158,11,0.2)]" />
              </div>
              
              <span className="font-mono text-xs font-bold tracking-wider text-neutral-300 group-hover:text-white transition-colors">
                {report.name}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <button 
              onClick={() => setActiveReport(null)}
              className="font-mono text-xs font-bold uppercase tracking-wider px-4 py-2 bg-[#262626] text-neutral-400 hover:text-neutral-200 rounded-lg border border-neutral-800 shadow-[0_4px_0_#000,0_5px_10px_rgba(0,0,0,0.5)] transition-all active:translate-y-[2px] active:shadow-[0_2px_0_#000,inset_0_2px_5px_rgba(0,0,0,0.5)] flex items-center gap-2"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-amber-500" />
              BACK // НАЗАД
            </button>

            <span className="font-mono text-xs text-neutral-500 tracking-widest uppercase">
              MODULE // {activeReport}
            </span>
          </div>
          
          {/* Datetime selectors frame */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#141414] p-4 rounded-xl border border-neutral-900 shadow-[inset_0_1px_3px_rgba(255,255,255,0.05)]">
            <div className="space-y-1.5">
              <label className="block font-mono text-[10px] tracking-widest text-neutral-500 uppercase">INTERVAL START // С</label>
              <input 
                type="datetime-local" 
                value={startDate} 
                onChange={e => setStartDate(e.target.value)} 
                className="w-full bg-[#0a0a0a] text-amber-500 border border-neutral-800 focus:border-amber-500/50 rounded-lg px-3 py-2 font-mono text-xs outline-none transition-colors" 
              />
            </div>
            <div className="space-y-1.5">
              <label className="block font-mono text-[10px] tracking-widest text-neutral-500 uppercase">INTERVAL END // ПО</label>
              <input 
                type="datetime-local" 
                value={endDate} 
                onChange={e => setEndDate(e.target.value)} 
                className="w-full bg-[#0a0a0a] text-amber-500 border border-neutral-800 focus:border-amber-500/50 rounded-lg px-3 py-2 font-mono text-xs outline-none transition-colors" 
              />
            </div>
          </div>

          {activeReport === "overview" && (
            <div className="bg-[#1a1a1a] rounded-xl border border-neutral-800/80 shadow-device overflow-hidden relative p-6">
              {/* Top glow line */}
              <div className="h-1 bg-gradient-to-r from-amber-500/40 via-amber-500/10 to-transparent absolute top-0 left-0 w-full" />
              {/* Glass Glare */}
              <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/3 to-transparent pointer-events-none transform skew-x-12" />

              <div className="space-y-4">
                <span className="font-mono text-[10px] tracking-widest text-neutral-500 uppercase">TOTAL REVENUE // ОБЩИЙ ДОХОД</span>
                
                <div className="bg-[#0a0a0a] border border-neutral-900 rounded-lg p-6 shadow-[inset_0_2px_8px_rgba(0,0,0,0.9)] flex items-baseline justify-between">
                  <span className="font-mono text-xs text-neutral-500">NET SALES SUMMARY:</span>
                  <div className="font-digital text-4xl font-bold text-[#ff3333] drop-shadow-[0_0_8px_rgba(255,51,51,0.8)]">
                    {financialData.total.toLocaleString(undefined, { minimumFractionDigits: 0 })} <span className="font-mono text-xl text-neutral-500 ml-1">{clubSettings?.currency || ''}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeReport === "financial" && (
            <div className="bg-[#1a1a1a] rounded-xl border border-neutral-800/80 shadow-device overflow-hidden relative">
              {/* Top glow line */}
              <div className="h-1 bg-gradient-to-r from-amber-500/40 via-amber-500/10 to-transparent absolute top-0 left-0 w-full" />
              {/* Glass Glare */}
              <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/3 to-transparent pointer-events-none transform skew-x-12" />

              <div className="p-4 border-b border-neutral-800/60 flex justify-between items-center bg-[#151515]">
                <h3 className="font-mono text-xs tracking-widest text-amber-500 uppercase">
                  FINANCIAL MATRIX // ФИНАНСОВЫЙ ОТЧЁТ
                </h3>
                <span className="font-mono text-[9px] text-neutral-500">SECURE_MONITOR // COMPLETED</span>
              </div>

              <div className="p-6">
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="border-b border-neutral-800 text-neutral-500 text-[10px] tracking-widest uppercase">
                        <th className="pb-3 font-bold">CATEGORY // ТИП</th>
                        <th className="pb-3 font-bold text-center">QTY // КОЛ</th>
                        <th className="pb-3 font-bold text-right font-digital">COST // СЕБЕСТ.</th>
                        <th className="pb-3 font-bold text-right font-digital">PROFIT // ПРИБЫЛЬ</th>
                        <th className="pb-3 font-bold text-right font-digital">TOTAL // СУММА</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/40 text-neutral-300">
                      <tr className="hover:bg-neutral-900/20 transition-colors">
                        <td className="py-3 font-bold text-neutral-200">Session time / Время сессии</td>
                        <td className="py-3 text-center text-neutral-400">{financialData.session.count}</td>
                        <td className="py-3 text-right text-neutral-500 font-digital">{financialData.session.cost.toFixed(0)}</td>
                        <td className="py-3 text-right text-amber-500 font-digital">{financialData.session.profit.toFixed(0)}</td>
                        <td className="py-3 text-right font-bold text-neutral-200 font-digital">{financialData.session.amount.toFixed(0)} <span className="text-[10px] text-neutral-600 font-mono">{clubSettings?.currency}</span></td>
                      </tr>
                      <tr className="hover:bg-neutral-900/20 transition-colors">
                        <td className="py-3 font-bold text-neutral-200">Time packages / Пакеты времени</td>
                        <td className="py-3 text-center text-neutral-400">{financialData.package.count}</td>
                        <td className="py-3 text-right text-neutral-500 font-digital">{financialData.package.cost.toFixed(0)}</td>
                        <td className="py-3 text-right text-amber-500 font-digital">{financialData.package.profit.toFixed(0)}</td>
                        <td className="py-3 text-right font-bold text-neutral-200 font-digital">{financialData.package.amount.toFixed(0)} <span className="text-[10px] text-neutral-600 font-mono">{clubSettings?.currency}</span></td>
                      </tr>
                      <tr className="hover:bg-neutral-900/20 transition-colors">
                        <td className="py-3 font-bold text-neutral-200">Bar Sales / Товары бара</td>
                        <td className="py-3 text-center text-neutral-400">{financialData.bar.count}</td>
                        <td className="py-3 text-right text-neutral-500 font-digital">{financialData.bar.cost.toFixed(0)}</td>
                        <td className="py-3 text-right text-amber-500 font-digital">{financialData.bar.profit.toFixed(0)}</td>
                        <td className="py-3 text-right font-bold text-neutral-200 font-digital">{financialData.bar.amount.toFixed(0)} <span className="text-[10px] text-neutral-600 font-mono">{clubSettings?.currency}</span></td>
                      </tr>
                      {/* Total row with highlight */}
                      <tr className="bg-[#121212] font-bold border-t border-neutral-700">
                        <td className="py-4 font-bold text-amber-500 uppercase">SUMMARY // ИТОГО</td>
                        <td className="py-4 text-center text-neutral-300">{financialData.totalCount}</td>
                        <td className="py-4 text-right text-neutral-500 font-digital">{financialData.totalCost.toFixed(0)}</td>
                        <td className="py-4 text-right text-[#ff3333] drop-shadow-[0_0_4px_rgba(255,51,51,0.5)] font-digital">{financialData.totalProfit.toFixed(0)}</td>
                        <td className="py-4 text-right text-amber-500 font-digital font-bold text-sm">{financialData.total.toFixed(0)} <span className="text-[10px] font-mono">{clubSettings?.currency}</span></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeReport === "hostusage" && (
            <div className="bg-[#1a1a1a] rounded-xl border border-neutral-800/80 shadow-device overflow-hidden relative">
              {/* Top glow line */}
              <div className="h-1 bg-gradient-to-r from-amber-500/40 via-amber-500/10 to-transparent absolute top-0 left-0 w-full" />
              {/* Glass Glare */}
              <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/3 to-transparent pointer-events-none transform skew-x-12" />

              <div className="p-4 border-b border-neutral-800/60 flex justify-between items-center bg-[#151515]">
                <h3 className="font-mono text-xs tracking-widest text-amber-500 uppercase">
                  HOST HARDWARE LOG // ИСПОЛЬЗОВАНИЕ ХОСТОВ
                </h3>
                <span className="font-mono text-[9px] text-neutral-500">DEVICE_ENGINES // OK</span>
              </div>

              <div className="p-6">
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="border-b border-neutral-800 text-neutral-500 text-[10px] tracking-widest uppercase">
                        <th className="pb-3 font-bold">GROUP // ГРУППА</th>
                        <th className="pb-3 font-bold text-right font-digital">VALUATION // СТОИМОСТЬ</th>
                        <th className="pb-3 font-bold text-right font-digital">DURATION // ЧАСЫ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/40 text-neutral-300">
                      {Object.entries(hostUsageData).map(([groupId, data]: [string, { cost: number, duration: number }]) => {
                          const group = hostGroups.find(g => g.id === groupId);
                          if (!group) return null;
                          return (
                              <tr key={groupId} className="hover:bg-neutral-900/20 transition-colors">
                                  <td className="py-3 font-bold text-neutral-200 uppercase">{group.name}</td>
                                  <td className="py-3 text-right font-digital text-amber-500">{data.cost.toFixed(0)} <span className="text-[10px] text-neutral-600 font-mono">{clubSettings?.currency}</span></td>
                                  <td className="py-3 text-right font-digital text-neutral-300">{Math.floor(data.duration / 60)}h {data.duration % 60}m</td>
                              </tr>
                          );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeReport === "shiftsreport" && (
            <div className="grid md:grid-cols-2 gap-6">
              {/* Shifts List */}
              <div className="bg-[#1a1a1a] rounded-xl border border-neutral-800/80 shadow-device overflow-hidden relative">
                {/* Top glow line */}
                <div className="h-1 bg-gradient-to-r from-amber-500/40 via-amber-500/10 to-transparent absolute top-0 left-0 w-full" />
                
                <div className="p-4 border-b border-neutral-800/60 flex justify-between items-center bg-[#151515]">
                  <h3 className="font-mono text-xs tracking-widest text-amber-500 uppercase">
                    SHIFT REGISTER // ЖУРНАЛ СМЕН
                  </h3>
                  <span className="font-mono text-[9px] text-neutral-500">DB_SHIFTS // ONLINE</span>
                </div>

                <div className="p-4 max-h-[500px] overflow-y-auto space-y-3 font-mono">
                  {filteredShifts.map((shift: any) => {
                      const openedAt = shift.openedAt.toDate ? shift.openedAt.toDate() : new Date(shift.openedAt);
                      const closedAt = shift.closedAt.toDate ? shift.closedAt.toDate() : new Date(shift.closedAt);
                      const isSelected = selectedShift?.id === shift.id;
                      return (
                          <div 
                              key={shift.id} 
                              className={`p-4 rounded-xl border cursor-pointer transition-all ${
                                  isSelected 
                                    ? 'bg-[#1e1a14] border-amber-500/60 shadow-[inset_0_1px_3px_rgba(245,158,11,0.1)]' 
                                    : 'bg-[#121212] border-neutral-900 hover:border-neutral-800'
                              }`} 
                              onClick={() => setSelectedShift(shift)}
                          >
                              <div className="flex justify-between items-start mb-2">
                                <span className="text-[10px] text-neutral-500 uppercase tracking-wider">LOG_SHIFT</span>
                                <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-amber-500' : 'bg-neutral-800'}`} />
                              </div>
                              <p className="font-bold text-xs text-neutral-300">
                                {format(openedAt, "dd.MM.yyyy HH:mm")} - {format(closedAt, "dd.MM.yyyy HH:mm")}
                              </p>
                              <p className="text-[10px] text-neutral-500 mt-1">CASHIER: {shift.cashierId}</p>
                              <p className="text-sm font-digital text-[#ff3333] mt-2 drop-shadow-[0_0_4px_rgba(255,51,51,0.4)]">
                                {(shift.totalAmount || 0).toFixed(0)} <span className="font-mono text-[10px] text-neutral-500">{clubSettings?.currency || ''}</span>
                              </p>
                          </div>
                      );
                  })}
                  {filteredShifts.length === 0 && <p className="text-neutral-500 text-xs text-center py-4">Нет данных за этот период.</p>}
                </div>
              </div>

              {/* Selected Shift Details */}
              {selectedShift && selectedShiftStats ? (
                  <div className="bg-[#1a1a1a] rounded-xl border border-neutral-800/80 shadow-device overflow-hidden relative h-fit sticky top-6">
                      {/* Top glow line */}
                      <div className="h-1 bg-gradient-to-r from-amber-500/40 via-amber-500/10 to-transparent absolute top-0 left-0 w-full" />
                      
                      <div className="p-4 border-b border-neutral-800/60 flex justify-between items-center bg-[#151515]">
                        <h3 className="font-mono text-xs tracking-widest text-amber-500 uppercase">
                          SHIFT MATRIX DETAILS // ДЕТАЛИ СМЕНЫ
                        </h3>
                        <span className="font-mono text-[9px] text-neutral-500">SYS_ID: {selectedShift.id?.substring(0, 6)}</span>
                      </div>

                      <div className="p-6 space-y-4 font-mono text-xs">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="bg-[#0a0a0a] border border-neutral-900 rounded p-3 shadow-inner">
                              <span className="block text-[9px] text-neutral-600 uppercase tracking-wider">GAME REVENUE // ИГРЫ</span>
                              <span className="font-digital text-base text-amber-500 font-bold block mt-1">
                                {selectedShiftStats.gameAmount.toFixed(0)} <span className="text-[10px] font-mono text-neutral-600">{clubSettings?.currency}</span>
                              </span>
                            </div>
                            <div className="bg-[#0a0a0a] border border-neutral-900 rounded p-3 shadow-inner">
                              <span className="block text-[9px] text-neutral-600 uppercase tracking-wider">GAME DURATION // ВРЕМЯ</span>
                              <span className="font-digital text-base text-neutral-300 font-bold block mt-1">
                                {Math.floor(selectedShiftStats.gameDuration / 60)}h {selectedShiftStats.gameDuration % 60}m
                              </span>
                            </div>
                          </div>

                          <div className="border-t border-neutral-800/80 pt-4">
                            <span className="block text-[10px] tracking-widest text-neutral-500 uppercase mb-2">BAR LOG // ПРОДАЖИ БАРА</span>
                            
                            <div className="bg-[#0c0c0c] border border-neutral-900 rounded-lg overflow-hidden">
                              <div className="grid grid-cols-4 font-bold text-[9px] text-neutral-500 uppercase tracking-wider bg-[#121212] border-b border-neutral-900 p-2">
                                  <span>ITEM // ТОВАР</span>
                                  <span className="text-center">QTY // КОЛ</span>
                                  <span className="text-right">VAL // СУММА</span>
                                  <span className="text-right">COM // КОМ</span>
                              </div>
                              <div className="divide-y divide-neutral-900/60 p-2 max-h-48 overflow-y-auto">
                                {Object.entries(selectedShiftStats.barItems).map(([name, data]: [string, any]) => (
                                    <div key={name} className="grid grid-cols-4 text-[11px] py-1.5 text-neutral-300">
                                        <span className="truncate pr-1 font-bold">{name}</span>
                                        <span className="text-center text-neutral-500 font-digital">x{data.quantity}</span>
                                        <span className="text-right font-digital text-neutral-400">{data.total.toFixed(0)}</span>
                                        <span className="text-right font-digital text-amber-500/80">{data.commission.toFixed(0)}</span>
                                    </div>
                                ))}
                                {Object.keys(selectedShiftStats.barItems).length === 0 && (
                                  <p className="text-neutral-600 text-[10px] text-center py-4 uppercase">NO BAR SALES // НЕТ ПРОДАЖ</p>
                                )}
                              </div>
                            </div>
                          </div>
                      </div>
                  </div>
              ) : (
                  <div className="flex items-center justify-center py-20 bg-[#121212] rounded-xl border border-neutral-800 border-dashed text-neutral-500 font-mono text-xs uppercase tracking-widest">
                    SELECT A SHIFT TO VIEW LOGS // ВЫБЕРИТЕ СМЕНУ ИЗ ЖУРНАЛА
                  </div>
              )}
            </div>
          )}

          {activeReport === "zreport" && (
            <div className="bg-[#1a1a1a] rounded-xl border border-neutral-800/80 shadow-device overflow-hidden relative">
              {/* Top glow line */}
              <div className="h-1 bg-gradient-to-r from-amber-500/40 via-amber-500/10 to-transparent absolute top-0 left-0 w-full" />
              {/* Glass Glare */}
              <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/3 to-transparent pointer-events-none transform skew-x-12" />

              <div className="p-4 border-b border-neutral-800/60 flex justify-between items-center bg-[#151515]">
                <h3 className="font-mono text-xs tracking-widest text-amber-500 uppercase">
                  Z REPORTS DATABASE // ЖУРНАЛ Z ОТЧЁТОВ
                </h3>
                <span className="font-mono text-[9px] text-neutral-500">REVENUE_BY_DAY // COMPLETED</span>
              </div>

              <div className="p-6 space-y-4 max-h-[600px] overflow-y-auto">
                  {Object.entries(zReportData).map(([day, amount]: [string, number]) => (
                      <div 
                        key={day} 
                        className="bg-[#0a0a0a] border border-neutral-900 rounded-xl p-4 flex justify-between items-center shadow-[inset_0_1px_3px_rgba(0,0,0,0.8)]"
                      >
                          <div className="flex items-center gap-3">
                            <div className="w-1.5 h-1.5 rounded-full bg-[#ff3333] drop-shadow-[0_0_4px_rgba(255,51,51,0.6)]" />
                            <p className="font-mono text-xs font-bold text-neutral-300">{day}</p>
                          </div>
                          <p className="font-digital text-sm font-bold text-[#ff3333] drop-shadow-[0_0_6px_rgba(255,51,51,0.5)] bg-[#121212] px-3 py-1 rounded border border-neutral-900">
                            {amount.toFixed(0)} <span className="font-mono text-[10px] text-neutral-500 ml-1">{clubSettings?.currency || ''}</span>
                          </p>
                      </div>
                  ))}
                  {Object.keys(zReportData).length === 0 && (
                    <div className="text-center py-10">
                      <span className="font-mono text-xs text-neutral-600 uppercase tracking-widest">NO Z_REPORTS GENERATED // НЕТ ЗАПИСЕЙ</span>
                    </div>
                  )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

