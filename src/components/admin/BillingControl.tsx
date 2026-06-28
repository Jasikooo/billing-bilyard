import React, { useState } from "react";
import { 
  Plus, 
  Trash2, 
  Edit, 
  Check, 
  Settings as SettingsIcon, 
  ShieldCheck, 
  DollarSign, 
  Percent, 
  Clock, 
  Tag, 
  Layers, 
  Calendar, 
  Info, 
  HelpCircle, 
  Save, 
  X,
  Lock,
  KeyRound,
  Coins
} from "lucide-react";
import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  setDoc
} from "firebase/firestore";
import { db } from "../../firebase";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter,
} from "@/components/ui/dialog";

interface Tariff {
  id: string;
  name: string;
  pricePerHour: number;
  groupId: string | null;
  startHour: number;
  endHour: number;
}

interface Package {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
  groupId: string | null;
}

interface Group {
  id: string;
  name: string;
}

interface ClubSettings {
  currency: string;
  serviceCommission: number;
  adminPassword?: string;
  packages: Package[];
}

interface BillingControlProps {
  tariffs: Tariff[];
  clubSettings: ClubSettings;
  hostGroups: Group[];
}

export const BillingControl: React.FC<BillingControlProps> = ({ 
  tariffs, 
  clubSettings, 
  hostGroups 
}) => {
  // Local states for creations
  const [newTariffName, setNewTariffName] = useState("");
  const [newTariffPrice, setNewTariffPrice] = useState<number | "">("");
  const [newTariffGroupId, setNewTariffGroupId] = useState<string>("all");
  const [newTariffStartHour, setNewTariffStartHour] = useState<number>(0);
  const [newTariffEndHour, setNewTariffEndHour] = useState<number>(23);

  const [newPackageName, setNewPackageName] = useState("");
  const [newPackagePrice, setNewPackagePrice] = useState<number | "">("");
  const [newPackageDuration, setNewPackageDuration] = useState<number | "">(60);
  const [newPackageGroupId, setNewPackageGroupId] = useState<string>("all");

  // Local state for password change (prevent automatic DB update on every keystroke)
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [currencyInput, setCurrencyInput] = useState(clubSettings.currency || "KZT");
  const [commissionInput, setCommissionInput] = useState<number>(clubSettings.serviceCommission || 0);

  // Edit Modals
  const [editingTariff, setEditingTariff] = useState<Tariff | null>(null);
  const [editingPackage, setEditingPackage] = useState<Package | null>(null);

  // Delete confirmations
  const [deletingTariffId, setDeletingTariffId] = useState<string | null>(null);
  const [deletingPackageId, setDeletingPackageId] = useState<string | null>(null);

  const currency = clubSettings.currency || "KZT";

  // General settings update helper
  const handleSaveGeneralSettings = async () => {
    try {
      const updates: any = {
        currency: currencyInput.trim().toUpperCase(),
        serviceCommission: Number(commissionInput) || 0,
      };
      
      if (adminPasswordInput.trim().length >= 3) {
        updates.adminPassword = adminPasswordInput.trim();
      }

      await updateDoc(doc(db, "settings", "club"), updates);
      toast.success("Общие настройки успешно сохранены");
      setAdminPasswordInput(""); // clear pass input
    } catch (err) {
      console.error(err);
      // Fallback if doc doesn't exist yet
      try {
        const updates: any = {
          currency: currencyInput.trim().toUpperCase(),
          serviceCommission: Number(commissionInput) || 0,
          packages: clubSettings.packages || []
        };
        if (adminPasswordInput.trim().length >= 3) {
          updates.adminPassword = adminPasswordInput.trim();
        }
        await setDoc(doc(db, "settings", "club"), updates);
        toast.success("Общие настройки успешно сохранены");
        setAdminPasswordInput("");
      } catch (e2) {
        toast.error("Не удалось сохранить настройки");
      }
    }
  };

  // Tariff CRUD
  const handleAddTariff = async () => {
    if (!newTariffName.trim()) {
      toast.error("Введите название тарифа");
      return;
    }
    if (newTariffPrice === "" || Number(newTariffPrice) < 0) {
      toast.error("Введите корректную цену за час");
      return;
    }
    if (newTariffStartHour < 0 || newTariffStartHour > 23 || newTariffEndHour < 0 || newTariffEndHour > 23) {
      toast.error("Интервал времени должен быть от 0 до 23 часов");
      return;
    }

    const tData: Omit<Tariff, "id"> = {
      name: newTariffName.trim(),
      pricePerHour: Number(newTariffPrice),
      groupId: newTariffGroupId === "all" ? "" : newTariffGroupId,
      startHour: newTariffStartHour,
      endHour: newTariffEndHour
    };

    try {
      await addDoc(collection(db, "tariffs"), tData);
      toast.success(`Тариф "${tData.name}" успешно создан`);
      // Reset
      setNewTariffName("");
      setNewTariffPrice("");
      setNewTariffGroupId("all");
      setNewTariffStartHour(0);
      setNewTariffEndHour(23);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при создании тарифа");
    }
  };

  const handleUpdateTariff = async () => {
    if (!editingTariff) return;
    if (!editingTariff.name.trim()) {
      toast.error("Название не может быть пустым");
      return;
    }
    if (editingTariff.pricePerHour < 0) {
      toast.error("Цена не может быть отрицательной");
      return;
    }

    try {
      const { id, ...data } = editingTariff;
      await updateDoc(doc(db, "tariffs", id), {
        ...data,
        groupId: data.groupId === "all" ? "" : data.groupId
      });
      toast.success("Тариф успешно обновлен");
      setEditingTariff(null);
    } catch (e) {
      console.error(e);
      toast.error("Не удалось обновить тариф");
    }
  };

  const handleDeleteTariff = async () => {
    if (!deletingTariffId) return;
    try {
      await deleteDoc(doc(db, "tariffs", deletingTariffId));
      toast.success("Тариф успешно удален");
      setDeletingTariffId(null);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при удалении тарифа");
    }
  };

  // Package CRUD
  const handleAddPackage = async () => {
    if (!newPackageName.trim()) {
      toast.error("Введите название пакетного предложения");
      return;
    }
    if (newPackagePrice === "" || Number(newPackagePrice) < 0) {
      toast.error("Укажите цену пакета");
      return;
    }
    if (newPackageDuration === "" || Number(newPackageDuration) <= 0) {
      toast.error("Укажите корректную длительность в минутах");
      return;
    }

    const newPkg: Package = {
      id: Math.random().toString(36).substring(2, 11),
      name: newPackageName.trim(),
      price: Number(newPackagePrice),
      durationMinutes: Number(newPackageDuration),
      groupId: newPackageGroupId === "all" ? null : newPackageGroupId
    };

    const updatedPackages = [...(clubSettings.packages || []), newPkg];

    try {
      await updateDoc(doc(db, "settings", "club"), { packages: updatedPackages });
      toast.success(`Пакет "${newPkg.name}" успешно создан`);
      // Reset
      setNewPackageName("");
      setNewPackagePrice("");
      setNewPackageDuration(60);
      setNewPackageGroupId("all");
    } catch (e) {
      try {
        await setDoc(doc(db, "settings", "club"), { 
          currency: clubSettings.currency || "KZT", 
          serviceCommission: clubSettings.serviceCommission || 0,
          packages: updatedPackages 
        });
        toast.success(`Пакет "${newPkg.name}" успешно создан`);
        setNewPackageName("");
        setNewPackagePrice("");
        setNewPackageDuration(60);
        setNewPackageGroupId("all");
      } catch (err) {
        console.error(err);
        toast.error("Не удалось создать пакет");
      }
    }
  };

  const handleUpdatePackage = async () => {
    if (!editingPackage) return;
    if (!editingPackage.name.trim()) {
      toast.error("Название не может быть пустым");
      return;
    }
    if (editingPackage.price < 0) {
      toast.error("Цена не может быть отрицательной");
      return;
    }

    const updatedPackages = (clubSettings.packages || []).map(p => 
      p.id === editingPackage.id ? {
        ...editingPackage,
        groupId: editingPackage.groupId === "all" ? null : editingPackage.groupId
      } : p
    );

    try {
      await updateDoc(doc(db, "settings", "club"), { packages: updatedPackages });
      toast.success("Пакетное предложение обновлено");
      setEditingPackage(null);
    } catch (e) {
      console.error(e);
      toast.error("Не удалось обновить пакет");
    }
  };

  const handleDeletePackage = async () => {
    if (!deletingPackageId) return;
    const updatedPackages = (clubSettings.packages || []).filter(p => p.id !== deletingPackageId);
    try {
      await updateDoc(doc(db, "settings", "club"), { packages: updatedPackages });
      toast.success("Пакет успешно удален");
      setDeletingPackageId(null);
    } catch (e) {
      console.error(e);
      toast.error("Не удалось удалить пакет");
    }
  };

  // Build hours array
  const hoursArray = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="space-y-6">
      {/* Visual Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl text-white shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500">
            <Coins className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-xl font-black tracking-tight uppercase">Биллинг и тарифная сетка</h2>
            <p className="text-[10px] font-mono font-bold text-amber-500 uppercase tracking-wider">Управление финансовыми параметрами, поминутными тарифами и пакетами</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT COLUMN: Creation & General Settings */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* 1. GENERAL SETTINGS CARD */}
          <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <CardTitle className="text-sm font-black text-slate-900 flex items-center gap-2">
                <SettingsIcon className="w-4 h-4 text-slate-500" />
                ОБЩИЕ ПАРАМЕТРЫ КЛУБА
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4 font-mono text-xs">
              {/* Currency field */}
              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5" /> Валюта системы
                </Label>
                <Input 
                  placeholder="KZT" 
                  value={currencyInput}
                  onChange={e => setCurrencyInput(e.target.value)}
                  className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                />
              </div>

              {/* Service commission field */}
              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider flex items-center gap-1">
                  <Percent className="w-3.5 h-3.5" /> Обслуживание к чеку (%)
                </Label>
                <Input 
                  type="number"
                  min="0"
                  max="100"
                  value={commissionInput}
                  onChange={e => setCommissionInput(Number(e.target.value))}
                  className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                />
              </div>

              {/* Admin password change field */}
              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> Пароль администратора
                </Label>
                <Input 
                  type="password"
                  placeholder="Новый PIN/Пароль" 
                  value={adminPasswordInput}
                  onChange={e => setAdminPasswordInput(e.target.value)}
                  className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                />
                <span className="text-[9px] text-slate-400 font-bold block mt-1 leading-normal">
                  * Оставьте пустым, чтобы не менять. Минимум 3 символа.
                </span>
              </div>

              <Button 
                onClick={handleSaveGeneralSettings}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black rounded-xl text-xs py-2.5 mt-2 flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" /> СОХРАНИТЬ ПАРАМЕТРЫ
              </Button>
            </CardContent>
          </Card>

          {/* 2. CREATE TARIFF CARD */}
          <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <CardTitle className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Tag className="w-4 h-4 text-blue-500" />
                СОЗДАТЬ ТАРИФ (ПОМИНУТНО)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4 font-mono text-xs">
              
              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Название тарифа</Label>
                <Input 
                  placeholder="Напр: Дневной VIP" 
                  value={newTariffName}
                  onChange={e => setNewTariffName(e.target.value)}
                  className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Цена ({currency}/час)</Label>
                  <Input 
                    type="number" 
                    placeholder="2500" 
                    value={newTariffPrice}
                    onChange={e => setNewTariffPrice(e.target.value === "" ? "" : Number(e.target.value))}
                    className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Группа столов</Label>
                  <Select value={newTariffGroupId} onValueChange={setNewTariffGroupId}>
                    <SelectTrigger className="rounded-xl border-2 font-bold bg-slate-50/50 h-9">
                      <SelectValue placeholder="Все столы">
                        {newTariffGroupId === "all" ? "Все столы (Общий)" : (hostGroups.find(g => g.id === newTariffGroupId)?.name || "Все столы (Общий)")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="rounded-xl font-mono text-xs">
                      <SelectItem value="all">Все столы (Общий)</SelectItem>
                      {hostGroups.map(g => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Dynamic hours layout */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Начало действия</Label>
                  <Select value={String(newTariffStartHour)} onValueChange={v => setNewTariffStartHour(Number(v))}>
                    <SelectTrigger className="rounded-xl border-2 font-bold bg-slate-50/50 h-9">
                      <SelectValue>
                        {String(newTariffStartHour).padStart(2, "0")}:00
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="rounded-xl font-mono text-xs max-h-48 overflow-y-auto">
                      {hoursArray.map(h => (
                        <SelectItem key={h} value={String(h)}>
                          {String(h).padStart(2, "0")}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Конец действия</Label>
                  <Select value={String(newTariffEndHour)} onValueChange={v => setNewTariffEndHour(Number(v))}>
                    <SelectTrigger className="rounded-xl border-2 font-bold bg-slate-50/50 h-9">
                      <SelectValue>
                        {String(newTariffEndHour).padStart(2, "0")}:00
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="rounded-xl font-mono text-xs max-h-48 overflow-y-auto">
                      {hoursArray.map(h => (
                        <SelectItem key={h} value={String(h)}>
                          {String(h).padStart(2, "0")}:00
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button 
                onClick={handleAddTariff}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl text-xs py-2.5 mt-2 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> СОЗДАТЬ ТАРИФ
              </Button>
            </CardContent>
          </Card>

          {/* 3. CREATE PACKAGE CARD */}
          <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <CardTitle className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-500" />
                СОЗДАТЬ ПАКЕТ (ФИКС. ВРЕМЯ)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4 font-mono text-xs">
              
              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Название пакета</Label>
                <Input 
                  placeholder="Напр: 3 часа игры" 
                  value={newPackageName}
                  onChange={e => setNewPackageName(e.target.value)}
                  className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Цена пакета ({currency})</Label>
                  <Input 
                    type="number" 
                    placeholder="5000" 
                    value={newPackagePrice}
                    onChange={e => setNewPackagePrice(e.target.value === "" ? "" : Number(e.target.value))}
                    className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Время (мин)</Label>
                  <Input 
                    type="number" 
                    placeholder="180" 
                    value={newPackageDuration}
                    onChange={e => setNewPackageDuration(e.target.value === "" ? "" : Number(e.target.value))}
                    className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Применимо к группе столов</Label>
                <Select value={newPackageGroupId} onValueChange={setNewPackageGroupId}>
                  <SelectTrigger className="rounded-xl border-2 font-bold bg-slate-50/50 h-9">
                    <SelectValue placeholder="Все столы">
                      {newPackageGroupId === "all" ? "Все столы (Общий)" : (hostGroups.find(g => g.id === newPackageGroupId)?.name || "Все столы (Общий)")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl font-mono text-xs">
                    <SelectItem value="all">Все столы (Общий)</SelectItem>
                    {hostGroups.map(g => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button 
                onClick={handleAddPackage}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs py-2.5 mt-2 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> СОЗДАТЬ ПАКЕТ
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Lists of Tariffs and Packages */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* TARIFFS LIST CARD */}
          <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4 flex flex-col sm:flex-row justify-between sm:items-center gap-2">
              <div>
                <CardTitle className="text-base font-black text-slate-950 uppercase">Список поминутных тарифов</CardTitle>
                <CardDescription className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                  Поминутная сетка стоимости, определяющая расчет по времени на столах
                </CardDescription>
              </div>
              <Badge className="bg-blue-100 hover:bg-blue-100 text-blue-800 font-mono text-[9px] font-bold border-2 border-blue-200 uppercase tracking-wider h-fit py-1 px-2.5 self-start sm:self-auto rounded-xl">
                {tariffs.length} тарифов
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="border-b">
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500">Название</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500">Группа столов</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500">Период действия</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500">Стоимость</TableHead>
                    <TableHead className="w-20 text-right font-bold font-mono text-[10px] uppercase text-slate-500 pr-4">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="font-mono text-xs">
                  {tariffs.length > 0 ? (
                    tariffs.map(t => {
                      const groupObj = hostGroups.find(g => g.id === t.groupId);
                      return (
                        <TableRow key={t.id} className="hover:bg-slate-50/30 border-b">
                          <TableCell className="font-bold text-slate-900 py-3.5">{t.name}</TableCell>
                          <TableCell className="py-3.5">
                            {groupObj ? (
                              <Badge className="bg-amber-100 text-amber-800 border-2 border-amber-200 text-[10px] font-bold py-0.5 px-2 rounded-lg">
                                {groupObj.name}
                              </Badge>
                            ) : (
                              <Badge className="bg-slate-100 text-slate-600 border-2 border-slate-200 text-[10px] font-bold py-0.5 px-2 rounded-lg">
                                Все столы
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="py-3.5 text-slate-500 font-bold">
                            {String(t.startHour).padStart(2, "0")}:00 – {String(t.endHour).padStart(2, "0")}:00
                          </TableCell>
                          <TableCell className="font-black text-slate-900 py-3.5 text-sm">
                            {t.pricePerHour} {currency}/ч
                          </TableCell>
                          <TableCell className="py-3.5 text-right pr-4">
                            <div className="flex items-center justify-end gap-1">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => setEditingTariff(t)}
                                className="text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => setDeletingTariffId(t.id)}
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
                      <TableCell colSpan={5} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Tag className="w-8 h-8 text-slate-300" />
                          <span>Поминутные тарифы отсутствуют. Создайте тариф слева.</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* PACKAGES LIST CARD */}
          <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4 flex flex-col sm:flex-row justify-between sm:items-center gap-2">
              <div>
                <CardTitle className="text-base font-black text-slate-950 uppercase">Список пакетных предложений</CardTitle>
                <CardDescription className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                  Пакеты с фиксированной длительностью и единой предоплаченной стоимостью
                </CardDescription>
              </div>
              <Badge className="bg-emerald-100 hover:bg-emerald-100 text-emerald-800 font-mono text-[9px] font-bold border-2 border-emerald-200 uppercase tracking-wider h-fit py-1 px-2.5 self-start sm:self-auto rounded-xl">
                {(clubSettings.packages || []).length} пакетов
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="border-b">
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500">Название</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500">Группа столов</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500">Длительность</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500">Цена</TableHead>
                    <TableHead className="w-20 text-right font-bold font-mono text-[10px] uppercase text-slate-500 pr-4">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="font-mono text-xs">
                  {(clubSettings.packages || []).length > 0 ? (
                    clubSettings.packages.map(pkg => {
                      const groupObj = hostGroups.find(g => g.id === pkg.groupId);
                      return (
                        <TableRow key={pkg.id} className="hover:bg-slate-50/30 border-b">
                          <TableCell className="font-bold text-slate-900 py-3.5">{pkg.name}</TableCell>
                          <TableCell className="py-3.5">
                            {groupObj ? (
                              <Badge className="bg-amber-100 text-amber-800 border-2 border-amber-200 text-[10px] font-bold py-0.5 px-2 rounded-lg">
                                {groupObj.name}
                              </Badge>
                            ) : (
                              <Badge className="bg-slate-100 text-slate-600 border-2 border-slate-200 text-[10px] font-bold py-0.5 px-2 rounded-lg">
                                Все столы
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="py-3.5 text-slate-500 font-bold">
                            {pkg.durationMinutes} мин ({Math.round(pkg.durationMinutes / 60 * 10) / 10} ч)
                          </TableCell>
                          <TableCell className="font-black text-slate-900 py-3.5 text-sm">
                            {pkg.price} {currency}
                          </TableCell>
                          <TableCell className="py-3.5 text-right pr-4">
                            <div className="flex items-center justify-end gap-1">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => setEditingPackage(pkg)}
                                className="text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => setDeletingPackageId(pkg.id)}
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
                      <TableCell colSpan={5} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Clock className="w-8 h-8 text-slate-300" />
                          <span>Пакетные предложения отсутствуют. Создайте пакет слева.</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Info Notice about settings */}
      <div className="bg-slate-50 border-2 border-slate-100 p-5 rounded-3xl flex items-start gap-4">
        <div className="p-2 bg-slate-200 text-slate-700 rounded-xl mt-0.5 animate-bounce">
          <Info className="w-5 h-5" />
        </div>
        <div className="space-y-1 font-mono text-xs">
          <h4 className="font-black text-slate-900 uppercase">ОСОБЕННОСТИ НАСТРОЙКИ СЕТКИ ТАРИФОВ</h4>
          <p className="text-slate-500 leading-relaxed text-[11px]">
            Система автоматически выбирает тариф на основе текущего времени суток. Если у вас пересекаются несколько тарифов, приоритет отдается более узкому временному окну или специальной группе столов. Для безупречной работы рекомендуется исключить наложения интервалов времени внутри одной группы столов.
          </p>
        </div>
      </div>

      {/* DIALOG MODAL: Edit Tariff */}
      <Dialog open={!!editingTariff} onOpenChange={(open) => !open && setEditingTariff(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
              <Edit className="w-5 h-5 text-amber-500" /> Редактировать тариф
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
              Изменение параметров стоимости поминутной тарификации
            </DialogDescription>
          </DialogHeader>
          
          {editingTariff && (
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label className="text-slate-400 font-bold block uppercase tracking-wider">Название тарифа</Label>
                <Input 
                  value={editingTariff.name}
                  onChange={e => setEditingTariff({...editingTariff, name: e.target.value})}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold block uppercase tracking-wider">Цена ({currency}/ч)</Label>
                  <Input 
                    type="number"
                    value={editingTariff.pricePerHour}
                    onChange={e => setEditingTariff({...editingTariff, pricePerHour: Number(e.target.value)})}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold block uppercase tracking-wider">Группа столов</Label>
                  <Select 
                    value={editingTariff.groupId || "all"} 
                    onValueChange={v => setEditingTariff({...editingTariff, groupId: v === "all" ? "" : v})}
                  >
                    <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs h-9">
                      <SelectValue placeholder="Все столы">
                        {(!editingTariff.groupId || editingTariff.groupId === "all" || editingTariff.groupId === "") ? "Все столы" : (hostGroups.find(g => g.id === editingTariff.groupId)?.name || "Все столы")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs">
                      <SelectItem value="all">Все столы</SelectItem>
                      {hostGroups.map(g => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold block uppercase tracking-wider">Час начала</Label>
                  <Select value={String(editingTariff.startHour)} onValueChange={v => setEditingTariff({...editingTariff, startHour: Number(v)})}>
                    <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs h-9">
                      <SelectValue>
                        {String(editingTariff.startHour).padStart(2, "0")}:00
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs max-h-40 overflow-y-auto">
                      {hoursArray.map(h => (
                        <SelectItem key={h} value={String(h)}>{String(h).padStart(2, "0")}:00</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold block uppercase tracking-wider">Час конца</Label>
                  <Select value={String(editingTariff.endHour)} onValueChange={v => setEditingTariff({...editingTariff, endHour: Number(v)})}>
                    <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs h-9">
                      <SelectValue>
                        {String(editingTariff.endHour).padStart(2, "0")}:00
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs max-h-40 overflow-y-auto">
                      {hoursArray.map(h => (
                        <SelectItem key={h} value={String(h)}>{String(h).padStart(2, "0")}:00</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setEditingTariff(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleUpdateTariff}
              className="bg-amber-500 text-slate-950 hover:bg-amber-600 font-bold"
            >
              СОХРАНИТЬ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG MODAL: Edit Package */}
      <Dialog open={!!editingPackage} onOpenChange={(open) => !open && setEditingPackage(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
              <Edit className="w-5 h-5 text-amber-500" /> Редактировать пакет
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
              Изменение параметров пакетного фиксированного предложения
            </DialogDescription>
          </DialogHeader>

          {editingPackage && (
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label className="text-slate-400 font-bold block uppercase tracking-wider">Название пакета</Label>
                <Input 
                  value={editingPackage.name}
                  onChange={e => setEditingPackage({...editingPackage, name: e.target.value})}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold block uppercase tracking-wider">Цена пакета ({currency})</Label>
                  <Input 
                    type="number"
                    value={editingPackage.price}
                    onChange={e => setEditingPackage({...editingPackage, price: Number(e.target.value)})}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold block uppercase tracking-wider">Длительность (мин)</Label>
                  <Input 
                    type="number"
                    value={editingPackage.durationMinutes}
                    onChange={e => setEditingPackage({...editingPackage, durationMinutes: Number(e.target.value)})}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-slate-400 font-bold block uppercase tracking-wider">Группа столов</Label>
                <Select 
                  value={editingPackage.groupId || "all"} 
                  onValueChange={v => setEditingPackage({...editingPackage, groupId: v === "all" ? null : v})}
                >
                  <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs h-9">
                    <SelectValue placeholder="Все столы">
                      {(!editingPackage.groupId || editingPackage.groupId === "all" || editingPackage.groupId === "") ? "Все столы" : (hostGroups.find(g => g.id === editingPackage.groupId)?.name || "Все столы")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs">
                    <SelectItem value="all">Все столы</SelectItem>
                    {hostGroups.map(g => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setEditingPackage(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleUpdatePackage}
              className="bg-amber-500 text-slate-950 hover:bg-amber-600 font-bold"
            >
              СОХРАНИТЬ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG MODAL: Confirm Delete Tariff */}
      <Dialog open={!!deletingTariffId} onOpenChange={(open) => !open && setDeletingTariffId(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-rose-500 uppercase">
              Подтверждение удаления тарифа
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 text-slate-300 leading-relaxed">
            Вы действительно хотите удалить выбранный тариф? Данное действие может повлиять на активные игровые сессии, рассчитываемые по этому тарифу.
          </div>
          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setDeletingTariffId(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleDeleteTariff}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
            >
              УДАЛИТЬ ТАРИФ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG MODAL: Confirm Delete Package */}
      <Dialog open={!!deletingPackageId} onOpenChange={(open) => !open && setDeletingPackageId(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-rose-500 uppercase">
              Подтверждение удаления пакета
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 text-slate-300 leading-relaxed">
            Вы действительно хотите удалить выбранное пакетное предложение?
          </div>
          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setDeletingPackageId(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleDeletePackage}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
            >
              УДАЛИТЬ ПАКЕТ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
