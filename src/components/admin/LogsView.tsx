import React, { useState, useMemo } from "react";
import { format, parseISO, isWithinInterval, startOfDay, endOfDay, subDays } from "date-fns";
import { 
  Terminal, 
  Search, 
  Filter, 
  Download, 
  RefreshCw, 
  AlertTriangle, 
  Info, 
  ShieldAlert, 
  User, 
  Clock, 
  Calendar,
  Layers,
  FileSpreadsheet,
  XCircle,
  Eye,
  Coffee,
  CheckCircle2,
  Lock,
  Zap,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  FileText
} from "lucide-react";
import { toast } from "sonner";

interface LogEntry {
  id: string;
  user: string;
  action: string;
  details: string;
  timestamp: string;
}

export const LogsView = ({ 
  logs = [], 
  clubSettings 
}: { 
  logs: LogEntry[];
  clubSettings: any;
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedLevel, setSelectedLevel] = useState<string>("ALL");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  
  // Custom Date Filters
  const [datePreset, setDatePreset] = useState<string>("ALL");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Classify categories based on action string
  const getLogCategoryAndLevel = (action: string, details: string) => {
    const act = action.toUpperCase();
    const det = details.toUpperCase();

    let category = "SYSTEM"; // DEFAULT
    let level = "INFO";      // DEFAULT
    let icon = Terminal;

    // Categories designation
    if (act.includes("TABLE") || act.includes("POSTPAID") || act.includes("PAUSE") || act.includes("PLAY") || act.includes("BILL")) {
      category = "BILLING";
      icon = Clock;
    } else if (act.includes("BAR") || act.includes("ТОВАР") || act.includes("СКЛАД") || act.includes("РЕВИЗИЯ") || det.includes("БАР") || det.includes("ТОВАР")) {
      category = "BAR";
      icon = Coffee;
    } else if (act.includes("SHIFT") || act.includes("СМЕН")) {
      category = "SHIFTS";
      icon = Zap;
    } else if (act.includes("USER") || act.includes("ROLE") || act.includes("LOGIN") || act.includes("АУТЕНТИФИКАЦИЯ") || act.includes("ПАРОЛ")) {
      category = "USERS";
      icon = User;
    } else if (act.includes("TARIFF") || act.includes("ТАРИФ") || act.includes("PACKAGE") || act.includes("ПАКЕТ")) {
      category = "TARIFFS";
      icon = Layers;
    }

    // Levels designation (Danger, Warning, Info)
    if (
      act.includes("DELETE") || 
      act.includes("УДАЛЕНИЕ") || 
      act.includes("STOP") || 
      act.includes("EXPIRED") || 
      act.includes("РАСХОЖДЕНИЕ") || 
      act.includes("FORCE") || 
      det.includes("удал") || 
      det.includes("остановлен")
    ) {
      level = "DANGER";
    } else if (
      act.includes("UPDATE") || 
      act.includes("EDIT") || 
      act.includes("PAUSE") || 
      act.includes("ИЗМЕНЕНИЕ") || 
      act.includes("СБРОС") || 
      det.includes("изменен")
    ) {
      level = "WARNING";
    }

    return { category, level, icon };
  };

  // Human friendly category names
  const categoryNames: { [key: string]: string } = {
    ALL: "Все категории",
    BILLING: "Игровое время",
    BAR: "Продажи и Бар",
    SHIFTS: "Кассовые смены",
    USERS: "Пользователи",
    TARIFFS: "Тарифы и пакеты",
    SYSTEM: "Системные логи"
  };

  // Human friendly level names
  const levelNames: { [key: string]: string } = {
    ALL: "Все уровни",
    INFO: "Инфо (Успешно)",
    WARNING: "Предупреждение",
    DANGER: "Критическое/Удаление"
  };

  // Filter logs logic
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const { category, level } = getLogCategoryAndLevel(log.action, log.details);
      
      // Category filter
      if (selectedCategory !== "ALL" && category !== selectedCategory) return false;

      // Level filter
      if (selectedLevel !== "ALL" && level !== selectedLevel) return false;

      // Search query filter (search in Action, Details, User, ID)
      if (searchQuery.trim() !== "") {
        const query = searchQuery.toLowerCase();
        const inUser = (log.user || "").toLowerCase().includes(query);
        const inAction = (log.action || "").toLowerCase().includes(query);
        const inDetails = (log.details || "").toLowerCase().includes(query);
        const inId = (log.id || "").toLowerCase().includes(query);
        if (!inUser && !inAction && !inDetails && !inId) return false;
      }

      // Date range filters
      try {
        const logDate = new Date(log.timestamp);
        const now = new Date();

        if (datePreset === "TODAY") {
          const start = startOfDay(now);
          const end = endOfDay(now);
          if (!isWithinInterval(logDate, { start, end })) return false;
        } else if (datePreset === "YESTERDAY") {
          const yesterday = subDays(now, 1);
          const start = startOfDay(yesterday);
          const end = endOfDay(yesterday);
          if (!isWithinInterval(logDate, { start, end })) return false;
        } else if (datePreset === "WEEK") {
          const start = startOfDay(subDays(now, 6));
          const end = endOfDay(now);
          if (!isWithinInterval(logDate, { start, end })) return false;
        } else if (datePreset === "CUSTOM" && customStartDate && customEndDate) {
          const start = parseISO(customStartDate);
          const end = parseISO(customEndDate);
          if (!isWithinInterval(logDate, { start, end })) return false;
        }
      } catch (e) {
        console.error("Error parsing log date filters", e);
      }

      return true;
    });
  }, [logs, searchQuery, selectedCategory, selectedLevel, datePreset, customStartDate, customEndDate]);

  // Statistics calculation for filtered set
  const logStats = useMemo(() => {
    let total = filteredLogs.length;
    let dangerCount = 0;
    let warningCount = 0;
    let infoCount = 0;
    
    const userActions: { [key: string]: number } = {};
    const categoryActions: { [key: string]: number } = {};

    filteredLogs.forEach(log => {
      const { category, level } = getLogCategoryAndLevel(log.action, log.details);
      
      // count levels
      if (level === "DANGER") dangerCount++;
      else if (level === "WARNING") warningCount++;
      else infoCount++;

      // count operator actions
      const operator = log.user || "SYSTEM";
      userActions[operator] = (userActions[operator] || 0) + 1;

      // count categories
      categoryActions[category] = (categoryActions[category] || 0) + 1;
    });

    // Find most active user
    let topOperator = "N/A";
    let maxOpCount = 0;
    Object.entries(userActions).forEach(([op, count]) => {
      if (count > maxOpCount) {
        maxOpCount = count;
        topOperator = op;
      }
    });

    // Find most common category
    let topCategory = "N/A";
    let maxCatCount = 0;
    Object.entries(categoryActions).forEach(([cat, count]) => {
      if (count > maxCatCount) {
        maxCatCount = count;
        topCategory = categoryNames[cat] || cat;
      }
    });

    return {
      total,
      dangerCount,
      warningCount,
      infoCount,
      topOperator: topOperator !== "N/A" ? `${topOperator} (${maxOpCount} д.)` : "N/A",
      topCategory: topCategory !== "N/A" ? `${topCategory} (${maxCatCount} д.)` : "N/A"
    };
  }, [filteredLogs]);

  // Handle Export to CSV
  const handleExportCSV = () => {
    if (filteredLogs.length === 0) {
      toast.error("Нет данных для экспорта");
      return;
    }

    const headers = ["ID лога", "Дата и время", "Пользователь", "Категория", "Действие", "Уровень", "Описание деталей"];
    const csvRows = [headers.join(",")];

    filteredLogs.forEach((log) => {
      const { category, level } = getLogCategoryAndLevel(log.action, log.details);
      const row = [
        log.id,
        format(new Date(log.timestamp), "yyyy-MM-dd HH:mm:ss"),
        `"${(log.user || "SYSTEM").replace(/"/g, '""')}"`,
        `"${categoryNames[category] || category}"`,
        `"${log.action}"`,
        level,
        `"${log.details.replace(/"/g, '""')}"`
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = "\uFEFF" + csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `system_audit_logs_${format(new Date(), "yyyy-MM-dd_HH-mm")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Логи успешно экспортированы в CSV файл");
  };

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedCategory("ALL");
    setSelectedLevel("ALL");
    setDatePreset("ALL");
    setCustomStartDate("");
    setCustomEndDate("");
    toast.info("Фильтры очищены");
  };

  return (
    <div className="space-y-6">
      
      {/* Visual Header / Sub-Panel */}
      <div className="bg-[#121212] p-4 rounded-xl border border-neutral-800/80 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h3 className="font-mono text-sm font-bold tracking-widest text-amber-500 uppercase flex items-center gap-2">
            <Terminal className="w-5 h-5 text-amber-500" />
            SYSTEM AUDIT LOGGER UNIT // ЖУРНАЛ СИСТЕМНЫХ ОПЕРАЦИЙ
          </h3>
          <p className="font-mono text-[9px] text-neutral-500 uppercase mt-1">
            Логирование финансовых операций, складского движения, кассовых смен и сеансов администратора в реальном времени.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportCSV}
            className="font-mono text-[10px] font-bold uppercase tracking-wider px-3.5 py-2 bg-emerald-950/40 border border-emerald-900/60 hover:border-emerald-500 hover:text-emerald-400 text-emerald-500 rounded-xl flex items-center gap-1.5 transition-all shadow-[0_2px_10px_rgba(16,185,129,0.1)]"
          >
            <FileSpreadsheet className="w-4 h-4" /> ЭКСПОРТ В EXCEL (CSV)
          </button>
        </div>
      </div>

      {/* Audit Stats Bento */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Actions */}
        <div className="bg-[#141414] p-4 rounded-xl border border-neutral-800 flex flex-col justify-between">
          <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest">TOTAL EVENTS // ВСЕГО СОБЫТИЙ</span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-digital text-3xl font-bold text-neutral-200">
              {logStats.total}
            </span>
            <span className="font-mono text-[9px] text-emerald-500 bg-emerald-950/30 border border-emerald-900/50 px-2 py-0.5 rounded-md">
              ИНФО: {logStats.infoCount}
            </span>
          </div>
        </div>

        {/* Danger and Warnings counts */}
        <div className="bg-[#141414] p-4 rounded-xl border border-neutral-800 flex flex-col justify-between">
          <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest">CRITICAL EVENTS // АНОМАЛИИ</span>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-digital text-3xl font-bold text-red-500 drop-shadow-[0_0_6px_rgba(239,68,68,0.3)]">
              {logStats.dangerCount}
            </span>
            <div className="flex flex-col text-[8px] font-mono text-neutral-400">
              <span className="text-red-500 font-bold">УДАЛЕНИЯ/СТОП: {logStats.dangerCount}</span>
              <span className="text-amber-500 font-bold">ИЗМЕНЕНИЯ: {logStats.warningCount}</span>
            </div>
          </div>
        </div>

        {/* Top Active Operator */}
        <div className="bg-[#141414] p-4 rounded-xl border border-neutral-800 flex flex-col justify-between">
          <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest">ACTIVE OPERATOR // АКТИВНЫЙ ОПЕРАТОР</span>
          <div className="mt-2 flex items-center gap-2">
            <User className="w-4 h-4 text-amber-500" />
            <span className="font-mono text-xs font-bold text-neutral-200 truncate" title={logStats.topOperator}>
              {logStats.topOperator}
            </span>
          </div>
        </div>

        {/* Most Common Sector */}
        <div className="bg-[#141414] p-4 rounded-xl border border-neutral-800 flex flex-col justify-between">
          <span className="font-mono text-[9px] text-neutral-500 uppercase tracking-widest">COMMON VECTOR // ЧАСТЫЙ РАЗДЕЛ</span>
          <div className="mt-2 flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-500" />
            <span className="font-mono text-xs font-bold text-neutral-200 truncate" title={logStats.topCategory}>
              {logStats.topCategory}
            </span>
          </div>
        </div>

      </div>

      {/* Intelligent Search and Filters Module */}
      <div className="bg-[#141414] p-5 rounded-xl border border-neutral-800/80 space-y-4">
        
        {/* Core Search Bar */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-neutral-500" />
            <input
              type="text"
              placeholder="Поиск по деталям, действию, оператору или ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#0a0a0a] text-neutral-200 placeholder-neutral-600 border border-neutral-800 focus:border-amber-500/50 rounded-xl pl-10 pr-4 py-2.5 font-mono text-xs outline-none transition-colors"
            />
          </div>
          
          <div className="flex gap-2">
            {/* Toggle Advanced Filters Button */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`font-mono text-[10px] font-black uppercase tracking-wider px-4 py-2.5 rounded-xl border flex items-center gap-2 transition-all ${
                showFilters || selectedCategory !== "ALL" || selectedLevel !== "ALL" || datePreset !== "ALL"
                  ? "bg-amber-950/20 border-amber-800/60 text-amber-500"
                  : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>ФИЛЬТРЫ</span>
              {(selectedCategory !== "ALL" || selectedLevel !== "ALL" || datePreset !== "ALL") && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              )}
            </button>

            {/* Clear All Filters */}
            {(searchQuery || selectedCategory !== "ALL" || selectedLevel !== "ALL" || datePreset !== "ALL") && (
              <button
                onClick={clearAllFilters}
                className="font-mono text-[10px] font-black uppercase tracking-wider px-3 bg-red-950/40 border border-red-900/60 hover:border-red-500 text-red-500 rounded-xl transition-all"
                title="Сбросить все фильтры"
              >
                <XCircle className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Advanced Filter Options Drawer */}
        {(showFilters || selectedCategory !== "ALL" || selectedLevel !== "ALL" || datePreset !== "ALL") && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-neutral-900 transition-all duration-300">
            
            {/* Category Filter */}
            <div className="space-y-1.5">
              <label className="block font-mono text-[9px] text-neutral-500 uppercase tracking-widest ml-1">CATEGORY // КАТЕГОРИЯ</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full bg-[#0a0a0a] border border-neutral-800 rounded-xl px-3 py-2 text-xs font-mono text-neutral-300 focus:border-amber-500/50 outline-none"
              >
                {Object.entries(categoryNames).map(([key, value]) => (
                  <option key={key} value={key} className="bg-neutral-950 text-neutral-200">
                    {value.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            {/* Level Filter */}
            <div className="space-y-1.5">
              <label className="block font-mono text-[9px] text-neutral-500 uppercase tracking-widest ml-1">LEVEL // ВАЖНОСТЬ</label>
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="w-full bg-[#0a0a0a] border border-neutral-800 rounded-xl px-3 py-2 text-xs font-mono text-neutral-300 focus:border-amber-500/50 outline-none"
              >
                {Object.entries(levelNames).map(([key, value]) => (
                  <option key={key} value={key} className="bg-neutral-950 text-neutral-200">
                    {value.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Preset Filter */}
            <div className="space-y-1.5">
              <label className="block font-mono text-[9px] text-neutral-500 uppercase tracking-widest ml-1">DATE PRESET // ДАТА СОБЫТИЯ</label>
              <select
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value)}
                className="w-full bg-[#0a0a0a] border border-neutral-800 rounded-xl px-3 py-2 text-xs font-mono text-neutral-300 focus:border-amber-500/50 outline-none"
              >
                <option value="ALL">ЗА ВСЁ ВРЕМЯ (ПОСЛЕДНИЕ 50)</option>
                <option value="TODAY">СЕГОДНЯ</option>
                <option value="YESTERDAY">ВЧЕРА</option>
                <option value="WEEK">ПОСЛЕДНИЕ 7 ДНЕЙ</option>
                <option value="CUSTOM">ВЫБРАТЬ ДИАПАЗОН...</option>
              </select>
            </div>

            {/* Custom Range Drawer */}
            {datePreset === "CUSTOM" && (
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <label className="block font-mono text-[9px] text-neutral-500 uppercase tracking-widest ml-1">CUSTOM RANGE // ИНТЕРВАЛ ДАТ</label>
                <div className="flex gap-2 items-center">
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="flex-1 bg-[#0a0a0a] text-neutral-300 border border-neutral-800 rounded-xl p-1.5 text-[10px] font-mono outline-none"
                  />
                  <span className="text-neutral-600 text-xs">—</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="flex-1 bg-[#0a0a0a] text-neutral-300 border border-neutral-800 rounded-xl p-1.5 text-[10px] font-mono outline-none"
                  />
                </div>
              </div>
            )}

          </div>
        )}

      </div>

      {/* Main Logs Ledger */}
      <div className="bg-[#181818] rounded-2xl border border-neutral-800/80 overflow-hidden shadow-[inset_0_1px_3px_rgba(255,255,255,0.03)]">
        
        {filteredLogs.length === 0 ? (
          <div className="py-20 text-center space-y-4">
            <Terminal className="w-12 h-12 text-neutral-700 mx-auto" />
            <div>
              <p className="font-mono text-xs font-bold text-neutral-500 uppercase tracking-widest">
                LOGS ARCHIVE EMPTY // ЛОГИ НЕ НАЙДЕНЫ
              </p>
              <p className="text-[10px] font-mono text-neutral-600 mt-1 max-w-sm mx-auto">
                Попробуйте изменить параметры поиска или фильтрации по категориям, чтобы получить результаты.
              </p>
            </div>
            {(searchQuery || selectedCategory !== "ALL" || selectedLevel !== "ALL" || datePreset !== "ALL") && (
              <button
                onClick={clearAllFilters}
                className="font-mono text-[9px] font-black uppercase tracking-wider px-4 py-2 bg-neutral-900 text-amber-500 border border-neutral-800 rounded-xl hover:bg-neutral-800"
              >
                Сбросить фильтры
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-neutral-900/60 overflow-x-auto">
            
            {/* Table Header Row (Hidden on mobile) */}
            <div className="hidden md:grid grid-cols-12 gap-2 bg-[#121212] px-6 py-3.5 border-b border-neutral-900 text-[10px] font-mono uppercase tracking-widest text-neutral-500 font-bold">
              <div className="col-span-2">ВРЕМЯ / ДАТА</div>
              <div className="col-span-2">ОПЕРАТОР</div>
              <div className="col-span-3">ДЕЙСТВИЕ</div>
              <div className="col-span-4">ДЕТАЛИ СОБЫТИЯ</div>
              <div className="col-span-1 text-right">АНАЛИЗ</div>
            </div>

            {/* Log Rows */}
            {filteredLogs.map((log) => {
              const { category, level, icon: CategoryIcon } = getLogCategoryAndLevel(log.action, log.details);
              const isExpanded = expandedLogId === log.id;

              // Color classes based on levels
              let levelBadgeStyle = "bg-emerald-950/40 border-emerald-900/50 text-emerald-500";
              let rowSideBorder = "border-l-emerald-600";
              if (level === "DANGER") {
                levelBadgeStyle = "bg-red-950/40 border-red-900/60 text-red-500 shadow-[0_0_8px_rgba(239,68,68,0.15)] animate-pulse";
                rowSideBorder = "border-l-red-600";
              } else if (level === "WARNING") {
                levelBadgeStyle = "bg-amber-950/30 border-amber-900/40 text-amber-500";
                rowSideBorder = "border-l-amber-600";
              }

              return (
                <div 
                  key={log.id} 
                  className={`border-l-4 ${rowSideBorder} transition-all duration-150 hover:bg-neutral-900/40 ${
                    isExpanded ? "bg-neutral-900/20" : ""
                  }`}
                >
                  <div 
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 px-6 py-3 items-center text-xs font-mono cursor-pointer"
                  >
                    
                    {/* Timestamp column */}
                    <div className="col-span-2 flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-neutral-500 block md:hidden" />
                      <div>
                        <span className="text-neutral-200 font-bold">{format(new Date(log.timestamp), "HH:mm:ss")}</span>
                        <span className="block text-[9px] text-neutral-500 font-mono mt-0.5">{format(new Date(log.timestamp), "dd.MM.yyyy")}</span>
                      </div>
                    </div>

                    {/* Operator column */}
                    <div className="col-span-2 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-neutral-500" />
                      <span className="font-bold text-neutral-300 truncate" title={log.user || "SYSTEM"}>
                        {log.user || "SYSTEM"}
                      </span>
                    </div>

                    {/* Action badge column */}
                    <div className="col-span-3 flex items-center gap-2">
                      <CategoryIcon className="w-3.5 h-3.5 text-neutral-500 flex-shrink-0" />
                      <span className={`px-2.5 py-1 rounded-md text-[9px] font-bold border truncate max-w-full ${levelBadgeStyle}`} title={log.action}>
                        {log.action}
                      </span>
                    </div>

                    {/* Details teaser column */}
                    <div className="col-span-4 text-neutral-400 font-medium truncate pr-4 text-[11px] md:text-xs">
                      {log.details}
                    </div>

                    {/* Chevron trigger */}
                    <div className="col-span-1 flex justify-end">
                      <button 
                        className="p-1 rounded-md bg-neutral-900 hover:bg-neutral-800 text-neutral-500 hover:text-neutral-300"
                        title={isExpanded ? "Свернуть" : "Развернуть детали"}
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>

                  </div>

                  {/* Expanded detail box */}
                  {isExpanded && (
                    <div className="px-6 py-4 bg-neutral-950/60 border-t border-neutral-900 space-y-4 font-mono text-xs">
                      
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-neutral-900 pb-3">
                        <div className="space-y-1">
                          <span className="block text-[9px] text-neutral-500 uppercase tracking-widest">TRANSACTION ID // ID ЛОГА</span>
                          <span className="text-neutral-400 font-mono text-[10px] select-all bg-neutral-900/80 px-2 py-1 rounded-md border border-neutral-800 inline-block">
                            {log.id}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <span className="block text-[9px] text-neutral-500 uppercase tracking-widest">TIMESTAMP // ДАТА И ВРЕМЯ</span>
                          <span className="text-neutral-300 font-bold bg-neutral-900/80 px-2 py-1 rounded-md border border-neutral-800 inline-block">
                            {format(new Date(log.timestamp), "dd.MM.yyyy, HH:mm:ss.SSS")}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <span className="block text-[9px] text-neutral-500 uppercase tracking-widest">CATEGORY FLOW // КАТЕГОРИЯ СИСТЕМЫ</span>
                          <span className="text-amber-500 font-bold bg-neutral-900/80 px-2 py-1 rounded-md border border-neutral-800 inline-block">
                            {categoryNames[category] || category}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-[9px] text-neutral-500 uppercase tracking-widest">DETAILED STATEMENT // ДЕТАЛЬНОЕ ОПИСАНИЕ СОБЫТИЯ</span>
                        <div className="p-3 bg-[#0c0c0c] border border-neutral-900 rounded-xl leading-relaxed text-neutral-300">
                          {log.details}
                        </div>
                      </div>

                      {/* Debug-style visual layout */}
                      <div className="flex flex-wrap items-center justify-between text-[10px] text-neutral-500 border-t border-neutral-900 pt-3">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                          <span>AUDIT RECORD VERIFIED</span>
                        </div>
                        <span className="font-digital text-[9px] text-neutral-600">JT-BUSINESS_KERNEL_REV_1.1</span>
                      </div>

                    </div>
                  )}

                </div>
              );
            })}

          </div>
        )}

      </div>

    </div>
  );
};
