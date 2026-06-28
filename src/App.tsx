import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Link, 
  useNavigate, 
  useLocation 
} from "react-router-dom";
import { 
  Play, 
  Pause, 
  XCircle, 
  Coffee, 
  Clock, 
  CreditCard, 
  Receipt, 
  Settings, 
  BarChart3, 
  User,
  Plus,
  LogOut,
  ShieldCheck,
  History,
  Download,
  Flame,
  Wallet,
  LayoutGrid,
  ChevronRight,
  Search,
  MoreVertical,
  Trash2,
  Save,
  Percent,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { 
  collection, 
  doc, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit, 
  writeBatch,
  serverTimestamp,
  setDoc
} from "firebase/firestore";
import { useUpdateDoc, useAddDoc, useDeleteDoc } from "./hooks/useFirebaseMutations";
import { db, auth } from "./firebase";
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut 
} from "firebase/auth";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell 
} from "recharts";
import { format, differenceInMinutes, startOfDay, endOfDay, isWithinInterval } from "date-fns";
import { ru } from "date-fns/locale";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { AdminReport } from "./components/admin/AdminReport";
import { BarStockView } from "./components/BarStockView";
import { AnalyticsDashboard } from "./components/admin/AnalyticsDashboard";
import { ShiftControl } from "./components/admin/ShiftControl";
import { ShiftHistoryView } from "./components/admin/ShiftHistoryView";
import { UsersControl } from "./components/admin/UsersControl";
import { BillingControl } from "./components/admin/BillingControl";
import { TablesControl } from "./components/admin/TablesControl";
import { GroupsControl } from "./components/admin/GroupsControl";
import { BarControl } from "./components/admin/BarControl";
import { LogsView } from "./components/admin/LogsView";
import { Shift, shiftService } from "./services/shiftService";
import { useActiveShift } from "./hooks/useShifts";

// --- UI Components ---
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter,
  DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { controlTableRelay } from "./services/extensionHelper";
import { printReceipt } from "./services/printerService";

// --- Types ---
interface TableData {
  id: string;
  number: number;
  groupId: string | null;
  groupName: string | null;
  startTime: string | null;
  pausedAt: string | null;
  totalPausedMs: number;
  tariffId: string | null;
  tariffName: string | null;
  pricePerHour: number | null;
  packageId?: string | null;
  packageName?: string | null;
  packagePrice?: number | null;
  packageDuration?: number | null;
  endTime?: string | null;
  sessionActive?: boolean;
  sessionCreatedAt?: string | null;
  completedPackages?: {
    id: string | null;
    name: string;
    price: number;
    durationMinutes: number;
    completedAt: string;
  }[] | null;
}

interface HostGroup {
  id: string;
  name: string;
  description: string;
}

interface BarItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  costPrice: number;
  trackStock?: boolean;
}

interface Tariff {
  id: string;
  name: string;
  pricePerHour: number;
  startHour: number;
  endHour: number;
  daysOfWeek?: number[];
  groupId?: string | null;
  minPlayTime?: number;
  rounding?: number;
}

interface ClubPackage {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
  groupId: string | null;
}

interface TableConfig {
  ip: string;
  relay: number;
}

interface EquipmentSettings {
  tableConfigs: { [tableNumber: string]: TableConfig };
}

interface ClubSettings {
  currency: string;
  serviceCommission: number;
  packages: ClubPackage[];
  equipmentSettings?: EquipmentSettings;
}

interface LogEntry {
  id: string;
  user: string;
  action: string;
  details: string;
  timestamp: string;
}

interface ClosedSession {
  id: string;
  tableNumber: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  gameAmount: number;
  barAmount: number;
  barItems: { name: string, price: number, quantity: number }[];
  serviceAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentType: 'CASH' | 'CARD';
  user: string;
  timestamp: string;
}

interface Order {
  id: string;
  tableId: string;
  itemId: string;
  name: string;
  price: number;
  quantity: number;
  addedAt: string;
}

// --- Utils ---
const formatDuration = (ms: number) => {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
};

// --- Components ---

const TableCard = ({ 
  table, 
  onClick,
  clubSettings,
  activeOrders
}: { 
  table: TableData; 
  onClick: () => void;
  clubSettings: ClubSettings;
  activeOrders?: Order[];
  key?: React.Key;
}) => {
  const [elapsed, setElapsed] = useState(0);
  const [currentAmount, setCurrentAmount] = useState(0);

  const isOccupied = !!table.sessionActive || !!table.startTime;
  const isBilliardActive = !!table.startTime;
  const isPaused = !!table.pausedAt;

  const tableOrders = activeOrders ? activeOrders.filter((o: any) => o.tableId === table.id) : [];
  const barTotal = tableOrders.reduce((sum: number, o: any) => sum + (o.price * o.quantity), 0);
  const completedPackagesCost = (table.completedPackages || []).reduce((sum: number, p: any) => sum + (p.price || 0), 0);

  useEffect(() => {
    if (!isBilliardActive) {
      setElapsed(0);
      setCurrentAmount(0);
      return;
    }

    const interval = setInterval(() => {
      const now = new Date().getTime();
      const start = new Date(table.startTime!).getTime();
      let totalPaused = table.totalPausedMs || 0;
      
      if (isPaused) {
        const lastPauseDuration = now - new Date(table.pausedAt!).getTime();
        totalPaused += lastPauseDuration;
      }

      const durationMs = Math.max(0, now - start - totalPaused);

      // Remaining/Elapsed time for display
      if (table.packageId && table.endTime) {
        const end = new Date(table.endTime).getTime();
        setElapsed(Math.max(0, end - now));
      } else {
        setElapsed(durationMs);
      }
      
      const durationMinutes = Math.floor(durationMs / 60000);
      const amount = (durationMinutes / 60) * (table.pricePerHour || 0);
      setCurrentAmount(table.packagePrice && table.packagePrice > 0 ? table.packagePrice : amount);
    }, 1000);

    return () => clearInterval(interval);
  }, [table.startTime, table.pausedAt, table.totalPausedMs, table.pricePerHour, isBilliardActive, isPaused, table.packageId, table.endTime, table.packagePrice]);

  return (
    <div 
      className="bg-[#181818] border border-neutral-800 rounded-xl shadow-[0_6px_0_#0a0a0a,0_12px_20px_rgba(0,0,0,0.8)] relative p-5 flex flex-col gap-4 overflow-hidden transition-all duration-150 cursor-pointer active:translate-y-[2px] active:shadow-[0_4px_0_#0a0a0a,0_6px_10px_rgba(0,0,0,0.8)] group"
      onClick={onClick}
    >
      {/* Decorative vertical grill lines on left side of the card */}
      <div className="absolute top-0 left-0 w-1 h-full flex flex-col justify-between py-4 opacity-30">
        <div className="h-4 w-full bg-neutral-600"></div>
        <div className="h-4 w-full bg-neutral-600"></div>
        <div className="h-4 w-full bg-neutral-600"></div>
        <div className="h-4 w-full bg-neutral-600"></div>
      </div>

      <div className="flex justify-between items-start pl-2">
        <div>
          <h3 className="font-mono text-neutral-200 text-lg font-bold tracking-wider uppercase">
            СТОЛ {table.number.toString().padStart(2, '0')}
          </h3>
          <p className="text-[10px] font-mono uppercase text-neutral-500 tracking-wider">
            {table.groupName || 'Без группы'}
          </p>
        </div>

        {/* Tactile LED Indicator */}
        <div className="flex items-center gap-2 bg-[#0c0c0c] border border-neutral-800 rounded-full px-3 py-1">
          <div className="relative flex h-2 w-2">
            {isOccupied && isBilliardActive && !isPaused && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ff3333] opacity-75"></span>
            )}
            {isOccupied && !isBilliardActive && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-500 opacity-75"></span>
            )}
            <span className={cn(
              "relative inline-flex rounded-full h-2 w-2 border border-black/50 transition-all duration-300",
              !isOccupied && "bg-emerald-950 border-emerald-900 shadow-none",
              isOccupied && !isBilliardActive && "bg-cyan-500 shadow-[0_0_8px_#06b6d4]",
              isOccupied && isBilliardActive && !isPaused && "bg-[#ff3333] shadow-[0_0_8px_#ff3333]",
              isOccupied && isBilliardActive && isPaused && "bg-amber-500 shadow-[0_0_8px_#f59e0b]"
            )}></span>
          </div>
          <span className={cn(
            "text-[9px] font-mono tracking-widest uppercase font-bold",
            !isOccupied && "text-neutral-500",
            isOccupied && !isBilliardActive && "text-cyan-500 drop-shadow-[0_0_2px_rgba(6,182,212,0.5)]",
            isOccupied && isBilliardActive && !isPaused && "text-[#ff3333] drop-shadow-[0_0_2px_rgba(255,51,51,0.5)]",
            isOccupied && isBilliardActive && isPaused && "text-amber-500 drop-shadow-[0_0_2px_rgba(245,158,11,0.5)]"
          )}>
            {!isOccupied ? "СВОБОДЕН" : !isBilliardActive ? "ОТКРЫТ" : isPaused ? "ПАУЗА" : "ИГРА"}
          </span>
        </div>
      </div>
      
      {/* LCD Embedded Screen display area */}
      <div className="bg-[#070707] shadow-[inset_0_2px_8px_rgba(0,0,0,0.9)] rounded border border-neutral-900 p-4 flex justify-between items-center relative overflow-hidden mt-auto">
        {/* Glass Glare */}
        <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/5 to-transparent pointer-events-none transform skew-x-12 z-20"></div>
        
        {/* Fine Scanlines */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[size:100%_4px,6px_100%] pointer-events-none opacity-25"></div>
 
        <div className="flex flex-col gap-0.5">
          <span className="text-[8px] font-mono text-neutral-500 tracking-wider uppercase">Игровое время</span>
          <div className={cn(
            "font-digital text-xl tracking-widest font-bold transition-all duration-300",
            !isOccupied && "text-neutral-800",
            isOccupied && !isBilliardActive && "text-cyan-500/90 drop-shadow-[0_0_5px_rgba(6,182,212,0.6)]",
            isOccupied && isBilliardActive && !isPaused && "text-[#ff3333] drop-shadow-[0_0_5px_rgba(255,51,51,0.6)]",
            isOccupied && isBilliardActive && isPaused && "text-amber-500/90"
          )}>
            {!isBilliardActive ? (
              "00:00:00"
            ) : table.packageId ? (
              `-${formatDuration(elapsed)}`
            ) : (
              formatDuration(elapsed)
            )}
          </div>
        </div>
 
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-[8px] font-mono text-neutral-500 tracking-wider uppercase">Сумма ({clubSettings.currency})</span>
          <div className={cn(
            "font-digital text-xl tracking-widest font-bold transition-all duration-300",
            !isOccupied && "text-neutral-800",
            isOccupied && !isBilliardActive && "text-cyan-500/90 drop-shadow-[0_0_5px_rgba(6,182,212,0.6)]",
            isOccupied && isBilliardActive && !isPaused && "text-[#ff3333] drop-shadow-[0_0_5px_rgba(255,51,51,0.6)]",
            isOccupied && isBilliardActive && isPaused && "text-amber-500/90"
          )}>
            {isOccupied ? (currentAmount + completedPackagesCost + barTotal).toFixed(0) : "000"}
          </div>
        </div>
      </div>
 
      {/* Embedded plate with tariff details */}
      <div className="flex justify-between items-center text-[9px] font-mono text-neutral-500 border-t border-neutral-900 pt-2 px-1">
        <span>ТАРИФ: {table.packageName || table.tariffName || "СТАНДАРТ"}</span>
        <span>СТОИМОСТЬ: {table.pricePerHour || "0"} {clubSettings.currency}/час</span>
      </div>
    </div>
  );
};

// --- Views ---

const TablesView = ({ tables, setSelectedTable, setIsControlModalOpen, clubSettings, activeShift, user, closedSessions, activeOrders }: any) => {
  const currentTotal = activeShift && closedSessions ? closedSessions.filter((s: any) => new Date(s.timestamp) >= activeShift.openedAt.toDate()).reduce((sum: number, s: any) => sum + s.totalAmount, 0) : 0;
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center border-b border-neutral-900 pb-4">
        <div>
          <h2 className="text-2xl font-mono font-bold tracking-widest text-neutral-200">ПАНЕЛЬ УПРАВЛЕНИЯ ЗАЛОМ</h2>
          <p className="text-xs font-mono text-neutral-500 tracking-wider">СИСТЕМА БИЛЛИНГА • АКТИВНЫЕ СТОЛЫ</p>
        </div>
        <ShiftControl cashierId={user?.name || 'unknown'} />
      </div>

      {/* Stats Rack-Mount Panel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 bg-[#121212] p-4 rounded-xl border border-neutral-800 shadow-device">
        {/* Stat 1: Free */}
        <div className="bg-[#070707] border border-neutral-900 rounded-lg p-4 relative overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.8)]">
          <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/2 to-transparent pointer-events-none transform skew-x-12 z-20"></div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-neutral-500 mb-1">Свободно</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-digital tracking-widest text-emerald-500 drop-shadow-[0_0_6px_rgba(16,185,129,0.5)]">
              {tables.filter((t: any) => !t.sessionActive && !t.startTime).length}
            </span>
            <span className="text-xs font-mono text-neutral-600">/ {tables.length} столов</span>
          </div>
        </div>

        {/* Stat 2: Playing */}
        <div className="bg-[#070707] border border-neutral-900 rounded-lg p-4 relative overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.8)]">
          <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/2 to-transparent pointer-events-none transform skew-x-12 z-20"></div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-neutral-500 mb-1">В игре</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-digital tracking-widest text-[#ff3333] drop-shadow-[0_0_8px_rgba(255,51,51,0.6)]">
              {tables.filter((t: any) => t.startTime && !t.pausedAt).length}
            </span>
            <span className="text-xs font-mono text-neutral-600">активно</span>
          </div>
        </div>

        {/* Stat 3: Paused */}
        <div className="bg-[#070707] border border-neutral-900 rounded-lg p-4 relative overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.8)]">
          <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/2 to-transparent pointer-events-none transform skew-x-12 z-20"></div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-neutral-500 mb-1">Пауза</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-digital tracking-widest text-amber-500 drop-shadow-[0_0_6px_rgba(245,158,11,0.5)]">
              {tables.filter((t: any) => t.pausedAt).length}
            </span>
            <span className="text-xs font-mono text-neutral-600">приостановлено</span>
          </div>
        </div>

        {/* Stat 4: Shift Cash */}
        <div className="bg-[#070707] border border-neutral-900 rounded-lg p-4 relative overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.8)]">
          <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/2 to-transparent pointer-events-none transform skew-x-12 z-20"></div>
          <p className="text-[10px] font-mono uppercase tracking-widest text-neutral-500 mb-1">Смена / Касса</p>
          <div className="flex flex-col gap-0.5 mt-1">
            <div className={cn(
              "text-lg font-mono font-bold tracking-wider",
              activeShift ? "text-emerald-400" : "text-[#ff3333]"
            )}>
              {activeShift ? "• ОТКРЫТА" : "• ЗАКРЫТА"}
            </div>
            {activeShift && (
              <div className="text-sm font-digital tracking-widest text-blue-400 drop-shadow-[0_0_4px_rgba(96,165,250,0.4)]">
                {currentTotal.toFixed(0)} {clubSettings.currency}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {tables.map((table: any) => (
          <TableCard 
            key={table.id} 
            table={table} 
            activeOrders={activeOrders}
            onClick={() => {
              if (!activeShift) {
                toast.error('Смена закрыта. Откройте смену для использования стола.');
                return;
              }
              setSelectedTable(table);
              setIsControlModalOpen(true);
            }} 
            clubSettings={clubSettings}
          />
        ))}
      </div>
    </div>
  );
};

// --- Views ---

const ReportsView = ({ closedSessions = [], clubSettings, tables = [], activeShift }: any) => {
  const [selectedSession, setSelectedSession] = useState<any>(null);
  
  // Advanced Filter States
  const [selectedPeriod, setSelectedPeriod] = useState<string>("today");
  const [customStartDate, setCustomStartDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  const [customEndDate, setCustomEndDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  const [selectedTableFilter, setSelectedTableFilter] = useState<string>("all");
  const [selectedUserFilter, setSelectedUserFilter] = useState<string>("all");
  const [selectedPaymentTypeFilter, setSelectedPaymentTypeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 10;

  // Reset to page 1 on filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedPeriod, customStartDate, customEndDate, selectedTableFilter, selectedUserFilter, selectedPaymentTypeFilter, searchQuery]);

  // Extract unique filters from closed sessions
  const uniqueUsers = useMemo(() => {
    const usersSet = new Set<string>();
    closedSessions.forEach((s: any) => {
      if (s.user) usersSet.add(s.user);
    });
    return Array.from(usersSet).sort();
  }, [closedSessions]);

  const uniqueTables = useMemo(() => {
    const tablesSet = new Set<number>();
    closedSessions.forEach((s: any) => {
      if (s.tableNumber) tablesSet.add(s.tableNumber);
    });
    return Array.from(tablesSet).sort((a, b) => a - b);
  }, [closedSessions]);

  // Period filtering logic
  const filteredByPeriod = useMemo(() => {
    const now = new Date();
    let start = startOfDay(now);
    let end = endOfDay(now);

    if (selectedPeriod === "today") {
      start = startOfDay(now);
      end = endOfDay(now);
    } else if (selectedPeriod === "yesterday") {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      start = startOfDay(yesterday);
      end = endOfDay(yesterday);
    } else if (selectedPeriod === "3days") {
      const threeDaysAgo = new Date();
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 2);
      start = startOfDay(threeDaysAgo);
      end = endOfDay(now);
    } else if (selectedPeriod === "7days") {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
      start = startOfDay(sevenDaysAgo);
      end = endOfDay(now);
    } else if (selectedPeriod === "currentShift") {
      if (activeShift) {
        start = activeShift.openedAt?.toDate ? activeShift.openedAt.toDate() : new Date(activeShift.openedAt);
        end = now;
      } else {
        start = startOfDay(now);
        end = endOfDay(now);
      }
    } else if (selectedPeriod === "custom") {
      start = customStartDate ? startOfDay(new Date(customStartDate)) : startOfDay(now);
      end = customEndDate ? endOfDay(new Date(customEndDate)) : endOfDay(now);
    } else if (selectedPeriod === "all") {
      return closedSessions;
    }

    return closedSessions.filter((s: any) => {
      const ts = new Date(s.timestamp);
      return ts >= start && ts <= end;
    });
  }, [closedSessions, selectedPeriod, customStartDate, customEndDate, activeShift]);

  // Advanced Filters combination
  const finalFilteredSessions = useMemo(() => {
    return filteredByPeriod.filter((s: any) => {
      // 1. Table filter
      if (selectedTableFilter !== "all" && String(s.tableNumber) !== String(selectedTableFilter)) {
        return false;
      }
      // 2. User / operator filter
      if (selectedUserFilter !== "all" && s.user !== selectedUserFilter) {
        return false;
      }
      // 3. Payment Type filter
      if (selectedPaymentTypeFilter !== "all" && s.paymentType !== selectedPaymentTypeFilter) {
        return false;
      }
      // 4. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTable = `№${s.tableNumber}`.toLowerCase().includes(q) || String(s.tableNumber).includes(q);
        const matchUser = s.user ? s.user.toLowerCase().includes(q) : false;
        const matchAmount = String(s.totalAmount).includes(q);
        if (!matchTable && !matchUser && !matchAmount) {
          return false;
        }
      }
      return true;
    });
  }, [filteredByPeriod, selectedTableFilter, selectedUserFilter, selectedPaymentTypeFilter, searchQuery]);

  // Compute stats based on selected filters
  const stats = useMemo(() => {
    let total = 0;
    let billiard = 0;
    let bar = 0;
    let service = 0;
    let discount = 0;
    let cash = 0;
    let card = 0;

    finalFilteredSessions.forEach((s: any) => {
      total += s.totalAmount || 0;
      billiard += s.gameAmount || 0;
      bar += s.barAmount || 0;
      service += s.serviceAmount || 0;
      discount += s.discountAmount || 0;
      if (s.paymentType === 'CASH') {
        cash += s.totalAmount || 0;
      } else if (s.paymentType === 'CARD') {
        card += s.totalAmount || 0;
      }
    });

    const count = finalFilteredSessions.length;
    const avg = count > 0 ? total / count : 0;

    return { total, billiard, bar, service, discount, cash, card, count, avg };
  }, [finalFilteredSessions]);

  // Load heatmap over hours based on selected filter
  const heatmapData = useMemo(() => {
    const hours: { [key: string]: number } = {};
    for (let i = 0; i < 24; i++) hours[i.toString().padStart(2, '0')] = 0;
    
    finalFilteredSessions.forEach((s: any) => {
      const ts = new Date(s.timestamp || s.endTime || s.startTime);
      const h = ts.getHours().toString().padStart(2, '0');
      hours[h] = (hours[h] || 0) + 1;
    });
    
    return Object.entries(hours).map(([hour, count]) => ({ hour, count }));
  }, [finalFilteredSessions]);

  // Export dynamically filtered data to Excel/CSV with Cyrillic BOM
  const handleExportCSV = () => {
    if (finalFilteredSessions.length === 0) {
      toast.error("Нет данных для экспорта");
      return;
    }

    const headers = ["ID", "Стол", "Дата закрытия", "Начало сеанса", "Конец сеанса", "Длительность (мин)", "Сумма игры", "Сумма бара", "Сервисный сбор", "Скидка", "Итого", "Тип оплаты", "Кассир"];
    const csvRows = [headers.join(",")];

    finalFilteredSessions.forEach((s: any) => {
      const row = [
        s.id || "",
        `Стол №${s.tableNumber}`,
        format(new Date(s.timestamp), "dd.MM.yyyy HH:mm"),
        format(new Date(s.startTime), "HH:mm"),
        format(new Date(s.endTime), "HH:mm"),
        s.durationMinutes || 0,
        s.gameAmount || 0,
        s.barAmount || 0,
        s.serviceAmount || 0,
        s.discountAmount || 0,
        s.totalAmount || 0,
        s.paymentType === 'CARD' ? "Карта" : "Наличные",
        `"${(s.user || "").replace(/"/g, '""')}"`
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = "\uFEFF" + csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `otchet_smena_${format(new Date(), "yyyy-MM-dd_HH-mm")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Отчет экспортирован в CSV");
  };

  // Pagination slice
  const paginatedSessions = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return finalFilteredSessions.slice(startIndex, startIndex + itemsPerPage);
  }, [finalFilteredSessions, currentPage]);

  const totalPages = Math.ceil(finalFilteredSessions.length / itemsPerPage);

  const cardPct = stats.total > 0 ? (stats.card / stats.total) * 100 : 0;
  const cashPct = stats.total > 0 ? (stats.cash / stats.total) * 100 : 0;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Detail Dialog */}
      <Dialog open={!!selectedSession} onOpenChange={() => setSelectedSession(null)}>
        <DialogContent className="sm:max-w-md bg-[#141414] border border-neutral-800 text-neutral-200 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
          <DialogHeader className="border-b border-neutral-900 pb-4">
            <DialogTitle className="text-xl font-mono font-bold tracking-widest text-neutral-100">
              ДЕТАЛИ ЧЕКА №{selectedSession?.tableNumber}
            </DialogTitle>
            <DialogDescription className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
              ПРОСМОТР ЗАКРЫТОЙ СЕССИИ СТОЛА
            </DialogDescription>
          </DialogHeader>
          {selectedSession && (
            <div className="space-y-4 py-4">
              <div className="bg-[#0a0a0a] border border-neutral-900 rounded-lg p-4 shadow-inset-screen relative overflow-hidden font-mono space-y-3">
                <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/2 to-transparent pointer-events-none transform skew-x-12 z-10"></div>
                
                <div className="flex justify-between items-center text-xs">
                  <span className="text-neutral-500 uppercase tracking-wider font-bold">Время игры:</span>
                  <span className="text-neutral-300 font-bold">
                    {format(new Date(selectedSession.startTime), "HH:mm")} - {format(new Date(selectedSession.endTime), "HH:mm")}
                  </span>
                </div>
                
                <div className="flex justify-between items-center text-xs">
                  <span className="text-neutral-500 uppercase tracking-wider font-bold">Игра:</span>
                  <span className="font-digital text-neutral-300 font-bold">
                    {selectedSession.gameAmount} <span className="text-[9px] font-mono text-neutral-500">{clubSettings.currency}</span>
                  </span>
                </div>

                {selectedSession.billiardDetails && selectedSession.billiardDetails.length > 0 && (
                  <div className="border-t border-neutral-900 pt-2">
                    <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block mb-2">Детализация времени:</span>
                    <ul className="space-y-1 pl-1">
                      {selectedSession.billiardDetails.map((detail: any, idx: number) => (
                        <li key={idx} className="flex justify-between text-xs text-neutral-400">
                          <span>* {detail.name} ({detail.durationMinutes} мин)</span>
                          <span className="text-neutral-300 font-digital">{detail.price} {clubSettings.currency}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="border-t border-neutral-900 pt-2">
                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block mb-2">Товары из бара:</span>
                  {selectedSession.barItems && selectedSession.barItems.length > 0 ? (
                    <ul className="space-y-1.5 pl-1">
                      {selectedSession.barItems.map((item: any, idx: number) => (
                        <li key={idx} className="flex justify-between text-xs">
                          <span className="text-neutral-400">{item.name} x {item.quantity}</span>
                          <span className="text-neutral-300 font-digital">{item.price * item.quantity} {clubSettings.currency}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[10px] uppercase text-neutral-600 font-bold tracking-widest pl-1 py-2">Нет товаров</p>
                  )}
                </div>

                <div className="flex justify-between items-center text-xs border-t border-neutral-900 pt-2">
                  <span className="text-neutral-500 uppercase tracking-wider font-bold">Бар (Итого):</span>
                  <span className="font-digital text-neutral-300 font-bold">
                    {selectedSession.barAmount} <span className="text-[9px] font-mono text-neutral-500">{clubSettings.currency}</span>
                  </span>
                </div>

                {selectedSession.serviceAmount > 0 && (
                  <div className="flex justify-between items-center text-xs text-neutral-400">
                    <span className="uppercase tracking-wider font-bold">Комиссия за бар:</span>
                    <span className="font-digital text-neutral-300 font-bold">
                      {selectedSession.serviceAmount} <span className="text-[9px] font-mono text-neutral-500">{clubSettings.currency}</span>
                    </span>
                  </div>
                )}

                {selectedSession.discountAmount > 0 && (
                  <div className="flex justify-between items-center text-xs text-neutral-400">
                    <span className="uppercase tracking-wider font-bold text-rose-500">Скидка:</span>
                    <span className="font-digital text-rose-500 font-bold">
                      -{selectedSession.discountAmount} <span className="text-[9px] font-mono text-rose-500">{clubSettings.currency}</span>
                    </span>
                  </div>
                )}

                <div className="border-t border-neutral-900 pt-3 flex justify-between items-center">
                  <span className="text-xs uppercase tracking-widest text-neutral-400 font-bold">Итого:</span>
                  <span className="text-2xl font-digital font-bold text-emerald-500 drop-shadow-[0_0_6px_rgba(16,185,129,0.4)]">
                    {selectedSession.totalAmount} <span className="text-xs font-mono font-normal uppercase text-neutral-500">{clubSettings.currency}</span>
                  </span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="mt-2">
            <button 
              className="w-full h-12 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#222222] text-amber-500 border border-neutral-700 shadow-[0_3px_0_#050505] hover:bg-[#282828] active:translate-y-[1px] active:shadow-[0_1px_0_#050505] transition-all flex items-center justify-center gap-2 cursor-pointer"
              onClick={() => printReceipt(selectedSession)}
            >
              ПЕЧАТЬ ЧЕКА
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Header with title & Export */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Receipt className="w-6 h-6 text-slate-900" /> ОТЧЕТЫ ПО СМЕНАМ И СЕАНСАМ
          </h2>
          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">
            {selectedPeriod === "today" ? `Сегодня, ${format(new Date(), "d MMMM yyyy", { locale: ru })}` : "Архив и детализация платежей клуба"}
          </p>
        </div>
        <Button 
          variant="outline" 
          onClick={handleExportCSV} 
          className="rounded-xl font-black gap-2 border-2 border-emerald-500/30 hover:bg-emerald-50 hover:text-emerald-700 text-emerald-600 transition-all font-mono text-xs shadow-sm self-stretch sm:self-auto h-11"
        >
          <Download className="w-4 h-4" /> ЭКСПОРТ В CSV
        </Button>
      </div>

      {/* Advanced Filters Card */}
      <Card className="border-2 rounded-2xl overflow-hidden shadow-sm">
        <CardHeader className="bg-slate-50/50 border-b py-3 px-6">
          <CardTitle className="text-xs font-black uppercase text-slate-500 tracking-wider flex items-center gap-2">
            Фильтры и поиск
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {/* Период */}
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Период</Label>
              <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
                <SelectTrigger className="rounded-xl border-2 font-bold bg-slate-50/50 h-9 text-xs">
                  <SelectValue placeholder="Выберите период">
                    {selectedPeriod === "today" && "Сегодня"}
                    {selectedPeriod === "yesterday" && "Вчера"}
                    {selectedPeriod === "3days" && "Последние 3 дня"}
                    {selectedPeriod === "7days" && "Последние 7 дней"}
                    {selectedPeriod === "currentShift" && "Текущая смена"}
                    {selectedPeriod === "all" && "За всё время"}
                    {selectedPeriod === "custom" && "Свой диапазон"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl font-mono text-xs">
                  <SelectItem value="today">Сегодня</SelectItem>
                  <SelectItem value="yesterday">Вчера</SelectItem>
                  <SelectItem value="3days">Последние 3 дня</SelectItem>
                  <SelectItem value="7days">Последние 7 дней</SelectItem>
                  <SelectItem value="currentShift" disabled={!activeShift}>
                    Текущая смена {activeShift ? "(Активна)" : "(Закрыта)"}
                  </SelectItem>
                  <SelectItem value="all">За всё время</SelectItem>
                  <SelectItem value="custom">Свой диапазон...</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Стол */}
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Стол</Label>
              <Select value={selectedTableFilter} onValueChange={setSelectedTableFilter}>
                <SelectTrigger className="rounded-xl border-2 font-bold bg-slate-50/50 h-9 text-xs">
                  <SelectValue placeholder="Все столы">
                    {selectedTableFilter === "all" ? "Все столы" : `Стол №${selectedTableFilter}`}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl font-mono text-xs">
                  <SelectItem value="all">Все столы</SelectItem>
                  {uniqueTables.map(num => (
                    <SelectItem key={num} value={String(num)}>Стол №{num}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Кассир */}
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Кассир</Label>
              <Select value={selectedUserFilter} onValueChange={setSelectedUserFilter}>
                <SelectTrigger className="rounded-xl border-2 font-bold bg-slate-50/50 h-9 text-xs">
                  <SelectValue placeholder="Все кассиры">
                    {selectedUserFilter === "all" ? "Все кассиры" : selectedUserFilter}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl font-mono text-xs">
                  <SelectItem value="all">Все кассиры</SelectItem>
                  {uniqueUsers.map(u => (
                    <SelectItem key={u} value={u}>{u}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Способ оплаты */}
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Тип оплаты</Label>
              <Select value={selectedPaymentTypeFilter} onValueChange={setSelectedPaymentTypeFilter}>
                <SelectTrigger className="rounded-xl border-2 font-bold bg-slate-50/50 h-9 text-xs">
                  <SelectValue placeholder="Все типы">
                    {selectedPaymentTypeFilter === "all" && "Все оплаты"}
                    {selectedPaymentTypeFilter === "CASH" && "Наличные"}
                    {selectedPaymentTypeFilter === "CARD" && "Карта"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl font-mono text-xs">
                  <SelectItem value="all">Все оплаты</SelectItem>
                  <SelectItem value="CASH">Наличные (НАЛ)</SelectItem>
                  <SelectItem value="CARD">Карта (БЕЗНАЛ)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Поиск */}
            <div className="space-y-1.5">
              <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Поиск по сумме/имени</Label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Начните вводить..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 rounded-xl border-2 font-bold bg-slate-50/50 h-9 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Custom Date Picker Inputs */}
          {selectedPeriod === "custom" && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border-2 border-dashed mt-4"
            >
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Дата начала диапазона</Label>
                <Input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="rounded-xl border-2 font-bold bg-white h-9 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Дата окончания диапазона</Label>
                <Input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="rounded-xl border-2 font-bold bg-white h-9 text-xs"
                />
              </div>
            </motion.div>
          )}
        </CardContent>
      </Card>

      {/* Advanced Indicators / Breakdown Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Выручка */}
        <div className="card-minimal p-6 flex flex-col justify-between h-36">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Общая выручка</p>
              <div className="text-3xl font-black text-slate-900 leading-none">
                {stats.total.toLocaleString("ru-RU")} <span className="text-base font-normal text-slate-500">{clubSettings.currency}</span>
              </div>
            </div>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 space-y-1">
            <div className="flex h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="bg-emerald-500" style={{ width: `${cashPct}%` }} title={`Наличные: ${cashPct.toFixed(0)}%`} />
              <div className="bg-blue-500" style={{ width: `${cardPct}%` }} title={`Безналичные: ${cardPct.toFixed(0)}%`} />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400 font-bold">
              <span>НАЛ: {stats.cash.toLocaleString("ru-RU")} ({cashPct.toFixed(0)}%)</span>
              <span>КАРТА: {stats.card.toLocaleString("ru-RU")} ({cardPct.toFixed(0)}%)</span>
            </div>
          </div>
        </div>

        {/* Бильярд (Игры) */}
        <div className="card-minimal p-6 flex flex-col justify-between h-36">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Игры (Столы)</p>
              <div className="text-3xl font-black text-slate-900 leading-none">
                {stats.billiard.toLocaleString("ru-RU")} <span className="text-base font-normal text-slate-500">{clubSettings.currency}</span>
              </div>
            </div>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-[11px] text-slate-400 font-bold mt-auto">
            Всего закрыто <span className="text-slate-900 font-extrabold">{stats.count}</span> игровых сессий
          </p>
        </div>

        {/* Бар и Сервис */}
        <div className="card-minimal p-6 flex flex-col justify-between h-36">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Бар и Сервис</p>
              <div className="text-3xl font-black text-slate-900 leading-none">
                {(stats.bar + stats.service).toLocaleString("ru-RU")} <span className="text-base font-normal text-slate-500">{clubSettings.currency}</span>
              </div>
            </div>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Coffee className="w-5 h-5" />
            </div>
          </div>
          <div className="flex justify-between text-[11px] text-slate-400 font-bold mt-auto border-t pt-2 border-slate-100">
            <span>Бар: {stats.bar.toLocaleString("ru-RU")} {clubSettings.currency}</span>
            <span>Сбор: {stats.service.toLocaleString("ru-RU")} {clubSettings.currency}</span>
          </div>
        </div>

        {/* Скидки & Средний чек */}
        <div className="card-minimal p-6 flex flex-col justify-between h-36">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Скидки & Ср. Чек</p>
              <div className="text-3xl font-black text-slate-900 leading-none">
                {stats.discount.toLocaleString("ru-RU")} <span className="text-base font-normal text-slate-500">{clubSettings.currency}</span>
              </div>
            </div>
            <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
              <Percent className="w-5 h-5" />
            </div>
          </div>
          <p className="text-[11px] text-slate-400 font-bold mt-auto">
            Средний чек: <span className="text-slate-900 font-extrabold">{stats.avg.toFixed(0)} {clubSettings.currency}</span>
          </p>
        </div>
      </div>

      {/* Heatmap & Sessions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Heatmap */}
        <Card className="border-2 overflow-hidden shadow-sm lg:col-span-1 flex flex-col">
          <CardHeader className="bg-slate-50/50 border-b py-4">
            <CardTitle className="text-sm font-black flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-500 animate-pulse" /> ТЕПЛОВАЯ КАРТА НАГРУЗКИ
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 flex-1 flex flex-col justify-center">
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={heatmapData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="hour" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fontWeight: 700, fill: '#94a3b8' }}
                  />
                  <YAxis hide />
                  <Tooltip 
                    cursor={{ fill: '#f8fafc' }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-slate-900 text-white p-2 rounded-lg text-[10px] font-black">
                            {payload[0].value} сессий в {payload[0].payload.hour}:00
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                    {heatmapData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.count > 5 ? '#f43f5e' : entry.count > 2 ? '#f59e0b' : '#3b82f6'} 
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[10px] text-slate-400 font-bold text-center mt-4">
              График распределения игровых сессий по часам в выбранный период
            </p>
          </CardContent>
        </Card>

        {/* Recent Sessions Table */}
        <Card className="border-2 shadow-sm lg:col-span-2">
          <CardHeader className="bg-slate-50/50 border-b flex flex-row items-center justify-between py-4">
            <CardTitle className="text-sm font-black flex items-center gap-2">
              <History className="w-4 h-4 text-slate-700" /> ДЕТАЛЬНЫЙ ЖУРНАЛ СЕАНСОВ
            </CardTitle>
            <Badge variant="secondary" className="font-mono text-[10px] font-black">
              Найдено: {finalFilteredSessions.length}
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            {finalFilteredSessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                <Receipt className="w-12 h-12 text-slate-200 mb-2" />
                <p className="font-bold text-slate-400 text-sm">Сеансы не найдены</p>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  Попробуйте изменить параметры фильтрации или временного периода в блоке выше
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/50">
                      <TableHead className="text-[10px] font-black uppercase tracking-widest pl-6">Стол</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-widest">Время закрытия</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-widest">Длительность</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-widest">Игры + Бар</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-widest">Итого</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-widest">Тип</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-widest pr-6">Кассир</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedSessions.map((s: any) => (
                      <TableRow 
                        key={s.id} 
                        onClick={() => setSelectedSession(s)} 
                        className="cursor-pointer hover:bg-slate-50/80 transition-all border-b"
                      >
                        <TableCell className="font-black pl-6">Стол №{s.tableNumber}</TableCell>
                        <TableCell className="text-xs text-slate-500 font-bold">
                          {format(new Date(s.timestamp), "dd.MM.yyyy HH:mm")}
                        </TableCell>
                        <TableCell className="text-xs font-bold text-slate-700">
                          {s.durationMinutes} мин
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 font-medium">
                          {s.gameAmount} + {s.barAmount}
                        </TableCell>
                        <TableCell className="font-black text-slate-900">
                          {s.totalAmount.toLocaleString("ru-RU")} {clubSettings.currency}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={cn(
                            "text-[10px] font-black px-2 py-0.5 rounded-full",
                            s.paymentType === 'CARD' ? "text-blue-600 bg-blue-50 border-blue-200" : "text-emerald-600 bg-emerald-50 border-emerald-200"
                          )}>
                            {s.paymentType === 'CARD' ? "КАРТА" : "НАЛ"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs font-semibold text-slate-500 pr-6">
                          {s.user || "Система"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row justify-between items-center p-4 border-t gap-4">
                <p className="text-xs text-slate-400 font-bold">
                  Показано с {((currentPage - 1) * itemsPerPage) + 1} по {Math.min(currentPage * itemsPerPage, finalFilteredSessions.length)} из {finalFilteredSessions.length} сессий
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl font-bold h-9"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  >
                    Предыдущая
                  </Button>
                  <span className="text-xs font-mono font-black text-slate-600 px-2">
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl font-bold h-9"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  >
                    Следующая
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};



const AdminView = ({ 
  tables, 
  hostGroups, 
  barItems, 
  tariffs, 
  logs, 
  shifts,
  closedSessions,
  clubSettings, 
  setClubSettings,
  handleAddTable,
  handleDeleteTable,
  handleAddGroup,
  handleDeleteGroup,
  handleAddTariff,
  handleDeleteTariff,
  user,
  loginUsername,
  setLoginUsername,
  loginPassword,
  setLoginPassword,
  handleAddUser,
  users,
  executeRelayCommand,
  activeShift
}: any) => {
  const [activeTab, setActiveTab] = useState("billing");
  
  // Table Management State
  const [newTableNumber, setNewTableNumber] = useState<number>(tables.length + 1);
  const [newTableGroup, setNewTableGroup] = useState<string>("");

  // Group Management State
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");
  const [isAddBarItemModalOpen, setIsAddBarItemModalOpen] = useState(false);
  const [newBarItem, setNewBarItem] = useState<Partial<BarItem>>({
    name: "",
    price: 0,
    costPrice: 0,
    quantity: 0,
    trackStock: true
  });
  const addBarItem = useAddDoc("barItems");
  
  // User Management State
  const [newTariff, setNewTariff] = useState<Partial<Tariff>>({
    name: "",
    pricePerHour: 0,
    startHour: 0,
    endHour: 24,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    groupId: "",
    minPlayTime: 0,
    rounding: 1
  });

  const [newPackage, setNewPackage] = useState<Partial<ClubPackage>>({
    name: "",
    price: 0,
    durationMinutes: 60,
    groupId: null
  });

  const [editingTariff, setEditingTariff] = useState<Tariff | null>(null);
  const [editingPackage, setEditingPackage] = useState<ClubPackage | null>(null);
  const [editingTable, setEditingTable] = useState<TableData | null>(null);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black tracking-tight">НАСТРОЙКИ СИСТЕМЫ</h2>
          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">Конфигурация биллинга и оборудования</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-white border-2 p-1 h-14 rounded-2xl w-full justify-start overflow-x-auto custom-scrollbar">
          <TabsTrigger value="billing" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">БИЛЛИНГ</TabsTrigger>
          <TabsTrigger value="users" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">ПОЛЬЗОВАТЕЛИ</TabsTrigger>
          <TabsTrigger value="tables" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">СТОЛЫ</TabsTrigger>
          <TabsTrigger value="groups" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">ГРУППЫ</TabsTrigger>
          <TabsTrigger value="bar" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">БАР</TabsTrigger>
          <TabsTrigger value="reports" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">ОТЧЕТЫ</TabsTrigger>
          <TabsTrigger value="admin-report" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">АДМИН ОТЧЕТ</TabsTrigger>
          {/* <TabsTrigger value="shifts" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">СМЕНЫ</TabsTrigger> */}
          <TabsTrigger value="analytics" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">АНАЛИТИКА</TabsTrigger>
          <TabsTrigger value="logs" className="rounded-xl font-black data-[state=active]:bg-slate-900 data-[state=active]:text-white h-full px-6">ЛОГИ</TabsTrigger>
        </TabsList>

        <TabsContent value="reports" className="mt-6">
          <ReportsView closedSessions={closedSessions} clubSettings={clubSettings} tables={tables} activeShift={activeShift} />
        </TabsContent>

        <TabsContent value="admin-report" className="mt-6">
          <AdminReport closedSessions={closedSessions} shifts={shifts} tables={tables} hostGroups={hostGroups} clubSettings={clubSettings} />
        </TabsContent>

        <TabsContent value="users" className="mt-6">
          <UsersControl users={users} />
        </TabsContent>

        <TabsContent value="shifts" className="mt-6 space-y-6">
          <Card className="border-2">
            <CardHeader>
              <CardTitle className="font-black">УПРАВЛЕНИЕ СМЕНАМИ</CardTitle>
            </CardHeader>
            <CardContent>
              {shifts.some(s => s.status === 'open') ? (
                  shifts.filter(s => s.status === 'open').map(shift => (
                     <div key={shift.id} className="flex justify-between items-center p-4 bg-slate-50 rounded-xl">
                        <span>Смена открыта: {format(shift.openedAt.toDate(), 'dd.MM.yyyy HH:mm')}</span>
                        <Button onClick={async () => {
                            const q = query(
                              collection(db, 'closedSessions'),
                              where('timestamp', '>=', shift.openedAt.toDate().toISOString())
                            );
                            const snapshot = await getDocs(q);
                            let totalAmount = 0;
                            snapshot.forEach(doc => {
                              totalAmount += doc.data().totalAmount || 0;
                            });
                            await shiftService.closeShift(shift.id!, totalAmount);
                            toast.success("Смена закрыта");
                        }}>ЗАКРЫТЬ</Button>
                     </div>
                  ))
              ) : (
                  <Button className="w-full" onClick={async () => {
                      await shiftService.openShift(user?.name || 'admin');
                      toast.success("Смена открыта");
                  }}>ОТКРЫТЬ СМЕНУ</Button>
              )}
            </CardContent>
          </Card>

          <Card className="border-2">
            <CardHeader>
              <CardTitle className="font-black">ИСТОРИЯ СМЕН</CardTitle>
            </CardHeader>
            <CardContent>
               <ShiftHistoryView shifts={shifts.filter(s => s.status === 'closed')} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="mt-6">
          <AnalyticsDashboard clubSettings={clubSettings} />
        </TabsContent>

        <TabsContent value="billing" className="mt-6 space-y-6">
          <BillingControl tariffs={tariffs} clubSettings={clubSettings} hostGroups={hostGroups} />
        </TabsContent>

        <TabsContent value="tables" className="mt-6">
          <TablesControl 
            tables={tables} 
            hostGroups={hostGroups} 
            clubSettings={clubSettings} 
            onTestRelay={(tableNumber, action) => {
              executeRelayCommand(tableNumber, action);
            }} 
          />
        </TabsContent>

        <TabsContent value="groups" className="mt-6">
          <GroupsControl hostGroups={hostGroups} tables={tables} />
        </TabsContent>

        <TabsContent value="bar" className="mt-6">
          <BarControl barItems={barItems} clubSettings={clubSettings} user={user} />
        </TabsContent>

        <TabsContent value="logs" className="mt-6">
          <LogsView logs={logs} clubSettings={clubSettings} />
        </TabsContent>
      </Tabs>

      {/* Edit Dialogs */}
      <Dialog open={!!editingTable} onOpenChange={(open) => !open && setEditingTable(null)}>
        <DialogContent className="sm:max-w-md bg-[#141414] border border-neutral-800 text-neutral-200 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
          <DialogHeader className="border-b border-neutral-900 pb-4">
            <DialogTitle className="text-xl font-mono font-bold tracking-widest text-neutral-100">РЕДАКТИРОВАТЬ СТОЛ</DialogTitle>
            <DialogDescription className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
              ИЗМЕНЕНИЕ ИДЕНТИФИКАТОРОВ И СВЯЗИ С ГРУППОЙ
            </DialogDescription>
          </DialogHeader>
          {editingTable && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest ml-1">Номер стола</Label>
                <Input 
                  type="number"
                  value={editingTable.number}
                  onChange={e => setEditingTable({...editingTable, number: Number(e.target.value)})}
                  className="bg-[#0a0a0a] border-neutral-800 text-neutral-200 focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 rounded-lg font-mono text-xs"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest ml-1">Группа</Label>
                <Select value={editingTable.groupId || "none"} onValueChange={v => {
                  const newGroupId = v === "none" ? null : v;
                  if (editingTable.groupId && newGroupId && editingTable.groupId !== newGroupId) {
                    toast.error("Перемещение стола между группами запрещено");
                    return;
                  }
                  setEditingTable({...editingTable, groupId: newGroupId});
                }}>
                  <SelectTrigger className="bg-[#0a0a0a] border-neutral-800 text-neutral-200 rounded-lg font-mono text-xs h-9">
                    <SelectValue placeholder="Без группы">
                      {(!editingTable.groupId || editingTable.groupId === "none") ? "Без группы" : (hostGroups.find(g => g.id === editingTable.groupId)?.name || "Без группы")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="bg-[#141414] border-neutral-800 text-neutral-200 rounded-lg font-mono text-xs">
                    <SelectItem value="none">Без группы</SelectItem>
                    {hostGroups.map(g => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <button className="w-full h-11 mt-2 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#222222] text-amber-500 border border-neutral-700 shadow-[0_3px_0_#050505] hover:bg-[#282828] active:translate-y-[1px] active:shadow-[0_1px_0_#050505] transition-all flex items-center justify-center cursor-pointer" onClick={async () => {
                if (!editingTable) return;
                try {
                  const { id, ...data } = editingTable;
                  await updateDoc(doc(db, "tables", id), data);
                  toast.success("Стол обновлен");
                  setEditingTable(null);
                } catch (e) {
                  toast.error("Ошибка при обновлении");
                }
              }}>СОХРАНИТЬ</button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<{ role: 'admin' | 'cashier', name: string } | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const activeShift = useActiveShift();
  
  // Data State
  const [tables, setTables] = useState<TableData[]>([]);
  const tablesRef = useRef(tables);

  useEffect(() => {
    tablesRef.current = tables;
  }, [tables]);

  const [hostGroups, setHostGroups] = useState<HostGroup[]>([]);
  const [barItems, setBarItems] = useState<BarItem[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [closedSessions, setClosedSessions] = useState<ClosedSession[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [clubSettings, setClubSettings] = useState<ClubSettings>({ 
    currency: "₽", 
    serviceCommission: 0,
    packages: [],
    equipmentSettings: {
      tableConfigs: {}
    }
  });

  // UI State
  const [selectedTable, setSelectedTable] = useState<TableData | null>(null);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [isControlModalOpen, setIsControlModalOpen] = useState(false);
  const [isBarModalOpen, setIsBarModalOpen] = useState(false);
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [receiptData, setReceiptData] = useState<any>(null);
  
  const closeTable = useCallback(async (table: any, paymentType: 'CASH' | 'CARD') => {
    const now = new Date();
    
    const completedPackagesCost = (table.completedPackages || []).reduce((sum: number, p: any) => sum + (p.price || 0), 0);
    
    const billiardDetails: any[] = [];
    if (table.completedPackages && table.completedPackages.length > 0) {
      table.completedPackages.forEach((pkg: any) => {
        billiardDetails.push({
          name: pkg.name,
          price: Number(pkg.price) || 0,
          durationMinutes: Number(pkg.durationMinutes) || 0,
          completedAt: pkg.completedAt || now.toISOString()
        });
      });
    }

    let durationMinutes = 0;
    let gameAmount = completedPackagesCost;
    if (table.startTime) {
      let totalPaused = table.totalPausedMs || 0;
      if (table.pausedAt) {
        totalPaused += now.getTime() - new Date(table.pausedAt).getTime();
      }
      const durationMs = Math.max(0, now.getTime() - new Date(table.startTime).getTime() - totalPaused);
      durationMinutes = Math.floor(durationMs / 60000);
      
      let currentSessionPrice = 0;
      let currentSessionName = "";
      if (table.packagePrice) {
        currentSessionPrice = table.packagePrice;
        currentSessionName = `Пакет: ${table.packageName || 'Пакет'}`;
      } else {
        currentSessionPrice = Math.round((durationMinutes / 60) * (table.pricePerHour || 0));
        currentSessionName = "Постоплата (время)";
      }
      gameAmount += currentSessionPrice;
      
      billiardDetails.push({
        name: currentSessionName,
        price: currentSessionPrice,
        durationMinutes: durationMinutes,
        completedAt: now.toISOString()
      });
    }

    const tableOrders = activeOrders.filter(o => o.tableId === table.id);
    const barTotal = tableOrders.reduce((sum, o) => sum + (o.price * o.quantity), 0);
    
    const serviceAmount = (barTotal * (clubSettings.serviceCommission || 0)) / 100;
    const total = gameAmount + barTotal + serviceAmount;

    try {
      const sanitizedBarItems = tableOrders.map(o => {
        const barItem = barItems.find(b => b.id === o.itemId);
        return {
          name: o.name || 'Без названия',
          price: Number(o.price) || 0,
          quantity: Number(o.quantity) || 0,
          cost: barItem?.costPrice || 0
        };
      });

      await addDoc(collection(db, "closedSessions"), {
        tableNumber: table.number,
        startTime: table.startTime || null,
        endTime: now.toISOString(),
        durationMinutes,
        gameAmount,
        barAmount: barTotal,
        barItems: sanitizedBarItems,
        serviceAmount,
        totalAmount: total,
        paymentType,
        user: user?.name,
        timestamp: now.toISOString(),
        completedPackages: table.completedPackages || [],
        billiardDetails: billiardDetails
      });

      await addDoc(collection(db, "logs"), {
        user: user?.name,
        action: "CLOSE_TABLE",
        details: `Стол №${table.number} закрыт (${paymentType}). Итого: ${total.toFixed(2)} ${clubSettings.currency}. Обслуживание: ${serviceAmount.toFixed(2)}`,
        timestamp: now.toISOString()
      });

      await updateDoc(doc(db, "tables", table.id), {
        sessionActive: false,
        sessionCreatedAt: null,
        startTime: null,
        pausedAt: null,
        totalPausedMs: 0,
        tariffId: null,
        tariffName: null,
        pricePerHour: null,
        packageId: null,
        packageName: null,
        packagePrice: null,
        packageDuration: null,
        endTime: null,
        completedPackages: null
      });

      // Turn relay OFF on close
      await executeRelayCommand(table.number, 'off');

      const batch = writeBatch(db);
      const ordersSnap = await getDocs(query(collection(db, "orders"), where("tableId", "==", table.id)));
      ordersSnap.docs.forEach(doc => batch.delete(doc.ref));
      await batch.commit();

      setReceiptData({
        tableNumber: table.number,
        durationMinutes,
        gameAmount,
        barItems: tableOrders,
        barTotal,
        serviceAmount,
        total,
        paymentType,
        billiardDetails,
        completedPackages: table.completedPackages || []
      });
      setIsReceiptModalOpen(true);
      toast.success(`Стол №${table.number} закрыт`);
    } catch (e) {
      console.error("Error closing table:", e);
      toast.error("Ошибка при закрытии стола. Проверьте консоль.");
    }
  }, [activeOrders, clubSettings, user, setReceiptData, setIsReceiptModalOpen]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      tablesRef.current.forEach(async (table: any) => {
        if (table.endTime && new Date(table.endTime) <= now) {
          try {
            const completedPkg = {
              id: table.packageId || null,
              name: table.packageName || 'Пакет',
              price: Number(table.packagePrice) || 0,
              durationMinutes: Number(table.packageDuration) || 0,
              completedAt: now.toISOString()
            };
            const updatedCompleted = [...(table.completedPackages || []), completedPkg];
            
            await updateDoc(doc(db, "tables", table.id), {
              completedPackages: updatedCompleted,
              startTime: null,
              endTime: null,
              pausedAt: null,
              totalPausedMs: 0,
              packageId: null,
              packageName: null,
              packagePrice: null,
              packageDuration: null
            });

            await executeRelayCommand(table.number, 'off');

            await addDoc(collection(db, "logs"), {
              user: "SYSTEM",
              action: "PACKAGE_EXPIRED",
              details: `Пакет "${table.packageName}" на столе №${table.number} завершен и добавлен в накопительный счет`,
              timestamp: now.toISOString()
            });

            toast.info(`Пакет на столе №${table.number} завершен и добавлен в счет. Свет выключен.`);
          } catch (err) {
            console.error("Error processing package expiration:", err);
          }
        }
      });
    }, 5000);
    return () => clearInterval(interval);
  }, []);
  
  const [discountPercent, setDiscountPercent] = useState(0);
  const [discountComment, setDiscountComment] = useState("");
  const [isAddBarItemModalOpen, setIsAddBarItemModalOpen] = useState(false);
  const [newBarItem, setNewBarItem] = useState<Partial<BarItem>>({
    name: "",
    price: 0,
    costPrice: 0,
    quantity: 0,
    trackStock: true
  });

  // --- Auth & Data Listeners ---
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      console.log("Auth state changed, user:", firebaseUser?.email);
      if (firebaseUser) {
        const role = firebaseUser.email === 'jasik9595@gmail.com' ? 'admin' : 'cashier';
        console.log("Setting user role:", role);
        setUser({ role, name: firebaseUser.displayName || 'Пользователь' });
      } else {
        console.log("User logged out");
        setUser(null);
        localStorage.removeItem('billiard_user');
      }
      setIsAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    console.log("Effect running, user:", user, "isAuthReady:", isAuthReady);
    if (!isAuthReady || !user) return;
    console.log("Attaching listeners for user:", user.role);

    const unsubTables = user.role ? onSnapshot(collection(db, "tables"), (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as TableData));
      setTables(data.sort((a, b) => a.number - b.number));
    }, (err) => console.error("Error in tables listener:", err.code, err.message)) : () => {};

    const unsubGroups = user.role ? onSnapshot(collection(db, "hostGroups"), (snap) => {
      setHostGroups(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as HostGroup)));
    }, (err) => console.error("Error in hostGroups listener:", err.code, err.message)) : () => {};

    const unsubBar = user.role ? onSnapshot(collection(db, "barItems"), (snap) => {
      setBarItems(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as BarItem)));
    }, (err) => console.error("Error in barItems listener:", err.code, err.message)) : () => {};

    const unsubTariffs = user.role ? onSnapshot(collection(db, "tariffs"), (snap) => {
      setTariffs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tariff)));
    }, (err) => console.error("Error in tariffs listener:", err.code, err.message)) : () => {};

    const unsubLogs = user.role === 'admin' ? onSnapshot(query(collection(db, "logs"), orderBy("timestamp", "desc"), limit(50)), (snap) => {
      setLogs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as LogEntry)));
    }, (err) => console.error("Error in logs listener:", err.code, err.message)) : () => {};

    const unsubSessions = user.role === 'admin' ? onSnapshot(collection(db, "closedSessions"), (snap) => {
      setClosedSessions(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClosedSession)));
    }, (err) => console.error("Error in closedSessions listener:", err.code, err.message)) : () => {};

    const unsubOrders = user.role ? onSnapshot(collection(db, "orders"), (snap) => {
      setActiveOrders(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order)));
    }, (err) => console.error("Error in orders listener:", err.code, err.message)) : () => {};

    const unsubSettings = user.role ? onSnapshot(doc(db, "settings", "club"), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setClubSettings({
          currency: data.currency || "₽",
          serviceCommission: data.serviceCommission || 0,
          packages: data.packages || []
        });
      }
    }, (err) => console.error("Error in settings listener:", err.code, err.message)) : () => {};

    const unsubShifts = user.role === 'admin' ? onSnapshot(collection(db, "shifts"), (snap) => {
      setShifts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Shift)));
    }, (err) => console.error("Error in shifts listener:", err.code, err.message)) : () => {};

    const unsubUsers = user.role === 'admin' ? onSnapshot(collection(db, "users"), (snap) => {
      setUsers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => console.error("Error in users listener:", err.code, err.message)) : () => {};

    return () => {
      unsubTables();
      unsubGroups();
      unsubBar();
      unsubTariffs();
      unsubLogs();
      unsubSessions();
      unsubOrders();
      unsubSettings();
      unsubShifts();
      unsubUsers();
    };
  }, [user, isAuthReady]);

  // --- Actions ---

  const handleLogin = async () => {
    // Check in Firestore users collection
    const q = query(collection(db, "users"), where("username", "==", loginUsername), where("password", "==", loginPassword));
    const querySnapshot = await getDocs(q);
    
    if (!querySnapshot.empty) {
      const userData = querySnapshot.docs[0].data();
      const newUser = { role: userData.role as 'admin' | 'cashier', name: userData.name };
      setUser(newUser);
      localStorage.setItem('billiard_user', JSON.stringify(newUser));
      toast.success(`Добро пожаловать, ${newUser.name}!`);
    } else if (loginUsername === 'admin' && loginPassword === 'admin') {
      const newUser = { role: 'admin' as const, name: 'Администратор' };
      setUser(newUser);
      localStorage.setItem('billiard_user', JSON.stringify(newUser));
      toast.success("Добро пожаловать, Администратор!");
    } else {
      toast.error("Неверные логин или пароль");
    }
  };

  const handleAddUser = async () => {
    if (!loginUsername || !loginPassword) {
      toast.error("Заполните логин и пароль");
      return;
    }
    try {
      await addDoc(collection(db, "users"), {
        username: loginUsername,
        password: loginPassword,
        role: 'cashier',
        name: loginUsername
      });
      toast.success("Пользователь добавлен");
      setLoginUsername("");
      setLoginPassword("");
    } catch (e) {
      toast.error("Ошибка при добавлении пользователя");
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      localStorage.removeItem('billiard_user');
      toast.info("Вы вышли из системы");
    } catch (e) {
      toast.error("Ошибка при выходе");
    }
  };

  const executeRelayCommand = async (tableNumber: number, action: 'on' | 'off') => {
    console.log(`Sending command to extension for table #${tableNumber}: ${action}`);
    controlTableRelay(tableNumber, action);
  };

  const handleOpenTableAccount = async (id: string) => {
    const table = tables.find(t => t.id === id);
    if (!table) return;

    const now = new Date();
    const updateData = {
      sessionActive: true,
      sessionCreatedAt: now.toISOString(),
      startTime: null,
      pausedAt: null,
      totalPausedMs: 0,
      tariffId: null,
      tariffName: null,
      pricePerHour: null,
      packageId: null,
      packageName: null,
      packagePrice: null,
      packageDuration: null,
      endTime: null
    };

    try {
      await updateDoc(doc(db, "tables", id), updateData);
      
      await addDoc(collection(db, "logs"), {
        user: user?.name,
        action: "OPEN_TABLE_ACCOUNT",
        details: `Счет стола №${table.number} открыт`,
        timestamp: now.toISOString()
      });

      toast.success(`Счет стола №${table.number} открыт`);
    } catch (e) {
      toast.error("Ошибка при открытии счета стола");
    }
  };

  const handleOpenTable = async (id: string, packageId?: string) => {
    const table = tables.find(t => t.id === id);
    if (!table) return;

    const now = new Date();
    const hour = now.getHours();
    const day = now.getDay();

    let updateData: any = {
      sessionActive: true,
      startTime: now.toISOString(),
      totalPausedMs: 0,
      pausedAt: null
    };

    if (packageId) {
      const pkg = clubSettings.packages.find(p => p.id === packageId);
      if (pkg) {
        const endTime = new Date(now.getTime() + pkg.durationMinutes * 60000);
        updateData = {
          ...updateData,
          packageId: pkg.id,
          packageName: pkg.name,
          packagePrice: pkg.price,
          packageDuration: pkg.durationMinutes,
          endTime: endTime.toISOString(),
          tariffId: null,
          tariffName: "Пакет: " + pkg.name,
          pricePerHour: 0
        };
      }
    } else {
      // Flexible Tariff Selection
      const applicableTariffs = tariffs.filter(t => {
        const groupMatch = !t.groupId || t.groupId === table.groupId;
        const dayMatch = !t.daysOfWeek || t.daysOfWeek.length === 0 || t.daysOfWeek.includes(day);
        
        let timeMatch = false;
        if (t.startHour < t.endHour) {
          timeMatch = hour >= t.startHour && hour < t.endHour;
        } else {
          timeMatch = hour >= t.startHour || hour < t.endHour;
        }
        
        return groupMatch && dayMatch && timeMatch;
      });

      const tariff = applicableTariffs[0] || tariffs[0];
      updateData = {
        ...updateData,
        tariffId: tariff.id,
        tariffName: tariff.name,
        pricePerHour: tariff.pricePerHour,
        packageId: null,
        packageName: null,
        packagePrice: null,
        packageDuration: null
      };
    }

    try {
      await updateDoc(doc(db, "tables", id), updateData);
      
      // Turn relay ON
      await executeRelayCommand(table.number, 'on');
      
      await addDoc(collection(db, "logs"), {
        user: user?.name,
        action: "OPEN_TABLE",
        details: `Стол №${table.number} запущен (${packageId ? "Пакет: " + updateData.packageName : "Тариф: " + updateData.tariffName})`,
        timestamp: new Date().toISOString()
      });

      toast.success(`Стол №${table.number} запущен`);
      setIsControlModalOpen(false);
    } catch (e) {
      toast.error("Ошибка при запуске игры");
    }
  };

  const handlePauseTable = async (id: string) => {
    const table = tables.find(t => t.id === id);
    if (!table) return;

    const now = new Date();
    try {
      if (table.pausedAt) {
        const pausedDuration = now.getTime() - new Date(table.pausedAt).getTime();
        const newTotalPaused = (table.totalPausedMs || 0) + pausedDuration;
        await updateDoc(doc(db, "tables", id), {
          pausedAt: null,
          totalPausedMs: newTotalPaused
        });
        // Resume -> Turn relay ON
        await executeRelayCommand(table.number, 'on');
        toast.info("Игра возобновлена");
      } else {
        await updateDoc(doc(db, "tables", id), {
          pausedAt: now.toISOString()
        });
        // Pause -> Turn relay OFF
        await executeRelayCommand(table.number, 'off');
        toast.warning("Игра на паузе");
      }
      setIsControlModalOpen(false);
    } catch (e) {
      toast.error("Ошибка при изменении статуса");
    }
  };

  const handleClosePostpaidTime = async (id: string) => {
    const table = tables.find(t => t.id === id);
    if (!table) return;

    const now = new Date();
    try {
      let totalPaused = table.totalPausedMs || 0;
      if (table.pausedAt) {
        totalPaused += now.getTime() - new Date(table.pausedAt).getTime();
      }
      const durationMs = Math.max(0, now.getTime() - new Date(table.startTime!).getTime() - totalPaused);
      const durationMinutes = Math.floor(durationMs / 60000);
      const calculatedPrice = Math.round((durationMinutes / 60) * (table.pricePerHour || 0));

      const completedItem = {
        id: "POSTPAID",
        name: "Постоплата (время)",
        price: calculatedPrice,
        durationMinutes: durationMinutes,
        completedAt: now.toISOString()
      };

      const updatedCompleted = [...(table.completedPackages || []), completedItem];

      await updateDoc(doc(db, "tables", id), {
        completedPackages: updatedCompleted,
        startTime: null,
        endTime: null,
        pausedAt: null,
        totalPausedMs: 0,
        packageId: null,
        packageName: null,
        packagePrice: null,
        packageDuration: null
      });

      // Turn relay OFF on stop
      await executeRelayCommand(table.number, 'off');

      await addDoc(collection(db, "logs"), {
        user: user?.name || "SYSTEM",
        action: "STOP_POSTPAID",
        details: `Постоплата на столе №${table.number} остановлена. Накоплено: ${calculatedPrice} ${clubSettings.currency} за ${durationMinutes} мин.`,
        timestamp: now.toISOString()
      });

      toast.success(`Время постоплаты на столе №${table.number} закрыто и добавлено в счет`);
      setIsControlModalOpen(false);
    } catch (e) {
      toast.error("Ошибка при остановке времени");
    }
  };

  const handleAddItem = async (tableId: string, itemId: string) => {
    const item = barItems.find(i => i.id === itemId);
    if (!item) return;

    if (item.trackStock && item.quantity <= 0) {
      toast.error(`Товар ${item.name} закончился на складе`);
      return;
    }

    try {
      const batch = writeBatch(db);
      
      // Check if item already in table orders
      const existingOrder = activeOrders.find(o => o.tableId === tableId && o.itemId === itemId);
      
      if (existingOrder) {
        const orderRef = doc(db, "orders", existingOrder.id);
        batch.update(orderRef, {
          quantity: (existingOrder.quantity || 1) + 1
        });
      } else {
        const orderRef = doc(collection(db, "orders"));
        batch.set(orderRef, {
          tableId,
          itemId,
          name: item.name,
          price: item.price,
          quantity: 1,
          addedAt: new Date().toISOString()
        });
      }

      // Decrement stock if tracking enabled
      if (item.trackStock) {
        const itemRef = doc(db, "barItems", itemId);
        batch.update(itemRef, {
          quantity: (item.quantity || 0) - 1
        });
      }

      await batch.commit();
      
      toast.success(`${item.name} добавлен в счет`);
      setIsBarModalOpen(false);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при добавлении товара");
    }
  };


  const handleCloseTable = async (paymentType: 'CASH' | 'CARD') => {
    if (!selectedTable) return;
    await closeTable(selectedTable, paymentType);
    setIsControlModalOpen(false);
  };

  const handleMoveTable = async (targetTable: TableData) => {
    if (!selectedTable) return;

    if (selectedTable.groupId !== targetTable.groupId) {
      toast.error("Перемещение стола между группами запрещено");
      return;
    }

    try {
      const batch = writeBatch(db);
      
      const ordersSnap = await getDocs(query(collection(db, "orders"), where("tableId", "==", selectedTable.id)));
      ordersSnap.docs.forEach(doc => {
        batch.update(doc.ref, { tableId: targetTable.id });
      });

      batch.update(doc(db, "tables", targetTable.id), {
        sessionActive: selectedTable.sessionActive || false,
        sessionCreatedAt: selectedTable.sessionCreatedAt || null,
        startTime: selectedTable.startTime,
        pausedAt: selectedTable.pausedAt,
        totalPausedMs: selectedTable.totalPausedMs,
        tariffId: selectedTable.tariffId,
        tariffName: selectedTable.tariffName,
        pricePerHour: selectedTable.pricePerHour,
        packageId: selectedTable.packageId,
        packageName: selectedTable.packageName,
        packagePrice: selectedTable.packagePrice,
        packageDuration: selectedTable.packageDuration
      });
      
      batch.update(doc(db, "tables", selectedTable.id), {
        sessionActive: false,
        sessionCreatedAt: null,
        startTime: null,
        pausedAt: null,
        totalPausedMs: 0,
        tariffId: null,
        tariffName: null,
        pricePerHour: null,
        packageId: null,
        packageName: null,
        packagePrice: null,
        packageDuration: null
      });

      await batch.commit();

      await executeRelayCommand(selectedTable.number, 'off');
      if (selectedTable.startTime) {
        await executeRelayCommand(targetTable.number, 'on');
      }

      setIsControlModalOpen(false);
      setIsMoveModalOpen(false);
      toast.success(`Стол ${selectedTable.number} успешно перемещен на ${targetTable.number}`);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при перемещении стола");
    }
  };

  const handleAddTable = async (number: number, groupId: string) => {
    if (!number) return;
    const group = hostGroups.find(g => g.id === groupId);
    try {
      await addDoc(collection(db, "tables"), {
        number,
        groupId: groupId || null,
        groupName: group?.name || null,
        startTime: null,
        pausedAt: null,
        totalPausedMs: 0,
        tariffId: null,
        tariffName: null,
        pricePerHour: null
      });
      toast.success(`Стол №${number} добавлен`);
    } catch (e) {
      toast.error("Ошибка при добавлении стола");
    }
  };

  const handleDeleteTable = async (id: string) => {
    try {
      await deleteDoc(doc(db, "tables", id));
      toast.success("Стол удален");
    } catch (e) {
      toast.error("Ошибка при удалении стола");
    }
  };

  const handleAddGroup = async (name: string, description: string) => {
    if (!name) return;
    try {
      await addDoc(collection(db, "hostGroups"), {
        name,
        description
      });
      toast.success(`Группа ${name} создана`);
    } catch (e) {
      toast.error("Ошибка при создании группы");
    }
  };

  const handleDeleteGroup = async (id: string) => {
    try {
      await deleteDoc(doc(db, "hostGroups", id));
      toast.success("Группа удалена");
    } catch (e) {
      toast.error("Ошибка при удалении группы");
    }
  };

  const handleAddTariff = async (tariff: Partial<Tariff>) => {
    if (!tariff.name || !tariff.pricePerHour) return;
    try {
      await addDoc(collection(db, "tariffs"), tariff);
      toast.success(`Тариф ${tariff.name} создан`);
    } catch (e) {
      toast.error("Ошибка при создании тарифа");
    }
  };

  const handleDeleteTariff = async (id: string) => {
    try {
      await deleteDoc(doc(db, "tariffs", id));
      toast.success("Тариф удален");
    } catch (e) {
      toast.error("Ошибка при удалении тарифа");
    }
  };

  // --- Main Render ---

  if (!user) {
    return (
      <div className="min-h-screen bg-[#070707] flex items-center justify-center p-4 relative overflow-hidden select-none">
        <Toaster position="top-center" />
        
        {/* Subtle retro horizontal lines background */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%)] bg-[size:100%_4px] pointer-events-none opacity-20 z-0"></div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md relative z-10"
        >
          <div className="bg-[#141414] border border-neutral-800 rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.8)] overflow-hidden relative">
            {/* Top decorative hazard pattern bar */}
            <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-neutral-800 to-amber-500"></div>

            <div className="p-10 text-center border-b border-neutral-900/80">
              <div className="bg-[#0a0a0a] border border-neutral-800 w-16 h-16 rounded-lg flex items-center justify-center mx-auto mb-6 shadow-inset-screen relative overflow-hidden">
                <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/5 to-transparent pointer-events-none transform skew-x-12 z-10"></div>
                <ShieldCheck className="w-8 h-8 text-amber-500 drop-shadow-[0_0_5px_rgba(245,158,11,0.5)]" />
              </div>
              <h1 className="text-xl font-mono font-bold tracking-widest text-neutral-200">
                JT- <span className="text-emerald-500 drop-shadow-[0_0_4px_rgba(16,185,129,0.5)]">BUSINESS</span>
              </h1>
              <p className="text-neutral-500 text-[9px] font-mono uppercase tracking-[0.2em] mt-2">
                CONTROL TERMINAL v2.10
              </p>
            </div>

            <div className="p-10 space-y-6">
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">Логин оператора</label>
                  <input 
                    type="text"
                    placeholder="ENTER LOGIN"
                    value={loginUsername}
                    onChange={e => setLoginUsername(e.target.value)}
                    className="w-full h-12 px-4 bg-[#0a0a0a] border border-neutral-800 text-neutral-200 font-mono uppercase tracking-wider text-sm rounded-lg focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20 transition-all placeholder:text-neutral-700"
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">Пароль доступа</label>
                  <input 
                    type="password"
                    placeholder="ENTER PASSWORD"
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    className="w-full h-12 px-4 bg-[#0a0a0a] border border-neutral-800 text-neutral-200 font-mono tracking-wider text-sm rounded-lg focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20 transition-all placeholder:text-neutral-700"
                  />
                </div>

                <button 
                  onClick={handleLogin}
                  className="w-full h-14 mt-6 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#222222] text-amber-500 border border-neutral-700 shadow-[0_4px_0_#050505] hover:bg-[#282828] active:translate-y-[2px] active:shadow-[0_2px_0_#050505] transition-all flex items-center justify-center gap-3 cursor-pointer"
                >
                  <Flame className="w-4 h-4 text-amber-500" /> ИНИЦИИРОВАТЬ ВХОД
                </button>
              </div>

              <div className="flex items-center gap-2 justify-center border-t border-neutral-900 pt-6">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <p className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest">
                  СТАТУС: СИСТЕМА ГОТОВА К РАБОТЕ
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen bg-[#0a0a0a] text-neutral-200 font-mono selection:bg-amber-500/10 selection:text-amber-500">
        <Toaster position="top-right" richColors />
        
        {/* Fine Scanlines */}
        <div className="fixed inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.2)_50%)] bg-[size:100%_4px] pointer-events-none opacity-5 z-40"></div>

        {/* Navigation / Control Panel Top Header */}
        <header className="sticky top-0 z-50 bg-[#121212] border-b border-neutral-900 px-6 py-4 shadow-device">
          <div className="max-w-7xl mx-auto flex justify-between items-center">
            <Link to="/" className="flex items-center gap-3 group">
              <div className="bg-[#1a1a1a] border border-neutral-800 p-2 rounded-lg group-hover:scale-105 transition-transform">
                <Receipt className="w-5 h-5 text-amber-500 drop-shadow-[0_0_3px_rgba(245,158,11,0.5)]" />
              </div>
              <div>
                <h1 className="text-lg font-mono font-bold tracking-widest text-neutral-200">
                  JT- <span className="text-emerald-500 drop-shadow-[0_0_4px_rgba(16,185,129,0.5)]">BUSINESS</span>
                </h1>
                <p className="text-[8px] text-neutral-500 tracking-widest uppercase">Billiard Club Console</p>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-3">
              <NavButton to="/" icon={<LayoutGrid className="w-3.5 h-3.5" />} label="Столы" />
              {user.role === 'cashier' && (
                <NavButton to="/bar-stock" icon={<Coffee className="w-3.5 h-3.5" />} label="Остаток бара" />
              )}
              {user.role === 'admin' && (
                <>
                  <NavButton to="/reports" icon={<BarChart3 className="w-3.5 h-3.5" />} label="Отчеты" />
                  <NavButton to="/admin" icon={<Settings className="w-3.5 h-3.5" />} label="Настройки" />
                </>
              )}
            </nav>

            <div className="flex items-center gap-4">
              <div className="hidden sm:flex flex-col items-end border-r border-neutral-800 pr-4">
                <span className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest">
                  {user.role === 'admin' ? 'Администратор' : 'Оператор-Кассир'}
                </span>
                <span className="text-xs font-mono font-bold text-neutral-300">{user.name}</span>
              </div>
              
              <button 
                onClick={handleLogout}
                className="bg-[#181818] border border-neutral-800 rounded-lg text-neutral-400 hover:text-[#ff3333] hover:bg-[#ff3333]/10 p-2 cursor-pointer transition-all duration-150 active:translate-y-[1px]"
                title="ВЫЙТИ ИЗ СИСТЕМЫ"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto p-6 pb-24">
          <Routes>
            <Route path="/" element={<TablesView tables={tables} setSelectedTable={setSelectedTable} setIsControlModalOpen={setIsControlModalOpen} clubSettings={clubSettings} activeShift={activeShift} user={user} closedSessions={closedSessions} activeOrders={activeOrders} />} />
            <Route path="/bar-stock" element={<BarStockView barItems={barItems} clubSettings={clubSettings} />} />
            <Route path="/reports" element={user.role === 'admin' ? <ReportsView closedSessions={closedSessions} clubSettings={clubSettings} tables={tables} activeShift={activeShift} /> : <TablesView tables={tables} setSelectedTable={setSelectedTable} setIsControlModalOpen={setIsControlModalOpen} clubSettings={clubSettings} activeShift={activeShift} user={user} closedSessions={closedSessions} activeOrders={activeOrders} />} />
            <Route path="/admin" element={user.role === 'admin' ? <AdminView 
              tables={tables} 
              hostGroups={hostGroups} 
              barItems={barItems} 
              tariffs={tariffs} 
              logs={logs} 
              shifts={shifts}
              closedSessions={closedSessions}
              clubSettings={clubSettings} 
              setClubSettings={setClubSettings}
              handleAddTable={handleAddTable}
              handleDeleteTable={handleDeleteTable}
              handleAddGroup={handleAddGroup}
              handleDeleteGroup={handleDeleteGroup}
              handleAddTariff={handleAddTariff}
              handleDeleteTariff={handleDeleteTariff}
              user={user}
              loginUsername={loginUsername}
              setLoginUsername={setLoginUsername}
              loginPassword={loginPassword}
              setLoginPassword={setLoginPassword}
              handleAddUser={handleAddUser}
              users={users}
              executeRelayCommand={executeRelayCommand}
              activeShift={activeShift}
            /> : <TablesView tables={tables} setSelectedTable={setSelectedTable} setIsControlModalOpen={setIsControlModalOpen} clubSettings={clubSettings} user={user} closedSessions={closedSessions} activeOrders={activeOrders} />} />
          </Routes>
        </main>

        {/* Modals */}
        <Dialog open={isControlModalOpen} onOpenChange={setIsControlModalOpen}>
          <DialogContent className="sm:max-w-xl bg-[#141414] border border-neutral-800 text-neutral-200 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] max-h-[90vh] overflow-y-auto">
            <DialogHeader className="border-b border-neutral-900/60 pb-4">
              <DialogTitle className="text-xl font-mono font-bold tracking-widest text-neutral-100">
                СТОЛ №{selectedTable?.number}
              </DialogTitle>
              <DialogDescription className="text-[9px] font-mono text-neutral-500 uppercase tracking-[0.2em]">
                МЕНЮ УПРАВЛЕНИЯ СЕССИЕЙ СТОЛА
              </DialogDescription>
            </DialogHeader>
            
            {(() => {
              const activeModalTable = selectedTable ? (tables.find(t => t.id === selectedTable.id) || selectedTable) : null;
              const isSessionActive = activeModalTable ? (!!activeModalTable.sessionActive || !!activeModalTable.startTime) : false;
              const isBilliardActive = activeModalTable ? !!activeModalTable.startTime : false;

              return (
                <div className="space-y-6 py-4">
                  {activeModalTable && (
                    <>
                      {!isSessionActive ? (
                        <div className="space-y-4">
                          <button 
                            onClick={() => handleOpenTableAccount(activeModalTable.id)}
                            className="w-full h-16 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#1c1c1c] text-cyan-500 border border-cyan-500/30 shadow-[0_4px_0_#050505] hover:bg-[#222] active:translate-y-[2px] active:shadow-[0_2px_0_#050505] transition-all flex items-center justify-center gap-3 cursor-pointer"
                          >
                            <Plus className="w-4 h-4 text-cyan-500" /> ОТКРЫТЬ СЧЕТ СТОЛА
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {/* Информационный баннер активной сессии */}
                          <div className="bg-[#0b0b0b] border border-neutral-900/80 rounded-xl p-3.5 flex flex-wrap gap-4 justify-between items-center text-xs font-mono">
                            <div className="space-y-1">
                              <span className="block text-[8px] text-neutral-500 uppercase tracking-widest">СТАТУС СТОЛА</span>
                              <div className="flex items-center gap-2">
                                <span className={cn(
                                  "w-2 h-2 rounded-full",
                                  activeModalTable?.pausedAt ? "bg-amber-500 animate-pulse" : isBilliardActive ? "bg-red-500 animate-pulse" : "bg-cyan-500"
                                )} />
                                <span className={cn(
                                  "font-bold uppercase tracking-wide",
                                  activeModalTable?.pausedAt ? "text-amber-500 animate-pulse" : isBilliardActive ? "text-red-500 animate-pulse" : "text-cyan-500"
                                )}>
                                  {activeModalTable?.pausedAt ? "НА ПАУЗЕ" : isBilliardActive ? "ИДЕТ ИГРА" : "ОТКРЫТ СЧЕТ (ОЖИДАНИЕ ИГРЫ)"}
                                </span>
                              </div>
                            </div>
                            <div className="space-y-1 text-right">
                              <span className="block text-[8px] text-neutral-500 uppercase tracking-widest">СЧЕТ ОТКРЫТ В</span>
                              <span className="text-neutral-400 font-bold">
                                {activeModalTable?.sessionCreatedAt ? format(new Date(activeModalTable.sessionCreatedAt), "HH:mm:ss") : "—:—:—"}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-3">
                              {/* Раздел управления игровым временем (бильярд) */}
                              {!isBilliardActive ? (
                                <div className="bg-[#0a0a0a] border border-neutral-900 rounded-lg p-4 shadow-inset-screen relative overflow-hidden space-y-4">
                                  <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/5 to-transparent pointer-events-none transform skew-x-12 z-20"></div>
                                  
                                  <div>
                                    <Label className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest">ТАЙМЕР ИГРЫ НЕ ЗАПУЩЕН</Label>
                                    <div className="text-xs font-mono text-neutral-400 font-bold uppercase mt-1">
                                      ВЫБЕРИТЕ РЕЖИМ ЗАПУСКА
                                    </div>
                                  </div>

                                  <button 
                                    onClick={() => handleOpenTable(activeModalTable.id)}
                                    className="w-full h-12 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#181818] text-emerald-500 border border-neutral-800 shadow-[0_3px_0_#050505] hover:bg-[#202020] active:translate-y-[1px] active:shadow-[0_1px_0_#050505] transition-all flex items-center justify-center gap-2 cursor-pointer font-bold"
                                  >
                                    <Play className="w-3.5 h-3.5 text-emerald-500" /> ▶ ЗАПУСТИТЬ ПОСТОПЛАТУ
                                  </button>

                                  {clubSettings.packages && clubSettings.packages.length > 0 && (
                                    <div className="space-y-2 pt-2 border-t border-neutral-900/60">
                                      <Label className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest">ЗАПУСК ПАКЕТНЫХ ТАРИФОВ</Label>
                                      <div className="grid grid-cols-2 gap-2">
                                        {clubSettings.packages.filter(pkg => !pkg.groupId || pkg.groupId === activeModalTable?.groupId).map(pkg => (
                                          <button 
                                            key={pkg.id}
                                            onClick={() => handleOpenTable(activeModalTable.id, pkg.id)}
                                            className="h-12 px-2 bg-[#121212] border border-neutral-800 text-neutral-300 font-mono text-[10px] rounded-lg hover:border-neutral-700 active:bg-neutral-900 active:translate-y-[1px] transition-all flex flex-col justify-center items-center gap-0.5 cursor-pointer"
                                          >
                                            <span className="uppercase tracking-wider font-bold truncate max-w-full">{pkg.name}</span>
                                            <span className="text-[9px] text-amber-500 font-digital">{pkg.price} {clubSettings.currency}</span>
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="bg-[#0a0a0a] border border-neutral-900 rounded-lg p-4 shadow-inset-screen relative overflow-hidden">
                                  <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/5 to-transparent pointer-events-none transform skew-x-12 z-20"></div>
                                  <Label className="text-[8px] font-mono text-neutral-500 uppercase tracking-widest">АКТИВНЫЙ ТАРИФ ИГРЫ</Label>
                                  <div className="text-xs font-mono text-neutral-400 font-bold uppercase mt-1">
                                    {activeModalTable.packageName || activeModalTable.tariffName || 'Постоплата (поминутно)'}
                                  </div>
                                  <div className="text-2xl font-digital font-bold text-amber-500 drop-shadow-[0_0_5px_rgba(245,158,11,0.5)] mt-2">
                                    {(() => {
                                      const now = new Date();
                                      let totalPaused = activeModalTable?.totalPausedMs || 0;
                                      if (activeModalTable?.pausedAt) {
                                        totalPaused += now.getTime() - new Date(activeModalTable.pausedAt).getTime();
                                      }
                                      const durationMs = Math.max(0, now.getTime() - new Date(activeModalTable?.startTime!).getTime() - totalPaused);
                                      const durationMinutes = Math.floor(durationMs / 60000);
                                      
                                      if (activeModalTable?.packagePrice) return activeModalTable.packagePrice;
                                      return (durationMinutes / 60) * (activeModalTable?.pricePerHour || 0);
                                    })().toFixed(0)} <span className="text-xs font-mono font-normal uppercase">{clubSettings.currency}</span>
                                  </div>
                                </div>
                              )}

                              {/* Управление паузой бильярда - только при запущенной игре */}
                              {isBilliardActive && (
                                <button 
                                  onClick={() => handlePauseTable(activeModalTable.id)}
                                  className={cn(
                                    "w-full h-12 rounded-lg font-mono text-xs uppercase tracking-widest border transition-all flex items-center justify-center gap-2 cursor-pointer shadow-[0_3px_0_#050505] active:translate-y-[1px] active:shadow-[0_1px_0_#050505] font-bold",
                                    activeModalTable.pausedAt 
                                      ? "bg-[#18261c] text-emerald-400 border-emerald-900/50 hover:bg-[#1d3023]" 
                                      : "bg-[#26211c] text-amber-500 border-amber-900/50 hover:bg-[#302820]"
                                  )}
                                >
                                  {activeModalTable.pausedAt ? <Play className="w-4 h-4 text-emerald-400 animate-pulse" /> : <Pause className="w-4 h-4 text-amber-500" />}
                                  {activeModalTable.pausedAt ? "▶ ПРОДОЛЖИТЬ ИГРУ" : "⏸ ПРИОСТАНОВИТЬ (ПАУЗА)"}
                                </button>
                              )}

                              {/* Остановка поминутного времени */}
                              {isBilliardActive && !activeModalTable.packageId && (
                                <button 
                                  onClick={() => handleClosePostpaidTime(activeModalTable.id)}
                                  className="w-full h-12 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#221c1c] text-rose-500 border border-rose-950/50 shadow-[0_3px_0_#050505] hover:bg-[#282020] active:translate-y-[1px] active:shadow-[0_1px_0_#050505] transition-all flex items-center justify-center gap-2 cursor-pointer font-bold"
                                >
                                  <XCircle className="w-4 h-4 text-rose-500 animate-pulse" /> ⏹ ОСТАНОВИТЬ ТАЙМЕР ИГРЫ
                                </button>
                              )}

                              {/* Общие действия по сессии */}
                              <button 
                                onClick={() => setIsBarModalOpen(true)}
                                className="w-full h-12 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#1a2126] text-cyan-400 border border-cyan-900/40 shadow-[0_3px_0_#050505] hover:bg-[#1f2830] active:translate-y-[1px] active:shadow-[0_1px_0_#050505] transition-all flex items-center justify-center gap-2 cursor-pointer font-bold"
                              >
                                <Coffee className="w-4 h-4 text-cyan-400" /> 🛒 ДОБАВИТЬ ИЗ БАРА
                              </button>

                              <button 
                                onClick={() => setIsMoveModalOpen(true)}
                                className="w-full h-12 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#26211a] text-orange-400 border border-orange-900/40 shadow-[0_3px_0_#050505] hover:bg-[#30281f] active:translate-y-[1px] active:shadow-[0_1px_0_#050505] transition-all flex items-center justify-center gap-2 cursor-pointer font-bold"
                              >
                                ⇄ ПЕРЕМЕСТИТЬ ЗА ДРУГОЙ СТОЛ
                              </button>

                              <button 
                                onClick={() => setIsCloseModalOpen(true)}
                                className="w-full h-14 mt-2 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#2a1212] text-red-500 border border-red-900/50 shadow-[0_4px_0_#050505] hover:bg-[#351616] active:translate-y-[2px] active:shadow-[0_2px_0_#050505] transition-all flex items-center justify-center gap-2 cursor-pointer font-bold"
                              >
                                <XCircle className="w-4 h-4 text-red-500 drop-shadow-[0_0_3px_rgba(255,51,51,0.5)]" /> 🧾 ЗАВЕРШИТЬ СЕССИЮ СТОЛА (РАСЧЕТ)
                              </button>
                            </div>

                          {/* Right Column: Added Bar Items & Completed Packages */}
                          <div className="space-y-4">
                            {activeModalTable.completedPackages && activeModalTable.completedPackages.length > 0 && (
                              <div className="space-y-1.5">
                                <Label className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest ml-1">КУПЛЕННЫЕ ПАКЕТЫ</Label>
                                <div className="space-y-2 max-h-[140px] overflow-y-auto pr-2 bg-[#080808] border border-neutral-900 rounded-lg p-2 shadow-inset-screen relative overflow-hidden">
                                  <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/2 to-transparent pointer-events-none transform skew-x-12 z-10"></div>
                                  {activeModalTable.completedPackages.map((pkg: any, idx: number) => (
                                    <div key={idx} className="flex justify-between items-center bg-[#121212]/50 border border-neutral-800/60 p-2.5 rounded-lg text-xs">
                                      <div className="flex flex-col">
                                        <span className="font-mono text-neutral-300 font-bold uppercase">{pkg.name}</span>
                                        <span className="text-[9px] text-neutral-500 font-digital mt-0.5">{pkg.durationMinutes} мин</span>
                                      </div>
                                      <span className="font-digital text-neutral-300 font-bold">{pkg.price} <span className="text-[9px] font-mono text-neutral-500">{clubSettings.currency}</span></span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="space-y-1.5">
                              <Label className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest ml-1">ДОБАВЛЕННЫЙ БАР</Label>
                              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-2 bg-[#080808] border border-neutral-900 rounded-lg p-2 shadow-inset-screen relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/2 to-transparent pointer-events-none transform skew-x-12 z-10"></div>
                                {activeOrders.filter(o => o.tableId === activeModalTable.id).length > 0 ? (
                                  activeOrders.filter(o => o.tableId === activeModalTable.id).map(order => (
                                    <div key={order.id} className="flex justify-between items-center bg-[#121212]/50 border border-neutral-800/60 p-2.5 rounded-lg text-xs">
                                      <div className="flex flex-col">
                                        <span className="font-mono text-neutral-300 font-bold uppercase">{order.name}</span>
                                        <span className="text-[9px] text-neutral-500 font-digital mt-0.5">{order.quantity} x {order.price} = {order.quantity * order.price}</span>
                                      </div>
                                      <span className="font-digital text-neutral-300 font-bold">{order.quantity * order.price} <span className="text-[9px] font-mono text-neutral-500">{clubSettings.currency}</span></span>
                                    </div>
                                  ))
                                ) : (
                                  <div className="text-[10px] text-neutral-600 text-center py-12 uppercase tracking-widest font-mono">СПИСОК ПУСТ</div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    </>
                  )}
                </div>
              );
            })()}
          </DialogContent>
        </Dialog>

        <Dialog open={isBarModalOpen} onOpenChange={setIsBarModalOpen}>
          <DialogContent className="sm:max-w-md bg-[#141414] border border-neutral-800 text-neutral-200 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
            <DialogHeader className="border-b border-neutral-900 pb-4">
              <DialogTitle className="text-xl font-mono font-bold tracking-widest text-neutral-100">
                КАТАЛОГ БАРА
              </DialogTitle>
              <DialogDescription className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
                ВЫБЕРИТЕ ТОВАР ДЛЯ ДОБАВЛЕНИЯ
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="h-[350px] pr-2 mt-4">
              <div className="space-y-2.5">
                {barItems.map(item => (
                  <button
                    key={item.id}
                    disabled={item.quantity <= 0}
                    onClick={() => selectedTable && handleAddItem(selectedTable.id, item.id)}
                    className={cn(
                      "w-full h-12 flex justify-between items-center px-4 bg-[#1a1a1a] border border-neutral-800 rounded-lg text-xs font-mono tracking-wide text-neutral-300 hover:border-neutral-700 active:bg-neutral-900 transition-all cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="uppercase font-bold">{item.name}</span>
                      <span className="bg-[#2a2a2a] border border-neutral-700 text-neutral-400 text-[9px] px-2 py-0.5 rounded-full font-mono uppercase">
                        {item.quantity} ШТ
                      </span>
                    </div>
                    <span className="text-amber-500 font-digital font-bold text-sm">
                      {item.price} <span className="text-[10px] text-neutral-500 font-mono uppercase">{clubSettings.currency}</span>
                    </span>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>

        <Dialog open={isCloseModalOpen} onOpenChange={setIsCloseModalOpen}>
          <DialogContent className="sm:max-w-md bg-[#141414] border border-neutral-800 text-neutral-200 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
            <DialogHeader className="border-b border-neutral-900 pb-4">
              <DialogTitle className="text-xl font-mono font-bold tracking-widest text-neutral-100">
                ЗАВЕРШЕНИЕ ИГРЫ
              </DialogTitle>
              <DialogDescription className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
                РАСЧЕТ И ОПЛАТА СЕССИИ СТОЛА
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-6 py-4">
              <div className="bg-[#0a0a0a] p-5 rounded-lg border border-neutral-900 shadow-inset-screen relative overflow-hidden space-y-3 font-mono">
                <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-white/5 to-transparent pointer-events-none transform skew-x-12 z-10"></div>
                
                <div className="flex justify-between items-center text-xs">
                  <span className="text-neutral-500 uppercase tracking-wider font-bold">Бильярд:</span>
                  <span className="font-digital text-base text-neutral-300">
                    {(() => {
                      const completedPackagesCost = selectedTable?.completedPackages?.reduce((sum, p) => sum + (p.price || 0), 0) || 0;
                      let activeBilliardCost = 0;
                      if (selectedTable?.startTime) {
                        const now = new Date();
                        let totalPaused = selectedTable?.totalPausedMs || 0;
                        if (selectedTable?.pausedAt) {
                          totalPaused += now.getTime() - new Date(selectedTable.pausedAt).getTime();
                        }
                        const durationMs = Math.max(0, now.getTime() - new Date(selectedTable.startTime).getTime() - totalPaused);
                        const durationMinutes = Math.floor(durationMs / 60000);
                        if (selectedTable?.packagePrice) {
                          activeBilliardCost = selectedTable.packagePrice;
                        } else {
                          activeBilliardCost = (durationMinutes / 60) * (selectedTable?.pricePerHour || 0);
                        }
                      }
                      return completedPackagesCost + activeBilliardCost;
                    })().toFixed(2)} <span className="text-[10px] font-mono text-neutral-500">{clubSettings.currency}</span>
                  </span>
                </div>
                
                <div className="flex justify-between items-center text-xs">
                  <span className="text-neutral-500 uppercase tracking-wider font-bold">Бар:</span>
                  <span className="font-digital text-base text-neutral-300">
                    {activeOrders.filter(o => o.tableId === selectedTable?.id).reduce((sum, o) => sum + (o.price * o.quantity), 0).toFixed(2)} <span className="text-[10px] font-mono text-neutral-500">{clubSettings.currency}</span>
                  </span>
                </div>
                
                {clubSettings.serviceCommission > 0 && (
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-neutral-500 uppercase tracking-wider font-bold">Обслуживание ({clubSettings.serviceCommission}%):</span>
                    <span className="font-digital text-base text-neutral-300">
                      {((activeOrders.filter(o => o.tableId === selectedTable?.id).reduce((sum, o) => sum + (o.price * o.quantity), 0) * clubSettings.serviceCommission) / 100).toFixed(2)} <span className="text-[10px] font-mono text-neutral-500">{clubSettings.currency}</span>
                    </span>
                  </div>
                )}
                
                <div className="border-t border-neutral-900 pt-3 flex justify-between items-center">
                  <span className="text-xs uppercase tracking-widest text-neutral-400 font-bold">Итого к оплате:</span>
                  <span className="text-3xl font-digital font-bold text-emerald-500 drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]">
                    {(() => {
                      const completedPackagesCost = selectedTable?.completedPackages?.reduce((sum, p) => sum + (p.price || 0), 0) || 0;
                      let activeBilliardCost = 0;
                      if (selectedTable?.startTime) {
                        const now = new Date();
                        let totalPaused = selectedTable?.totalPausedMs || 0;
                        if (selectedTable?.pausedAt) {
                          totalPaused += now.getTime() - new Date(selectedTable.pausedAt).getTime();
                        }
                        const durationMs = Math.max(0, now.getTime() - new Date(selectedTable.startTime).getTime() - totalPaused);
                        const durationMinutes = Math.floor(durationMs / 60000);
                        if (selectedTable?.packagePrice) {
                          activeBilliardCost = selectedTable.packagePrice;
                        } else {
                          activeBilliardCost = (durationMinutes / 60) * (selectedTable?.pricePerHour || 0);
                        }
                      }
                      const gameAmount = completedPackagesCost + activeBilliardCost;
                      const barTotal = activeOrders.filter(o => o.tableId === selectedTable?.id).reduce((sum, o) => sum + (o.price * o.quantity), 0);
                      const serviceAmount = (barTotal * (clubSettings.serviceCommission || 0)) / 100;
                      return gameAmount + barTotal + serviceAmount;
                    })().toFixed(2)} <span className="text-xs font-mono font-normal uppercase text-neutral-500">{clubSettings.currency}</span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => handleCloseTable('CARD')}
                  className="h-16 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#222222] text-neutral-200 border border-neutral-700 shadow-[0_4px_0_#050505] hover:bg-[#282828] active:translate-y-[2px] active:shadow-[0_2px_0_#050505] transition-all flex flex-col items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-5 h-5 text-amber-500" /> КАРТА
                </button>
                <button 
                  onClick={() => handleCloseTable('CASH')}
                  className="h-16 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#222222] text-emerald-500 border border-neutral-700 shadow-[0_4px_0_#050505] hover:bg-[#282828] active:translate-y-[2px] active:shadow-[0_2px_0_#050505] transition-all flex flex-col items-center justify-center gap-2 cursor-pointer"
                >
                  <Wallet className="w-5 h-5 text-emerald-500" /> НАЛИЧНЫЕ
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={isReceiptModalOpen} onOpenChange={setIsReceiptModalOpen}>
          <DialogContent className="sm:max-w-md bg-[#141414] border border-neutral-800 text-neutral-200 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
            <DialogHeader className="border-b border-neutral-900 pb-4">
              <DialogTitle className="text-xl font-mono font-bold tracking-widest text-center text-neutral-100">
                ЧЕК №{receiptData?.tableNumber}
              </DialogTitle>
              <DialogDescription className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest text-center">
                ПРЕДВАРИТЕЛЬНЫЙ ПРОСМОТР ЧЕКА
              </DialogDescription>
            </DialogHeader>
            {receiptData && (
              <div className="space-y-6 mt-4">
                <div className="bg-[#0e1610] text-[#4af626] p-6 rounded-lg border border-[#1b3f15] shadow-inset-screen relative overflow-hidden font-mono space-y-3 select-none">
                  <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%)] bg-[size:100%_4px] pointer-events-none opacity-20"></div>
                  
                  <div className="text-[10px] uppercase text-center border-b border-[#1b3f15] pb-2 tracking-wider">
                    === КАССОВЫЙ ДОКУМЕНТ ===
                  </div>

                  <div className="flex justify-between text-xs mt-2">
                    <span className="uppercase font-bold">Время игры:</span>
                    <span>{receiptData.durationMinutes} мин</span>
                  </div>
                  
                  {receiptData.billiardDetails && receiptData.billiardDetails.length > 0 ? (
                    <>
                      <div className="border-t border-dashed border-[#1b3f15] my-2"></div>
                      <div className="text-[9px] uppercase font-bold text-[#4af626]/75">Услуги бильярда:</div>
                      {receiptData.billiardDetails.map((detail: any, i: number) => (
                        <div key={i} className="flex justify-between text-[11px] pl-2 text-[#4af626]/90">
                          <span>* {detail.name} ({detail.durationMinutes} мин)</span>
                          <span>{Number(detail.price).toFixed(2)} {clubSettings.currency}</span>
                        </div>
                      ))}
                    </>
                  ) : (
                    <div className="flex justify-between text-xs">
                      <span className="uppercase font-bold">Бильярд:</span>
                      <span>{receiptData.gameAmount.toFixed(2)} {clubSettings.currency}</span>
                    </div>
                  )}
                  
                  {receiptData.barItems.length > 0 && (
                    <>
                      <div className="border-t border-dashed border-[#1b3f15] my-2"></div>
                      <div className="text-[9px] uppercase font-bold text-[#4af626]/75">Заказы бара:</div>
                      {receiptData.barItems.map((item: any, i: number) => (
                        <div key={i} className="flex justify-between text-xs pl-2">
                          <span>{item.name} x{item.quantity}</span>
                          <span>{(item.price * item.quantity).toFixed(2)} {clubSettings.currency}</span>
                        </div>
                      ))}
                    </>
                  )}
                  
                  <div className="border-t border-dashed border-[#1b3f15] my-2"></div>
                  
                  {receiptData.serviceAmount > 0 && (
                    <div className="flex justify-between text-xs text-[#4af626]/90">
                      <span className="uppercase font-bold">Обслуживание ({clubSettings.serviceCommission}%):</span>
                      <span>{receiptData.serviceAmount.toFixed(2)} {clubSettings.currency}</span>
                    </div>
                  )}
                  
                  <div className="flex justify-between items-center pt-2 border-t border-[#1b3f15]">
                    <span className="font-bold text-xs uppercase tracking-wider">Итого:</span>
                    <span className="font-bold text-xl drop-shadow-[0_0_4px_rgba(74,246,38,0.5)]">{receiptData.total.toFixed(2)} {clubSettings.currency}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={async () => {
                      await printReceipt({
                        ...receiptData,
                        currency: clubSettings.currency
                      });
                    }}
                    className="h-12 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#222222] text-amber-500 border border-neutral-700 shadow-[0_3px_0_#050505] hover:bg-[#282828] active:translate-y-[1px] active:shadow-[0_1px_0_#050505] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    ПЕЧАТЬ
                  </button>
                  <button 
                    onClick={() => setIsReceiptModalOpen(false)}
                    className="h-12 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#2a1a1a] text-[#ff3333] border border-red-900/50 shadow-[0_3px_0_#050505] hover:bg-[#321a1a] active:translate-y-[1px] active:shadow-[0_1px_0_#050505] transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    ЗАКРЫТЬ
                  </button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={isMoveModalOpen} onOpenChange={setIsMoveModalOpen}>
          <DialogContent className="sm:max-w-md bg-[#141414] border border-neutral-800 text-neutral-200 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
            <DialogHeader className="border-b border-neutral-900 pb-4">
              <DialogTitle className="text-xl font-mono font-bold tracking-widest text-neutral-100">
                ПЕРЕМЕЩЕНИЕ СТОЛА
              </DialogTitle>
              <DialogDescription className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest">
                ВЫБЕРИТЕ СВОБОДНЫЙ СТОЛ В ЭТОЙ ЖЕ ГРУППЕ
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 mt-4">
              {tables.filter(t => !t.sessionActive && !t.startTime && t.id !== selectedTable?.id && t.groupId === selectedTable?.groupId).map(table => (
                <button 
                  key={table.id}
                  onClick={() => handleMoveTable(table)}
                  className="h-16 rounded-lg font-mono text-xs uppercase tracking-widest bg-[#222222] text-neutral-200 border border-neutral-700 shadow-[0_4px_0_#050505] hover:bg-[#282828] active:translate-y-[2px] active:shadow-[0_2px_0_#050505] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  СТОЛ №{table.number}
                </button>
              ))}
              {tables.filter(t => !t.sessionActive && !t.startTime && t.id !== selectedTable?.id && t.groupId === selectedTable?.groupId).length === 0 && (
                <div className="col-span-2 text-center py-6 text-[10px] text-neutral-600 uppercase tracking-widest font-mono">
                  НЕТ ДОСТУПНЫХ СТОЛОВ В ГРУППЕ
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Router>
  );
}
const NavButton = ({ to, icon, label }: { to: string, icon: React.ReactNode, label: string }) => {
  const location = useLocation();
  const isActive = location.pathname === to;
  
  return (
    <Link to={to}>
      <button 
        className={cn(
          "font-mono text-xs tracking-wider uppercase font-bold py-2.5 px-4 rounded-lg flex items-center gap-2 border transition-all duration-150 cursor-pointer",
          isActive 
            ? "bg-[#222222] text-amber-500 border-neutral-700 shadow-[inset_0_2px_5px_rgba(0,0,0,0.8)] translate-y-[1px]" 
            : "bg-[#181818] text-neutral-400 border-neutral-800 shadow-[0_3px_0_#050505] hover:bg-[#1e1e1e] hover:text-neutral-200 active:translate-y-[1px] active:shadow-[0_1px_0_#050505]"
        )}
      >
        {icon}
        <span className="hidden sm:inline">{label}</span>
      </button>
    </Link>
  );
};
