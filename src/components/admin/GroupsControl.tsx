import React, { useState } from "react";
import { 
  Plus, 
  Trash2, 
  Edit, 
  Layers, 
  Search, 
  Info,
  Grid,
  CheckCircle,
  AlertTriangle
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

interface TableData {
  id: string;
  number: number;
  groupId: string | null;
  groupName: string | null;
}

interface HostGroup {
  id: string;
  name: string;
  description: string;
}

interface GroupsControlProps {
  hostGroups: HostGroup[];
  tables: TableData[];
}

export const GroupsControl: React.FC<GroupsControlProps> = ({
  hostGroups,
  tables
}) => {
  // Local states for new group
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");

  // Search filter
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [editingGroup, setEditingGroup] = useState<HostGroup | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [deletingGroup, setDeletingGroup] = useState<HostGroup | null>(null);

  const handleOpenEditModal = (group: HostGroup) => {
    setEditingGroup(group);
    setIsEditModalOpen(true);
  };

  const handleCloseEditModal = () => {
    setEditingGroup(null);
    setIsEditModalOpen(false);
  };

  const handleAddGroup = async () => {
    if (!newGroupName.trim()) {
      toast.error("Название группы не может быть пустым");
      return;
    }

    // Check for duplicate group name
    const exists = hostGroups.some(g => g.name.toLowerCase() === newGroupName.trim().toLowerCase());
    if (exists) {
      toast.error(`Группа "${newGroupName}" уже существует`);
      return;
    }

    try {
      await addDoc(collection(db, "hostGroups"), {
        name: newGroupName.trim(),
        description: newGroupDesc.trim()
      });
      toast.success(`Группа "${newGroupName}" успешно создана`);
      setNewGroupName("");
      setNewGroupDesc("");
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при создании группы");
    }
  };

  const handleUpdateGroup = async () => {
    if (!editingGroup) return;
    if (!editingGroup.name.trim()) {
      toast.error("Название группы не может быть пустым");
      return;
    }

    const duplicate = hostGroups.some(g => g.name.toLowerCase() === editingGroup.name.trim().toLowerCase() && g.id !== editingGroup.id);
    if (duplicate) {
      toast.error(`Группа с названием "${editingGroup.name}" уже существует`);
      return;
    }

    try {
      const { id, ...data } = editingGroup;
      await updateDoc(doc(db, "hostGroups", id), {
        name: data.name.trim(),
        description: data.description.trim()
      });
      toast.success("Параметры группы обновлены");
      handleCloseEditModal();
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при обновлении группы");
    }
  };

  const handleDeleteGroup = async () => {
    if (!deletingGroup) return;

    try {
      // Delete from Firestore
      await deleteDoc(doc(db, "hostGroups", deletingGroup.id));
      toast.success(`Группа "${deletingGroup.name}" успешно удалена`);
      setDeletingGroup(null);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при удалении группы");
    }
  };

  // Filter groups
  const filteredGroups = hostGroups.filter(g => 
    g.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    g.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl text-white shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black tracking-tight uppercase">Группы столов клуба</h2>
            <p className="text-[10px] font-mono font-bold text-amber-400 uppercase tracking-wider">
              Объединение столов в залы (например: VIP, Общий зал) для применения групповых тарифов
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Form */}
        <div className="lg:col-span-1 space-y-6">
          <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <CardTitle className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-slate-500" />
                НОВАЯ ГРУППА / ЗАЛ
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4 font-mono text-xs">
              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Название группы</Label>
                <Input 
                  placeholder="Напр: VIP Зал" 
                  value={newGroupName}
                  onChange={e => setNewGroupName(e.target.value)}
                  className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Описание</Label>
                <Input 
                  placeholder="Напр: Столы с приставками PS5" 
                  value={newGroupDesc}
                  onChange={e => setNewGroupDesc(e.target.value)}
                  className="rounded-xl border-2 font-bold focus-visible:ring-slate-400 bg-slate-50/50"
                />
              </div>

              <Button 
                onClick={handleAddGroup}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black rounded-xl text-xs py-2.5 mt-2 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> СОЗДАТЬ ГРУППУ
              </Button>
            </CardContent>
          </Card>

          {/* Guide Card */}
          <Card className="border-2 rounded-2xl bg-slate-50 border-slate-100 overflow-hidden">
            <CardContent className="p-4 space-y-2.5 font-mono text-[11px] leading-relaxed text-slate-500">
              <div className="flex items-center gap-2 text-slate-800 font-bold uppercase">
                <Info className="w-4 h-4 text-amber-500" />
                <span>ЗАЧЕМ НУЖНЫ ГРУППЫ?</span>
              </div>
              <p>
                Группы позволяют разделять столы по физическим зонам клуба или категориям комфорта.
              </p>
              <p>
                Вы можете создавать отдельные тарифы и пакеты, действующие исключительно для столов определенной группы (например, повышенный тариф для VIP зала).
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: List */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-2 rounded-2xl bg-white shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-4">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                  <CardTitle className="text-base font-black text-slate-950 uppercase">Список залов и групп</CardTitle>
                  <CardDescription className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                    Управление существующими залами и просмотр привязанных столов
                  </CardDescription>
                </div>
                <Badge className="bg-amber-50 text-amber-800 border border-amber-200 font-mono text-[10px] font-bold py-1 px-2.5 rounded-xl self-start sm:self-auto uppercase">
                  Всего: {hostGroups.length}
                </Badge>
              </div>

              {/* Search Bar */}
              <div className="relative flex-1 mt-4">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input 
                  placeholder="Поиск группы по названию или описанию..." 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-9 rounded-xl border-2 font-mono text-xs"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="border-b">
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3 pl-5">Название группы</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3">Описание</TableHead>
                    <TableHead className="font-bold font-mono text-[10px] uppercase text-slate-500 py-3 text-center">Активные столы</TableHead>
                    <TableHead className="w-20 text-right font-bold font-mono text-[10px] uppercase text-slate-500 pr-5">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="font-mono text-xs">
                  {filteredGroups.length > 0 ? (
                    filteredGroups.map(g => {
                      const linkedTables = tables.filter(t => t.groupId === g.id);
                      const tableNumbers = linkedTables.map(t => `#${t.number}`).join(", ");

                      return (
                        <TableRow key={g.id} className="hover:bg-slate-50/30 border-b">
                          <TableCell className="font-black text-slate-900 py-4 pl-5 text-sm">
                            {g.name}
                          </TableCell>
                          
                          <TableCell className="py-4 text-slate-500">
                            {g.description || <span className="text-slate-300 italic">Описание отсутствует</span>}
                          </TableCell>

                          <TableCell className="py-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <Badge className="bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold py-0.5 px-2 rounded-lg">
                                {linkedTables.length} столов
                              </Badge>
                              {linkedTables.length > 0 && (
                                <span className="text-[9px] text-slate-400 font-bold truncate max-w-[150px]" title={tableNumbers}>
                                  {tableNumbers}
                                </span>
                              )}
                            </div>
                          </TableCell>

                          <TableCell className="py-4 text-right pr-5">
                            <div className="flex items-center justify-end gap-1">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => handleOpenEditModal(g)}
                                className="text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                onClick={() => setDeletingGroup(g)}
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
                      <TableCell colSpan={4} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Grid className="w-8 h-8 text-slate-300" />
                          <span>Группы не найдены. Измените поисковый запрос или добавьте новую группу.</span>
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

      {/* DIALOG: Edit Group */}
      <Dialog open={isEditModalOpen} onOpenChange={(open) => !open && handleCloseEditModal()}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
              <Edit className="w-5 h-5 text-amber-500" /> РЕДАКТИРОВАТЬ ГРУППУ
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
              Изменение названия и описания зала/группы
            </DialogDescription>
          </DialogHeader>

          {editingGroup && (
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <Label className="text-slate-400 font-bold block uppercase tracking-wider">Название группы</Label>
                <Input 
                  value={editingGroup.name}
                  onChange={e => setEditingGroup({...editingGroup, name: e.target.value})}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-slate-400 font-bold block uppercase tracking-wider">Описание</Label>
                <Input 
                  value={editingGroup.description}
                  onChange={e => setEditingGroup({...editingGroup, description: e.target.value})}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                />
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
              onClick={handleUpdateGroup}
              className="bg-amber-500 text-slate-950 hover:bg-amber-600 font-bold"
            >
              СОХРАНИТЬ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG: Confirm delete group */}
      <Dialog open={!!deletingGroup} onOpenChange={(open) => !open && setDeletingGroup(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)] text-xs">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-rose-500 uppercase flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" /> Подтверждение удаления
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-3 text-slate-300 leading-relaxed">
            <p>
              Вы действительно хотите окончательно удалить группу <strong className="text-white">"{deletingGroup?.name}"</strong>?
            </p>
            {deletingGroup && tables.filter(t => t.groupId === deletingGroup.id).length > 0 && (
              <p className="text-amber-500 font-bold text-[10px] bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg flex gap-2 items-start">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Внимание: К этой группе сейчас привязано {tables.filter(t => t.groupId === deletingGroup.id).length} столов. После удаления группы эти столы перейдут в статус "Без группы", но сами не будут удалены.
                </span>
              </p>
            )}
          </div>
          <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
            <Button 
              variant="ghost" 
              onClick={() => setDeletingGroup(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleDeleteGroup}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
            >
              УДАЛИТЬ ГРУППУ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
