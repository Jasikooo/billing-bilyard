import React, { useState } from "react";
import { 
  Plus, 
  Trash2, 
  Edit, 
  Settings as SettingsIcon, 
  Info, 
  Layers, 
  Tv, 
  Power, 
  Play, 
  Square, 
  Network, 
  Cpu, 
  RefreshCw,
  Grid,
  Search,
  CheckCircle,
  HelpCircle
} from "lucide-react";
import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  setDoc,
  query,
  getDocs,
  where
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
import { cn } from "../../lib/utils";

interface TableConfig {
  ip: string;
  relay: number;
}

interface EquipmentSettings {
  tableConfigs: { [tableNumber: string]: TableConfig };
}

interface ClubPackage {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
  groupId: string | null;
}

interface ClubSettings {
  currency: string;
  serviceCommission: number;
  packages: ClubPackage[];
  equipmentSettings?: EquipmentSettings;
}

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
  sessionActive?: boolean;
}

interface HostGroup {
  id: string;
  name: string;
  description: string;
}

interface TablesControlProps {
  tables: TableData[];
  hostGroups: HostGroup[];
  clubSettings: ClubSettings;
  onTestRelay: (tableNumber: number, action: 'on' | 'off') => void;
}

export const TablesControl: React.FC<TablesControlProps> = ({
  tables,
  hostGroups,
  clubSettings,
  onTestRelay
}) => {
  // Local states for new table
  const [newTableNumber, setNewTableNumber] = useState<number | "">("");
  const [newTableGroupId, setNewTableGroupId] = useState<string>("none");
  const [newTableIp, setNewTableIp] = useState("192.168.1.5");
  const [newTableRelay, setNewTableRelay] = useState<number>(0);

  // Search/Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroupFilter, setSelectedGroupFilter] = useState("all");

  // Modals
  const [editingTable, setEditingTable] = useState<TableData | null>(null);
  const [editingTableIp, setEditingTableIp] = useState("");
  const [editingTableRelay, setEditingTableRelay] = useState<number>(0);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Delete confirmations
  const [deletingTableId, setDeletingTableId] = useState<string | null>(null);
  const [testingRelayState, setTestingRelayState] = useState<{ [tableNumber: number]: boolean }>({});

  const handleOpenEditModal = (table: TableData) => {
    setEditingTable(table);
    // Fetch relay config if exists
    const configs = clubSettings.equipmentSettings?.tableConfigs || {};
    const tableConfig = configs[table.number] || { ip: "192.168.1.5", relay: table.number - 1 };
    setEditingTableIp(tableConfig.ip);
    setEditingTableRelay(tableConfig.relay);
    setIsEditModalOpen(true);
  };

  const handleCloseEditModal = () => {
    setEditingTable(null);
    setIsEditModalOpen(false);
  };

  const handleAddTable = async () => {
    if (newTableNumber === "" || Number(newTableNumber) <= 0) {
      toast.error("Укажите корректный номер стола");
      return;
    }

    // Check if table number already exists
    const exists = tables.some(t => t.number === Number(newTableNumber));
    if (exists) {
      toast.error(`Стол №${newTableNumber} уже существует`);
      return;
    }

    const group = hostGroups.find(g => g.id === newTableGroupId);
    const tableNum = Number(newTableNumber);

    try {
      // 1. Add table to tables collection
      await addDoc(collection(db, "tables"), {
        number: tableNum,
        groupId: newTableGroupId === "none" ? null : newTableGroupId,
        groupName: group ? group.name : null,
        startTime: null,
        pausedAt: null,
        totalPausedMs: 0,
        tariffId: null,
        tariffName: null,
        pricePerHour: null
      });

      // 2. Add equipment settings
      const configs = clubSettings.equipmentSettings?.tableConfigs || {};
      const updatedConfigs = {
        ...configs,
        [tableNum]: {
          ip: newTableIp.trim() || "192.168.1.5",
          relay: Number(newTableRelay) || 0
        }
      };

      await updateDoc(doc(db, "settings", "club"), {
        "equipmentSettings.tableConfigs": updatedConfigs
      });

      toast.success(`Стол №${tableNum} успешно добавлен`);
      // Reset
      setNewTableNumber("");
      setNewTableGroupId("none");
      setNewTableIp("192.168.1.5");
      setNewTableRelay(0);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при добавлении стола");
    }
  };

  const handleUpdateTable = async () => {
    if (!editingTable) return;
    if (editingTable.number <= 0) {
      toast.error("Укажите корректный номер стола");
      return;
    }

    // Check for duplicate table number
    const duplicate = tables.some(t => t.number === editingTable.number && t.id !== editingTable.id);
    if (duplicate) {
      toast.error(`Стол с номером ${editingTable.number} уже существует`);
      return;
    }

    const group = hostGroups.find(g => g.id === editingTable.groupId);

    try {
      // 1. Update table document
      await updateDoc(doc(db, "tables", editingTable.id), {
        number: editingTable.number,
        groupId: editingTable.groupId === "none" ? null : editingTable.groupId,
        groupName: group ? group.name : null
      });

      // 2. Update hardware configuration in settings/club
      const configs = { ...(clubSettings.equipmentSettings?.tableConfigs || {}) };
      
      // If table number changed, remove the old config key
      const oldTable = tables.find(t => t.id === editingTable.id);
      if (oldTable && oldTable.number !== editingTable.number) {
        delete configs[oldTable.number];
      }

      configs[editingTable.number] = {
        ip: editingTableIp.trim() || "192.168.1.5",
        relay: Number(editingTableRelay) || 0
      };

      await updateDoc(doc(db, "settings", "club"), {
        "equipmentSettings.tableConfigs": configs
      });

      toast.success(`Стол №${editingTable.number} успешно обновлен`);
      handleCloseEditModal();
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при обновлении стола");
    }
  };

  const handleDeleteTable = async () => {
    if (!deletingTableId) return;
    const table = tables.find(t => t.id === deletingTableId);
    if (!table) return;

    try {
      // 1. Delete table document
      await deleteDoc(doc(db, "tables", deletingTableId));

      // 2. Clean up its equipment configuration
      const configs = { ...(clubSettings.equipmentSettings?.tableConfigs || {}) };
      delete configs[table.number];

      await updateDoc(doc(db, "settings", "club"), {
        "equipmentSettings.tableConfigs": configs
      });

      toast.success("Стол успешно удален");
      setDeletingTableId(null);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при удалении стола");
    }
  };

  // Trigger test relay action via props
  const handleTestRelay = (tableNumber: number, action: "on" | "off") => {
    setTestingRelayState(prev => ({ ...prev, [tableNumber]: true }));
    try {
      onTestRelay(tableNumber, action);
      toast.success(`Команда ${action.toUpperCase()} отправлена для стола №${tableNumber}`);
    } catch (e) {
      toast.error("Не удалось отправить команду реле");
    } finally {
      setTimeout(() => {
        setTestingRelayState(prev => ({ ...prev, [tableNumber]: false }));
      }, 1000);
    }
  };

  // Filter & sort tables
  const filteredTables = tables
    .filter(t => {
      const numStr = `Стол №${t.number}`.toLowerCase();
      const matchesSearch = numStr.includes(searchQuery.toLowerCase()) || String(t.number).includes(searchQuery);
      const matchesGroup = selectedGroupFilter === "all" || t.groupId === selectedGroupFilter;
      return matchesSearch && matchesGroup;
    })
    .sort((a, b) => a.number - b.number);

  return (
    <div className="space-y-6">
      {/* Tab Visual Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl text-white shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-500/10 rounded-xl text-blue-500">
            <Tv className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black tracking-tight uppercase">Управление столами клуба</h2>
            <p className="text-[10px] font-mono font-bold text-blue-400 uppercase tracking-wider">
              Настройка игровых мест, распределение по залам/группам и привязка к LAN реле питания
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT COLUMN: Add Table Form */}
        <div className="lg:col-span-1 space-y-6">
          <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <CardTitle className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-slate-500" />
                ДОБАВИТЬ НОВЫЙ СТОЛ
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4 font-mono text-xs">
              
              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Номер стола</Label>
                <Input 
                  type="number" 
                  placeholder="Номер (например: 5)" 
                  value={newTableNumber}
                  onChange={e => setNewTableNumber(e.target.value === "" ? "" : Number(e.target.value))}
                  className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Группа столов (Зал)</Label>
                <Select value={newTableGroupId} onValueChange={setNewTableGroupId}>
                  <SelectTrigger className="rounded-xl border-2 font-bold bg-slate-50/50 h-9">
                    <SelectValue placeholder="Без группы">
                      {newTableGroupId === "none" ? "Без группы" : (hostGroups.find(g => g.id === newTableGroupId)?.name || "Без группы")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl font-mono text-xs">
                    <SelectItem value="none">Без группы</SelectItem>
                    {hostGroups.map(g => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Hardware block */}
              <div className="pt-2 border-t border-dashed border-slate-200 space-y-3">
                <h4 className="text-[10px] font-black text-blue-600 flex items-center gap-1 uppercase">
                  <Cpu className="w-3.5 h-3.5" /> Интеграция с Реле света
                </h4>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[9px] font-bold uppercase text-slate-400">IP-Адрес реле</Label>
                    <Input 
                      placeholder="192.168.1.5" 
                      value={newTableIp}
                      onChange={e => setNewTableIp(e.target.value)}
                      className="rounded-lg border-2 font-bold bg-slate-50/50"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[9px] font-bold uppercase text-slate-400">Канал/Индекс реле</Label>
                    <Select value={String(newTableRelay)} onValueChange={v => setNewTableRelay(Number(v))}>
                      <SelectTrigger className="rounded-lg border-2 font-bold bg-slate-50/50 h-9">
                        <SelectValue>
                          {`Канал #${newTableRelay}`}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="rounded-xl font-mono text-xs">
                        {Array.from({ length: 16 }, (_, i) => (
                          <SelectItem key={i} value={String(i)}>Канал #{i}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <Button 
                onClick={handleAddTable}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black rounded-xl text-xs py-2.5 mt-2 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> ДОБАВИТЬ СТОЛ В КЛУБ
              </Button>
            </CardContent>
          </Card>

          {/* Quick Hardware Diagnostics Manual */}
          <Card className="border-2 rounded-2xl bg-slate-50 border-slate-100 overflow-hidden">
            <CardContent className="p-4 space-y-2.5 font-mono text-[11px] leading-relaxed text-slate-500">
              <div className="flex items-center gap-2 text-slate-800 font-bold uppercase">
                <Info className="w-4 h-4 text-blue-500" />
                <span>СПРАВКА ПО УПРАВЛЕНИЮ</span>
              </div>
              <p>
                Питание светильников бильярдных столов регулируется реле-контроллером. При запуске игрового сеанса свет включается автоматически, при закрытии чека — гаснет.
              </p>
              <p className="text-[10px] font-bold text-amber-600">
                * Кнопки ТЕСТ позволяют проверить срабатывание реле напрямую отсюда без открытия стола.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN: Filter and Table List */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                  <CardTitle className="text-base font-black text-slate-950 uppercase">Игровые столы клуба</CardTitle>
                  <CardDescription className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                    Полный реестр подключенных столов с текущим физическим статусом
                  </CardDescription>
                </div>
                <Badge className="bg-blue-50 text-blue-800 border border-blue-200 font-mono text-[10px] font-bold py-1 px-2.5 rounded-xl self-start sm:self-auto uppercase">
                  Всего: {tables.length}
                </Badge>
              </div>

              {/* Advanced Search & Filter Controls */}
              <div className="flex flex-col sm:flex-row gap-3 mt-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input 
                    placeholder="Поиск стола по номеру..." 
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="pl-9 rounded-xl border-2 font-mono text-xs"
                  />
                </div>
                <div className="w-full sm:w-48">
                  <Select value={selectedGroupFilter} onValueChange={setSelectedGroupFilter}>
                    <SelectTrigger className="rounded-xl border-2 font-mono text-xs">
                      <SelectValue placeholder="Все группы">
                        {selectedGroupFilter === "all" ? "Все группы" : selectedGroupFilter === "none" ? "Без группы" : (hostGroups.find(g => g.id === selectedGroupFilter)?.name || "Все группы")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="rounded-xl font-mono text-xs">
                      <SelectItem value="all">Все группы</SelectItem>
                      <SelectItem value="none">Без группы</SelectItem>
                      {hostGroups.map(g => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="border-b">
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3 pl-5">№ Стола</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3">Зал / Группа</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3">Статус игры</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3">Конфиг реле</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3 text-center">Проверка LAN</TableHead>
                    <TableHead className="w-20 text-right font-bold font-mono text-[10px] uppercase text-slate-500 pr-5">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="font-mono text-xs">
                  {filteredTables.length > 0 ? (
                    filteredTables.map(t => {
                      const groupObj = hostGroups.find(g => g.id === t.groupId);
                      const configs = clubSettings.equipmentSettings?.tableConfigs || {};
                      const relayConfig = configs[t.number] || null;

                      return (
                        <TableRow key={t.id} className="hover:bg-slate-50/30 border-b">
                          <TableCell className="font-black text-slate-900 py-4 pl-5 text-sm">
                            Стол №{t.number}
                          </TableCell>
                          
                          <TableCell className="py-4">
                            {groupObj ? (
                              <Badge className="bg-amber-100 text-amber-800 border-2 border-amber-200 text-[10px] font-bold py-0.5 px-2 rounded-lg">
                                {groupObj.name}
                              </Badge>
                            ) : (
                              <Badge className="bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold py-0.5 px-2 rounded-lg">
                                Без группы
                              </Badge>
                            )}
                          </TableCell>

                          <TableCell className="py-4">
                            {t.startTime ? (
                              <Badge className="bg-red-50 text-red-700 border border-red-200 text-[9px] font-black py-0.5 px-2 rounded-lg">
                                ЗАНЯТ
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-black py-0.5 px-2 rounded-lg">
                                СВОБОДЕН
                              </Badge>
                            )}
                          </TableCell>

                          <TableCell className="py-4">
                            {relayConfig ? (
                              <div className="flex flex-col gap-0.5 text-[10px]">
                                <span className="font-bold text-slate-700">{relayConfig.ip}</span>
                                <span className="text-slate-400 font-medium">Канал #{relayConfig.relay}</span>
                              </div>
                            ) : (
                              <div className="flex flex-col gap-0.5 text-[10px]">
                                <span className="font-bold text-amber-600">192.168.1.5 (Дефолт)</span>
                                <span className="text-slate-400 font-medium">Канал #{t.number - 1}</span>
                              </div>
                            )}
                          </TableCell>

                          {/* LAN Relays Diagnostic controls */}
                          <TableCell className="py-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => handleTestRelay(t.number, "on")}
                                disabled={testingRelayState[t.number]}
                                className="h-7 px-2 text-[10px] font-bold text-emerald-600 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg flex items-center gap-1"
                              >
                                <Power className="w-3 h-3 text-emerald-500" />
                                <span>ВКЛ</span>
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => handleTestRelay(t.number, "off")}
                                disabled={testingRelayState[t.number]}
                                className="h-7 px-2 text-[10px] font-bold text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700 rounded-lg flex items-center gap-1"
                              >
                                <Power className="w-3 h-3 text-rose-500" />
                                <span>ВЫКЛ</span>
                              </Button>
                            </div>
                          </TableCell>

                          <TableCell className="py-4 text-right pr-5">
                            <div className="flex items-center justify-end gap-1">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => handleOpenEditModal(t)}
                                className="text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => setDeletingTableId(t.id)}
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
                      <TableCell colSpan={6} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Grid className="w-8 h-8 text-slate-300" />
                          <span>Столы не найдены. Измените поисковый запрос или добавьте стол.</span>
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

      {/* DIALOG: Edit Table & Relay Mapping */}
      <Dialog open={isEditModalOpen} onOpenChange={(open) => !open && handleCloseEditModal()}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
              <Edit className="w-5 h-5 text-amber-500" /> РЕДАКТИРОВАТЬ СТОЛ
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
              Изменение номера, привязка к залу и настройка оборудования
            </DialogDescription>
          </DialogHeader>

          {editingTable && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold block uppercase tracking-wider">Номер стола</Label>
                  <Input 
                    type="number"
                    value={editingTable.number}
                    onChange={e => setEditingTable({...editingTable, number: Number(e.target.value)})}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-slate-400 font-bold block uppercase tracking-wider">Группа столов (Зал)</Label>
                  <Select 
                    value={editingTable.groupId || "none"} 
                    onValueChange={v => setEditingTable({...editingTable, groupId: v})}
                  >
                    <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs h-9">
                      <SelectValue placeholder="Без группы">
                        {(!editingTable.groupId || editingTable.groupId === "none") ? "Без группы" : (hostGroups.find(g => g.id === editingTable.groupId)?.name || "Без группы")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs">
                      <SelectItem value="none">Без группы</SelectItem>
                      {hostGroups.map(g => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Hardware edit segment */}
              <div className="pt-4 border-t border-slate-900 space-y-3">
                <h4 className="text-[10px] font-black text-amber-500 flex items-center gap-1 uppercase">
                  <Cpu className="w-3.5 h-3.5" /> Настройка LAN-реле стола
                </h4>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label className="text-slate-400 font-bold block uppercase tracking-wider">IP-Адрес реле</Label>
                    <Input 
                      placeholder="192.168.1.5" 
                      value={editingTableIp}
                      onChange={e => setEditingTableIp(e.target.value)}
                      className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-slate-400 font-bold block uppercase tracking-wider">Индекс реле</Label>
                    <Select value={String(editingTableRelay)} onValueChange={v => setEditingTableRelay(Number(v))}>
                      <SelectTrigger className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs h-9">
                        <SelectValue>
                          {`Канал #${editingTableRelay}`}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="bg-slate-900 border-slate-800 text-white rounded-lg font-mono text-xs max-h-40 overflow-y-auto">
                        {Array.from({ length: 16 }, (_, i) => (
                          <SelectItem key={i} value={String(i)}>Канал #{i}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={handleCloseEditModal}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleUpdateTable}
              className="bg-amber-500 text-slate-950 hover:bg-amber-600 font-bold"
            >
              СОХРАНИТЬ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG: Confirm delete table */}
      <Dialog open={!!deletingTableId} onOpenChange={(open) => !open && setDeletingTableId(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-rose-500 uppercase">
              Подтверждение удаления стола
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 text-slate-300 leading-relaxed">
            Вы действительно хотите окончательно удалить выбранный игровой стол из базы данных и очистить его сетевую конфигурацию реле?
          </div>
          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setDeletingTableId(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleDeleteTable}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
            >
              УДАЛИТЬ СТОЛ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
