import React, { useState } from "react";
import { 
  Plus, 
  Trash2, 
  Edit, 
  Search, 
  Info,
  Grid,
  AlertTriangle,
  RotateCcw,
  ArrowUpRight,
  ArrowDownRight,
  ClipboardList,
  FolderOpen,
  DollarSign,
  Package,
  TrendingUp,
  Tags,
  Check,
  ChevronDown
} from "lucide-react";
import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc,
} from "firebase/firestore";
import { db } from "../../firebase";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface BarItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  costPrice: number;
  trackStock?: boolean;
  category?: string;
}

interface BarControlProps {
  barItems: BarItem[];
  clubSettings: any;
  user: any;
}

const PRESET_CATEGORIES = [
  "Напитки",
  "Энергетики",
  "Снеки",
  "Сигареты",
  "Кальян",
  "Кухня",
  "Другое"
];

export const BarControl: React.FC<BarControlProps> = ({
  barItems,
  clubSettings,
  user
}) => {
  // Search and Category Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Dialog open/close states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BarItem | null>(null);
  
  // Intake State
  const [isIntakeModalOpen, setIsIntakeModalOpen] = useState(false);
  const [intakeItemId, setIntakeItemId] = useState("");
  const [intakeQty, setIntakeQty] = useState(0);

  // Write-off State
  const [isWriteoffModalOpen, setIsWriteoffModalOpen] = useState(false);
  const [writeoffItemId, setWriteoffItemId] = useState("");
  const [writeoffQty, setWriteoffQty] = useState(0);
  const [writeoffReason, setWriteoffReason] = useState("Истек срок годности");
  const [customWriteoffReason, setCustomWriteoffReason] = useState("");

  // Revision / Audit State
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  const [revisionAmounts, setRevisionAmounts] = useState<Record<string, number>>({});

  // Add Item form states
  const [newBarItem, setNewBarItem] = useState({
    name: "",
    price: 0,
    costPrice: 0,
    quantity: 0,
    trackStock: true,
    category: "Напитки",
    customCategory: ""
  });

  // Calculate Metrics
  const totalItemsCount = barItems.length;
  const lowStockCount = barItems.filter(item => item.trackStock && item.quantity <= 5).length;
  const totalCapitalValue = barItems.reduce((acc, item) => {
    if (item.trackStock) {
      return acc + (item.costPrice || 0) * (item.quantity || 0);
    }
    return acc;
  }, 0);

  const totalRetailValue = barItems.reduce((acc, item) => {
    if (item.trackStock) {
      return acc + (item.price || 0) * (item.quantity || 0);
    }
    return acc;
  }, 0);

  // Helper to log actions
  const logAction = async (action: string, details: string) => {
    try {
      await addDoc(collection(db, "logs"), {
        timestamp: Date.now(),
        user: user?.name || user?.username || "admin",
        action: action,
        details: details
      });
    } catch (e) {
      console.error("Ошибка логирования действия:", e);
    }
  };

  // Add Bar Item Handler
  const handleAddBarItem = async () => {
    if (!newBarItem.name.trim()) {
      toast.error("Наименование товара не может быть пустым");
      return;
    }

    const finalCategory = newBarItem.category === "custom" 
      ? (newBarItem.customCategory.trim() || "Другое")
      : newBarItem.category;

    try {
      await addDoc(collection(db, "barItems"), {
        name: newBarItem.name.trim(),
        price: Number(newBarItem.price) || 0,
        costPrice: Number(newBarItem.costPrice) || 0,
        quantity: newBarItem.trackStock ? (Number(newBarItem.quantity) || 0) : 0,
        trackStock: newBarItem.trackStock,
        category: finalCategory
      });

      await logAction(
        "ДОБАВЛЕНИЕ ТОВАРА",
        `Добавлен новый товар "${newBarItem.name.trim()}" в категорию "${finalCategory}". Цена: ${newBarItem.price}, Остаток: ${newBarItem.quantity}`
      );

      toast.success("Товар добавлен");
      setIsAddModalOpen(false);
      setNewBarItem({
        name: "",
        price: 0,
        costPrice: 0,
        quantity: 0,
        trackStock: true,
        category: "Напитки",
        customCategory: ""
      });
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при добавлении товара");
    }
  };

  // Update Bar Item Handler
  const handleUpdateBarItem = async () => {
    if (!editingItem) return;
    if (!editingItem.name.trim()) {
      toast.error("Наименование товара не может быть пустым");
      return;
    }

    try {
      const { id, ...data } = editingItem;
      await updateDoc(doc(db, "barItems", id), {
        name: data.name.trim(),
        price: Number(data.price) || 0,
        costPrice: Number(data.costPrice) || 0,
        quantity: data.trackStock ? (Number(data.quantity) || 0) : 0,
        trackStock: data.trackStock,
        category: data.category || "Без категории"
      });

      await logAction(
        "РЕДАКТИРОВАНИЕ ТОВАРА",
        `Обновлен товар "${data.name.trim()}". Цена: ${data.price}, Остаток: ${data.quantity}, Контроль: ${data.trackStock ? "Да" : "Нет"}`
      );

      toast.success("Товар обновлен");
      setEditingItem(null);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при обновлении товара");
    }
  };

  // Delete Bar Item Handler
  const handleDeleteBarItem = async (item: BarItem) => {
    if (!window.confirm(`Вы уверены, что хотите удалить товар "${item.name}"?`)) return;

    try {
      await deleteDoc(doc(db, "barItems", item.id));
      await logAction("УДАЛЕНИЕ ТОВАРА", `Товар "${item.name}" был удален из каталога`);
      toast.success("Товар удален");
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при удалении товара");
    }
  };

  // Stock Intake (Внесение товара)
  const handleStockIntake = async () => {
    if (!intakeItemId) {
      toast.error("Выберите товар для внесения");
      return;
    }
    if (intakeQty <= 0) {
      toast.error("Количество должно быть больше нуля");
      return;
    }

    const item = barItems.find(i => i.id === intakeItemId);
    if (!item) return;

    try {
      const currentQty = item.quantity || 0;
      const newQty = currentQty + intakeQty;

      await updateDoc(doc(db, "barItems", item.id), {
        quantity: newQty,
        trackStock: true // auto-enable stock tracking if adding stock
      });

      await logAction(
        "ВНЕСЕНИЕ ТОВАРА",
        `Внесено ${intakeQty} шт. для товара "${item.name}". Было: ${currentQty}, Стало: ${newQty}`
      );

      toast.success(`Успешно внесено ${intakeQty} шт. для "${item.name}"`);
      setIsIntakeModalOpen(false);
      setIntakeItemId("");
      setIntakeQty(0);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при внесении товара");
    }
  };

  // Stock Write-off (Списание товара)
  const handleStockWriteoff = async () => {
    if (!writeoffItemId) {
      toast.error("Выберите товар для списания");
      return;
    }
    if (writeoffQty <= 0) {
      toast.error("Количество должно быть больше нуля");
      return;
    }

    const item = barItems.find(i => i.id === writeoffItemId);
    if (!item) return;

    const currentQty = item.quantity || 0;
    if (writeoffQty > currentQty) {
      toast.error(`Недостаточно остатка. Текущий остаток: ${currentQty} шт.`);
      return;
    }

    const finalReason = writeoffReason === "Другое" 
      ? (customWriteoffReason.trim() || "Списание без указания особой причины")
      : writeoffReason;

    try {
      const newQty = currentQty - writeoffQty;

      await updateDoc(doc(db, "barItems", item.id), {
        quantity: newQty
      });

      await logAction(
        "СПИСАНИЕ ТОВАРА",
        `Списано ${writeoffQty} шт. товара "${item.name}". Причина: "${finalReason}". Остаток: ${newQty}`
      );

      toast.success(`Списано ${writeoffQty} шт. для "${item.name}"`);
      setIsWriteoffModalOpen(false);
      setWriteoffItemId("");
      setWriteoffQty(0);
      setWriteoffReason("Истек срок годности");
      setCustomWriteoffReason("");
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при списании товара");
    }
  };

  // Open Revision Dialog - Init amounts with current values
  const handleOpenRevision = () => {
    const initialAmounts: Record<string, number> = {};
    barItems.forEach(item => {
      if (item.trackStock) {
        initialAmounts[item.id] = item.quantity || 0;
      }
    });
    setRevisionAmounts(initialAmounts);
    setIsRevisionModalOpen(true);
  };

  // Apply Revision results
  const handleApplyRevision = async () => {
    let updatedCount = 0;
    let logsGenerated = [];

    try {
      for (const item of barItems) {
        if (!item.trackStock) continue;

        const actual = revisionAmounts[item.id];
        const dbQty = item.quantity || 0;

        if (actual !== undefined && actual !== dbQty) {
          // Update database
          await updateDoc(doc(db, "barItems", item.id), {
            quantity: actual
          });

          const diff = actual - dbQty;
          const diffStr = diff > 0 ? `+${diff} (Излишек)` : `${diff} (Недостача)`;

          logsGenerated.push({
            itemName: item.name,
            details: `Ревизия: Фактический остаток: ${actual} шт, Системный: ${dbQty} шт. Расхождение: ${diffStr}`
          });
          updatedCount++;
        }
      }

      if (updatedCount > 0) {
        // Bulk log the revision overview
        await logAction(
          "РЕДАКТИРОВАНИЕ БАРА (РЕВИЗИЯ)",
          `Проведена ревизия. Скорректирован остаток для ${updatedCount} товаров.`
        );

        // Individual logs
        for (const logItem of logsGenerated) {
          await logAction("РАСХОЖДЕНИЕ РЕВИЗИИ", `${logItem.itemName} — ${logItem.details}`);
        }

        toast.success(`Ревизия завершена. Изменены остатки ${updatedCount} товаров.`);
      } else {
        toast.info("Остатки по базе полностью совпадают с фактическими. Изменений не требуется.");
      }

      setIsRevisionModalOpen(false);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при проведении ревизии");
    }
  };

  // Categories list extracted from items + preset
  const allCategories = Array.from(new Set([
    ...PRESET_CATEGORIES,
    ...barItems.map(i => i.category).filter(Boolean) as string[]
  ])).sort();

  // Filtered items
  const filteredItems = barItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.category || "").toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl text-white shadow-xl relative overflow-hidden">
        {/* Abstract Background Design */}
        <div className="absolute top-0 right-0 w-64 h-full bg-gradient-to-l from-emerald-500/10 to-transparent pointer-events-none transform skew-x-12" />
        <div className="flex items-center gap-3 z-10">
          <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-500">
            <Package className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-xl font-black tracking-tight uppercase">Складской учет и Бар</h2>
            <p className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider">
              Управление ассортиментом бара, проведение ревизий, контроль списаний и приходов
            </p>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-2 rounded-xl shadow-sm bg-white overflow-hidden">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider">Всего наименований</span>
              <p className="text-2xl font-black text-slate-900 font-mono">{totalItemsCount}</p>
            </div>
            <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-slate-600">
              <Grid className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 rounded-xl shadow-sm bg-white overflow-hidden">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider">Мало на складе</span>
              <p className={`text-2xl font-black font-mono ${lowStockCount > 0 ? "text-rose-600" : "text-emerald-600"}`}>
                {lowStockCount}
              </p>
            </div>
            <div className={`p-2.5 border rounded-lg ${lowStockCount > 0 ? "bg-rose-50 border-rose-100 text-rose-500" : "bg-emerald-50 border-emerald-100 text-emerald-500"}`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 rounded-xl shadow-sm bg-white overflow-hidden">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider">Капитал в товаре</span>
              <p className="text-2xl font-black text-slate-900 font-mono">
                {totalCapitalValue.toLocaleString()} <span className="text-xs">{clubSettings.currency}</span>
              </p>
            </div>
            <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-slate-600">
              <DollarSign className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-2 rounded-xl shadow-sm bg-white overflow-hidden">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-slate-400 font-mono tracking-wider">Ожидаемая выручка</span>
              <p className="text-2xl font-black text-slate-900 font-mono">
                {totalRetailValue.toLocaleString()} <span className="text-xs">{clubSettings.currency}</span>
              </p>
            </div>
            <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-slate-600">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Container */}
      <div className="space-y-4">
        {/* Controls Toolbar */}
        <div className="flex flex-col xl:flex-row gap-4 justify-between items-stretch xl:items-center bg-white border-2 p-4 rounded-2xl shadow-sm">
          {/* Left search & filters */}
          <div className="flex flex-col sm:flex-row gap-2 flex-1 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input 
                placeholder="Поиск по названию или категории..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9 rounded-xl border-2 font-mono text-xs focus-visible:ring-slate-400"
              />
            </div>

            {/* Category Select */}
            <div className="w-full sm:w-48">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="rounded-xl border-2 font-mono text-xs font-bold">
                  <SelectValue placeholder="Категория">
                    {selectedCategory === "all" ? "Все категории" : (selectedCategory || "Категория")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="font-mono text-xs">
                  <SelectItem value="all">Все категории</SelectItem>
                  {allCategories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Right action buttons */}
          <div className="grid grid-cols-2 sm:flex flex-wrap gap-2">
            <Button 
              onClick={() => setIsAddModalOpen(true)}
              className="bg-slate-900 hover:bg-slate-800 text-white font-black rounded-xl text-xs py-2 flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> ТОВАР
            </Button>
            
            <Button 
              onClick={() => setIsIntakeModalOpen(true)}
              variant="outline"
              className="border-2 border-emerald-200 text-emerald-800 hover:bg-emerald-50 bg-emerald-50/10 font-bold rounded-xl text-xs py-2 flex items-center justify-center gap-1.5"
            >
              <ArrowUpRight className="w-4 h-4 text-emerald-600" /> ПРИХОД
            </Button>

            <Button 
              onClick={() => setIsWriteoffModalOpen(true)}
              variant="outline"
              className="border-2 border-rose-200 text-rose-800 hover:bg-rose-50 bg-rose-50/10 font-bold rounded-xl text-xs py-2 flex items-center justify-center gap-1.5"
            >
              <ArrowDownRight className="w-4 h-4 text-rose-600" /> СПИСАНИЕ
            </Button>

            <Button 
              onClick={handleOpenRevision}
              variant="outline"
              className="border-2 border-amber-200 text-amber-800 hover:bg-amber-50 bg-amber-50/10 font-bold rounded-xl text-xs py-2 flex items-center justify-center gap-1.5 col-span-2 sm:col-span-1"
            >
              <ClipboardList className="w-4 h-4 text-amber-600" /> РЕВИЗИЯ
            </Button>
          </div>
        </div>

        {/* Category Badge Quick Filters list (horizontal scroll) */}
        <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-none font-mono">
          <Badge 
            variant="outline" 
            onClick={() => setSelectedCategory("all")}
            className={`cursor-pointer text-[10px] font-bold py-1 px-3.5 rounded-full uppercase transition-colors shrink-0 ${
              selectedCategory === "all" 
                ? "bg-slate-900 text-white border-slate-900" 
                : "bg-white text-slate-600 hover:bg-slate-50 border-slate-200"
            }`}
          >
            Все ({barItems.length})
          </Badge>
          {allCategories.map(cat => {
            const count = barItems.filter(i => i.category === cat).length;
            return (
              <Badge 
                key={cat}
                variant="outline" 
                onClick={() => setSelectedCategory(cat)}
                className={`cursor-pointer text-[10px] font-bold py-1 px-3.5 rounded-full uppercase transition-colors shrink-0 ${
                  selectedCategory === cat 
                    ? "bg-slate-900 text-white border-slate-900" 
                    : "bg-white text-slate-600 hover:bg-slate-50 border-slate-200"
                }`}
              >
                {cat} ({count})
              </Badge>
            );
          })}
        </div>

        {/* Products Table Card */}
        <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/60">
                  <TableRow className="border-b">
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3 pl-5">Товар</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3">Категория</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3 text-right">Себест.</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3 text-right">Розничная цена</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3 text-right">Наценка</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3 text-center">Остаток</TableHead>
                    <TableHead className="w-20 text-right font-bold font-mono text-[10px] uppercase text-slate-500 pr-5">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="font-mono text-xs">
                  {filteredItems.length > 0 ? (
                    filteredItems.map(item => {
                      const markup = (item.price || 0) - (item.costPrice || 0);
                      const markupPercent = item.costPrice > 0 ? Math.round((markup / item.costPrice) * 100) : 0;
                      
                      return (
                        <TableRow key={item.id} className="hover:bg-slate-50/40 border-b">
                          {/* Name */}
                          <TableCell className="font-black text-slate-900 py-3.5 pl-5">
                            <div className="flex flex-col">
                              <span className="text-sm font-black">{item.name}</span>
                              {item.trackStock && item.quantity <= 5 && (
                                <span className="text-[9px] text-rose-500 font-bold uppercase flex items-center gap-1 mt-0.5">
                                  <AlertTriangle className="w-3 h-3" /> Заканчивается!
                                </span>
                              )}
                            </div>
                          </TableCell>

                          {/* Category */}
                          <TableCell className="py-3.5">
                            <Badge variant="outline" className="bg-slate-50 text-slate-600 border-slate-200 text-[9px] font-bold py-0.5 px-2 rounded-lg">
                              {item.category || "Без категории"}
                            </Badge>
                          </TableCell>

                          {/* Cost Price */}
                          <TableCell className="py-3.5 text-right font-bold text-slate-500">
                            {item.costPrice ? `${item.costPrice.toLocaleString()} ${clubSettings.currency}` : "—"}
                          </TableCell>

                          {/* Sale Price */}
                          <TableCell className="py-3.5 text-right font-black text-slate-950 text-sm">
                            {item.price.toLocaleString()} {clubSettings.currency}
                          </TableCell>

                          {/* Markup markupPercent */}
                          <TableCell className="py-3.5 text-right text-emerald-600 font-semibold">
                            <div className="flex flex-col items-end">
                              <span>+{markup.toLocaleString()} {clubSettings.currency}</span>
                              {markupPercent > 0 && (
                                <span className="text-[9px] text-slate-400 font-bold">({markupPercent}%)</span>
                              )}
                            </div>
                          </TableCell>

                          {/* Quantity Stock */}
                          <TableCell className="py-3.5 text-center">
                            {item.trackStock ? (
                              <Badge 
                                variant="outline" 
                                className={`text-[11px] font-black py-1 px-2.5 rounded-lg border-2 ${
                                  item.quantity <= 5 
                                    ? "bg-rose-50 text-rose-600 border-rose-200" 
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                }`}
                              >
                                {item.quantity} шт
                              </Badge>
                            ) : (
                              <span className="text-slate-400 text-base font-black" title="Безлимитный остаток">∞</span>
                            )}
                          </TableCell>

                          {/* Actions */}
                          <TableCell className="py-3.5 text-right pr-5">
                            <div className="flex items-center justify-end gap-1">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => setEditingItem(item)}
                                className="text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => handleDeleteBarItem(item)}
                                className="text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Package className="w-8 h-8 text-slate-300" />
                          <span>Товары не найдены. Измените поисковые фильтры или добавьте первый товар.</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* DIALOG: Add Bar Item */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-500" /> Добавить товар
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
              Создание новой записи в складском каталоге
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1">
              <Label className="text-slate-400 font-bold uppercase tracking-wider">Наименование товара</Label>
              <Input 
                placeholder="Напр: Coca-Cola 0.5L"
                value={newBarItem.name}
                onChange={e => setNewBarItem({...newBarItem, name: e.target.value})}
                className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-slate-400 font-bold uppercase tracking-wider font-mono">Категория</Label>
              <Select 
                value={newBarItem.category} 
                onValueChange={val => setNewBarItem({...newBarItem, category: val})}
              >
                <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg">
                  <SelectValue placeholder="Выберите категорию">
                    {newBarItem.category === "custom" ? "+ Своя категория..." : (newBarItem.category || "Выберите категорию")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-slate-950 border-slate-800 text-white font-mono text-xs">
                  {PRESET_CATEGORIES.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                  <SelectItem value="custom">+ Своя категория...</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newBarItem.category === "custom" && (
              <div className="space-y-1 animate-in fade-in duration-200">
                <Label className="text-slate-400 font-bold uppercase tracking-wider">Название новой категории</Label>
                <Input 
                  placeholder="Напр: Коктейли"
                  value={newBarItem.customCategory}
                  onChange={e => setNewBarItem({...newBarItem, customCategory: e.target.value})}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-emerald-500"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label className="text-slate-400 font-bold uppercase tracking-wider">Цена продажи ({clubSettings.currency})</Label>
                <Input 
                  type="number"
                  placeholder="0"
                  value={newBarItem.price || ""}
                  onChange={e => setNewBarItem({...newBarItem, price: Number(e.target.value)})}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-slate-400 font-bold uppercase tracking-wider">Себестоимость ({clubSettings.currency})</Label>
                <Input 
                  type="number"
                  placeholder="0"
                  value={newBarItem.costPrice || ""}
                  onChange={e => setNewBarItem({...newBarItem, costPrice: Number(e.target.value)})}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-slate-900 border border-slate-800 rounded-xl">
              <div className="space-y-0.5">
                <Label className="text-white font-bold uppercase tracking-wider block">Контролировать склад</Label>
                <span className="text-[9px] text-slate-500 block">Вести учет остатков количества</span>
              </div>
              <Switch 
                checked={newBarItem.trackStock}
                onCheckedChange={checked => setNewBarItem({...newBarItem, trackStock: checked})}
              />
            </div>

            {newBarItem.trackStock && (
              <div className="space-y-1 animate-in slide-in-from-top-2 duration-200">
                <Label className="text-slate-400 font-bold uppercase tracking-wider">Начальный остаток (шт.)</Label>
                <Input 
                  type="number"
                  placeholder="0"
                  value={newBarItem.quantity || ""}
                  onChange={e => setNewBarItem({...newBarItem, quantity: Number(e.target.value)})}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-emerald-500"
                />
              </div>
            )}
          </div>

          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setIsAddModalOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleAddBarItem}
              className="bg-emerald-600 text-white hover:bg-emerald-700 font-bold"
            >
              СОЗДАТЬ ТОВАР
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG: Edit Bar Item */}
      <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
              <Edit className="w-5 h-5 text-blue-500" /> Редактировать товар
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
              Изменение параметров и остатков товара
            </DialogDescription>
          </DialogHeader>

          {editingItem && (
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label className="text-slate-400 font-bold uppercase tracking-wider">Наименование товара</Label>
                <Input 
                  value={editingItem.name}
                  onChange={e => setEditingItem({...editingItem, name: e.target.value})}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-blue-500"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-slate-400 font-bold uppercase tracking-wider">Категория</Label>
                <Select 
                  value={editingItem.category || "Другое"} 
                  onValueChange={val => setEditingItem({...editingItem, category: val})}
                >
                  <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg">
                    <SelectValue placeholder="Категория">
                      {editingItem.category === "Новая категория" ? "+ Добавить новую категорию..." : (editingItem.category || "Категория")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="bg-slate-950 border-slate-800 text-white font-mono text-xs">
                    {allCategories.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                    <SelectItem value="Новая категория">+ Добавить новую категорию...</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {editingItem.category === "Новая категория" && (
                <div className="space-y-1 animate-in fade-in">
                  <Label className="text-slate-400 font-bold uppercase tracking-wider">Новая категория</Label>
                  <Input 
                    placeholder="Название категории"
                    onChange={e => setEditingItem({...editingItem, category: e.target.value})}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold uppercase tracking-wider">Цена продажи ({clubSettings.currency})</Label>
                  <Input 
                    type="number"
                    value={editingItem.price || ""}
                    onChange={e => setEditingItem({...editingItem, price: Number(e.target.value)})}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold uppercase tracking-wider">Себестоимость ({clubSettings.currency})</Label>
                  <Input 
                    type="number"
                    value={editingItem.costPrice || ""}
                    onChange={e => setEditingItem({...editingItem, costPrice: Number(e.target.value)})}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-3.5 bg-slate-900 border border-slate-800 rounded-xl">
                <div className="space-y-0.5">
                  <Label className="text-white font-bold uppercase tracking-wider block">Контролировать остатки</Label>
                  <span className="text-[9px] text-slate-500 block">Вести учет остатков количества</span>
                </div>
                <Switch 
                  checked={editingItem.trackStock}
                  onCheckedChange={checked => setEditingItem({...editingItem, trackStock: checked})}
                />
              </div>

              {editingItem.trackStock && (
                <div className="space-y-1 animate-in slide-in-from-top-2 duration-200">
                  <Label className="text-slate-400 font-bold uppercase tracking-wider">Текущий остаток (шт.)</Label>
                  <Input 
                    type="number"
                    value={editingItem.quantity || 0}
                    onChange={e => setEditingItem({...editingItem, quantity: Number(e.target.value)})}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-blue-500"
                  />
                </div>
              )}
            </div>
          )}

          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setEditingItem(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleUpdateBarItem}
              className="bg-blue-600 text-white hover:bg-blue-700 font-bold"
            >
              СОХРАНИТЬ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG: Stock Intake (Внести товар) */}
      <Dialog open={isIntakeModalOpen} onOpenChange={setIsIntakeModalOpen}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-emerald-500 uppercase flex items-center gap-2">
              <ArrowUpRight className="w-5 h-5" /> Поступление товара (Приход)
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
              Увеличение складских запасов при получении новой партии
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1">
              <Label className="text-slate-400 font-bold uppercase tracking-wider">Выберите товар</Label>
              <Select value={intakeItemId} onValueChange={setIntakeItemId}>
                <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg">
                  <SelectValue placeholder="Нажмите для выбора товара">
                    {barItems.find(i => i.id === intakeItemId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-slate-950 border-slate-800 text-white font-mono text-xs max-h-60">
                  {barItems.map(item => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name} {item.trackStock ? `(сейчас: ${item.quantity} шт)` : "(остаток не ограничен)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-slate-400 font-bold uppercase tracking-wider">Количество для добавления (шт.)</Label>
              <Input 
                type="number"
                placeholder="0"
                value={intakeQty || ""}
                onChange={e => setIntakeQty(Math.max(0, Number(e.target.value)))}
                className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-emerald-500 text-lg font-black font-mono text-center py-5"
              />
            </div>
          </div>

          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setIsIntakeModalOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleStockIntake}
              className="bg-emerald-600 text-white hover:bg-emerald-700 font-bold"
            >
              ПРИНЯТЬ ТОВАР
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG: Stock Write-off (Списать товар) */}
      <Dialog open={isWriteoffModalOpen} onOpenChange={setIsWriteoffModalOpen}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-rose-500 uppercase flex items-center gap-2">
              <ArrowDownRight className="w-5 h-5" /> Списание товара со склада
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
              Снижение остатка по причинам пролива, боя, просрочки или подарков
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1">
              <Label className="text-slate-400 font-bold uppercase tracking-wider">Выберите товар</Label>
              <Select value={writeoffItemId} onValueChange={writeoffItemId => {
                setWriteoffItemId(writeoffItemId);
                const item = barItems.find(i => i.id === writeoffItemId);
                if (item && !item.trackStock) {
                  toast.error("Этот товар не отслеживает остатки!");
                }
              }}>
                <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg">
                  <SelectValue placeholder="Нажмите для выбора товара">
                    {barItems.find(i => i.id === writeoffItemId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-slate-950 border-slate-800 text-white font-mono text-xs max-h-60">
                  {barItems.filter(i => i.trackStock).map(item => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name} (остаток: {item.quantity} шт)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-slate-400 font-bold uppercase tracking-wider">Количество для списания (шт.)</Label>
              <Input 
                type="number"
                placeholder="0"
                value={writeoffQty || ""}
                onChange={e => setWriteoffQty(Math.max(0, Number(e.target.value)))}
                className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-rose-500 text-lg font-black font-mono text-center py-5 text-rose-500"
              />
            </div>

            <div className="space-y-1 font-mono">
              <Label className="text-slate-400 font-bold uppercase tracking-wider">Причина списания</Label>
              <Select value={writeoffReason} onValueChange={setWriteoffReason}>
                <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg">
                  <SelectValue placeholder="Выберите причину">
                    {writeoffReason === "Другое" ? "Другая причина..." : (writeoffReason || "Выберите причину")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-slate-950 border-slate-800 text-white font-mono text-xs">
                  <SelectItem value="Истек срок годности">Истек срок годности</SelectItem>
                  <SelectItem value="Бой посуды / Пролив">Бой посуды / Пролив</SelectItem>
                  <SelectItem value="Угощение клиента / Реклама">Угощение клиента / Реклама</SelectItem>
                  <SelectItem value="Обнаружен брак">Обнаружен брак</SelectItem>
                  <SelectItem value="Другое">Другая причина...</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {writeoffReason === "Другое" && (
              <div className="space-y-1 animate-in fade-in duration-200">
                <Label className="text-slate-400 font-bold uppercase tracking-wider">Своя причина</Label>
                <Input 
                  placeholder="Опишите причину списания..."
                  value={customWriteoffReason}
                  onChange={e => setCustomWriteoffReason(e.target.value)}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg"
                />
              </div>
            )}
          </div>

          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setIsWriteoffModalOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleStockWriteoff}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
            >
              СПИСАТЬ ТОВАР
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG: Conduct Revision (Провести ревизию) */}
      <Dialog open={isRevisionModalOpen} onOpenChange={setIsRevisionModalOpen}>
        <DialogContent className="sm:max-w-2xl bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs max-h-[90vh] flex flex-col">
          <DialogHeader className="border-b border-slate-900 pb-4 shrink-0">
            <DialogTitle className="text-lg font-black tracking-tight text-amber-500 uppercase flex items-center gap-2">
              <ClipboardList className="w-5 h-5 animate-pulse" /> Полная инвентаризация / Ревизия
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
              Проверьте фактический остаток бара и внесите расхождения
            </DialogDescription>
          </DialogHeader>

          {/* Table Container scrollable */}
          <div className="flex-1 overflow-y-auto py-4 -mx-6 px-6">
            <Table>
              <TableHeader className="bg-slate-900 text-[10px] uppercase font-bold sticky top-0 z-10">
                <TableRow className="border-b border-slate-800">
                  <TableHead className="text-slate-400 py-2.5">Товар</TableHead>
                  <TableHead className="text-slate-400 py-2.5">Категория</TableHead>
                  <TableHead className="text-slate-400 py-2.5 text-center w-28">По базе</TableHead>
                  <TableHead className="text-slate-400 py-2.5 text-center w-32">Фактически</TableHead>
                  <TableHead className="text-slate-400 py-2.5 text-right w-24">Разница</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {barItems.filter(i => i.trackStock).map(item => {
                  const dbQty = item.quantity || 0;
                  const factQty = revisionAmounts[item.id] !== undefined ? revisionAmounts[item.id] : dbQty;
                  const diff = factQty - dbQty;

                  return (
                    <TableRow key={item.id} className="border-b border-slate-900 hover:bg-slate-900/30">
                      <TableCell className="font-bold py-3 text-neutral-200 text-xs">
                        {item.name}
                      </TableCell>
                      
                      <TableCell className="py-3">
                        <span className="text-[9px] text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                          {item.category || "Без кат."}
                        </span>
                      </TableCell>

                      <TableCell className="py-3 text-center text-sm font-bold text-slate-400">
                        {dbQty} шт
                      </TableCell>

                      <TableCell className="py-3 text-center">
                        <Input 
                          type="number"
                          className="h-8 w-24 mx-auto text-center rounded-md border bg-slate-900 border-slate-800 text-white text-xs font-black font-mono focus:border-amber-500"
                          value={factQty}
                          onChange={e => {
                            const val = e.target.value === "" ? 0 : Number(e.target.value);
                            setRevisionAmounts(prev => ({
                              ...prev,
                              [item.id]: val
                            }));
                          }}
                        />
                      </TableCell>

                      <TableCell className="py-3 text-right">
                        {diff === 0 ? (
                          <span className="text-emerald-500 font-bold">ОК (0)</span>
                        ) : diff > 0 ? (
                          <span className="text-emerald-400 font-bold font-mono">+{diff} шт</span>
                        ) : (
                          <span className="text-rose-500 font-bold font-mono">{diff} шт</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2 shrink-0">
            <Button 
              variant="ghost" 
              onClick={() => setIsRevisionModalOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleApplyRevision}
              className="bg-amber-500 text-slate-950 hover:bg-amber-600 font-bold flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" /> ЗАФИКСИРОВАТЬ РЕВИЗИЮ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
