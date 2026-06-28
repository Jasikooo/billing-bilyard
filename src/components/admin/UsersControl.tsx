import React, { useState } from "react";
import { 
  User, 
  Shield, 
  ShieldCheck, 
  ShieldAlert, 
  Plus, 
  Search, 
  Trash2, 
  Key, 
  Edit, 
  Info, 
  Settings as SettingsIcon,
  CheckCircle, 
  Lock,
  Unlock,
  AlertTriangle,
  FileText,
  UserCheck,
  LayoutGrid,
  Wine
} from "lucide-react";
import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc 
} from "firebase/firestore";
import { db } from "../../firebase";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter,
  DialogTrigger
} from "@/components/ui/dialog";

interface UserItem {
  id: string;
  username: string;
  password?: string;
  role: "admin" | "cashier";
  name?: string;
  permissions?: string[];
}

interface UsersControlProps {
  users: UserItem[];
}

export const UsersControl: React.FC<UsersControlProps> = ({ users }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "cashier">("all");
  
  // Create user state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<"admin" | "cashier">("cashier");
  const [newPermissions, setNewPermissions] = useState<string[]>(["tables", "bar"]);

  // Password change state
  const [selectedUserForPass, setSelectedUserForPass] = useState<UserItem | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState("");

  // Name edit state
  const [selectedUserForName, setSelectedUserForName] = useState<UserItem | null>(null);
  const [newNameValue, setNewNameValue] = useState("");

  // Delete confirm state
  const [selectedUserForDelete, setSelectedUserForDelete] = useState<UserItem | null>(null);

  const handleAddUser = async () => {
    if (!newUsername || !newPassword || !newName) {
      toast.error("Пожалуйста, заполните все обязательные поля");
      return;
    }

    const exists = users.some(u => u.username.toLowerCase() === newUsername.toLowerCase());
    if (exists) {
      toast.error("Пользователь с таким логином уже существует");
      return;
    }

    try {
      await addDoc(collection(db, "users"), {
        username: newUsername.trim(),
        password: newPassword,
        role: newRole,
        name: newName.trim(),
        permissions: newRole === "admin" ? ["tables", "bar", "settings"] : newPermissions
      });
      toast.success(`Пользователь ${newName} успешно добавлен`);
      
      // Reset state
      setNewUsername("");
      setNewPassword("");
      setNewName("");
      setNewRole("cashier");
      setNewPermissions(["tables", "bar"]);
      setIsAddOpen(false);
    } catch (e) {
      console.error(e);
      toast.error("Ошибка при создании пользователя");
    }
  };

  const handleUpdateRole = async (userId: string, role: "admin" | "cashier") => {
    try {
      const updates: Partial<UserItem> = { role };
      if (role === "admin") {
        updates.permissions = ["tables", "bar", "settings"];
      }
      await updateDoc(doc(db, "users", userId), updates);
      toast.success("Роль пользователя успешно изменена");
    } catch (e) {
      console.error(e);
      toast.error("Не удалось обновить роль");
    }
  };

  const handleTogglePermission = async (userItem: UserItem, permission: string) => {
    if (userItem.role === "admin") {
      toast.info("Администратор всегда имеет полные права доступа");
      return;
    }

    const currentPerms = userItem.permissions || [];
    const updatedPerms = currentPerms.includes(permission)
      ? currentPerms.filter(p => p !== permission)
      : [...currentPerms, permission];

    try {
      await updateDoc(doc(db, "users", userItem.id), { permissions: updatedPerms });
      toast.success("Права доступа обновлены");
    } catch (e) {
      console.error(e);
      toast.error("Не удалось обновить права доступа");
    }
  };

  const handleChangePassword = async () => {
    if (!selectedUserForPass || !newPasswordValue) {
      toast.error("Введите новый пароль");
      return;
    }

    try {
      await updateDoc(doc(db, "users", selectedUserForPass.id), { password: newPasswordValue });
      toast.success(`Пароль для ${selectedUserForPass.name || selectedUserForPass.username} успешно изменен`);
      setSelectedUserForPass(null);
      setNewPasswordValue("");
    } catch (e) {
      console.error(e);
      toast.error("Не удалось изменить пароль");
    }
  };

  const handleChangeName = async () => {
    if (!selectedUserForName || !newNameValue.trim()) {
      toast.error("Введите имя");
      return;
    }

    try {
      await updateDoc(doc(db, "users", selectedUserForName.id), { name: newNameValue.trim() });
      toast.success("Имя пользователя успешно изменено");
      setSelectedUserForName(null);
      setNewNameValue("");
    } catch (e) {
      console.error(e);
      toast.error("Не удалось изменить имя");
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUserForDelete) return;

    try {
      await deleteDoc(doc(db, "users", selectedUserForDelete.id));
      toast.success(`Пользователь ${selectedUserForDelete.name || selectedUserForDelete.username} удален`);
      setSelectedUserForDelete(null);
    } catch (e) {
      console.error(e);
      toast.error("Не удалось удалить пользователя");
    }
  };

  // Filter users
  const filteredUsers = users.filter(u => {
    const matchesSearch = 
      (u.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.username.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesRole = 
      roleFilter === "all" ? true : u.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  const getInitials = (name?: string) => {
    if (!name) return "?";
    return name.split(" ").map(n => n[0]).join("").toUpperCase().substring(0, 2);
  };

  return (
    <div className="space-y-6">
      {/* Intro section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl text-white shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500">
            <ShieldCheck className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-xl font-black tracking-tight">УПРАВЛЕНИЕ ПОЛЬЗОВАТЕЛЯМИ И ПРАВАМИ</h2>
            <p className="text-[10px] font-mono font-bold text-amber-500 uppercase tracking-wider">Настройка учетных записей кассиров и системных администраторов</p>
          </div>
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="bg-amber-500 text-slate-950 hover:bg-amber-600 font-bold font-mono text-xs flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all">
              <Plus className="w-4 h-4" /> ДОБАВИТЬ СОТРУДНИКА
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
            <DialogHeader className="border-b border-slate-900 pb-4">
              <DialogTitle className="text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-amber-500" /> Новый сотрудник
              </DialogTitle>
              <DialogDescription className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">
                Создание учетной записи и назначение прав доступа
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4 text-xs">
              <div className="space-y-1">
                <label className="text-slate-400 font-bold block uppercase tracking-wider">ФИО сотрудника *</label>
                <Input 
                  placeholder="Иван Иванов" 
                  value={newName} 
                  onChange={e => setNewName(e.target.value)}
                  className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-slate-400 font-bold block uppercase tracking-wider">Логин для входа *</label>
                  <Input 
                    placeholder="ivan_billiard" 
                    value={newUsername} 
                    onChange={e => setNewUsername(e.target.value)}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-slate-400 font-bold block uppercase tracking-wider">Пароль / PIN *</label>
                  <Input 
                    type="password"
                    placeholder="••••••••" 
                    value={newPassword} 
                    onChange={e => setNewPassword(e.target.value)}
                    className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-slate-400 font-bold block uppercase tracking-wider">Системная роль</label>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    type="button"
                    onClick={() => {
                      setNewRole("cashier");
                      setNewPermissions(["tables", "bar"]);
                    }}
                    className={`p-3 rounded-xl border font-bold flex flex-col items-center gap-1 transition-all ${
                      newRole === "cashier" 
                        ? "bg-amber-500/10 border-amber-500 text-amber-400" 
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <User className="w-4 h-4" />
                    <span>Кассир</span>
                    <span className="text-[9px] font-normal text-slate-500">Ограниченный доступ</span>
                  </button>
                  <button 
                    type="button"
                    onClick={() => {
                      setNewRole("admin");
                      setNewPermissions(["tables", "bar", "settings"]);
                    }}
                    className={`p-3 rounded-xl border font-bold flex flex-col items-center gap-1 transition-all ${
                      newRole === "admin" 
                        ? "bg-amber-500/10 border-amber-500 text-amber-400" 
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <Shield className="w-4 h-4" />
                    <span>Администратор</span>
                    <span className="text-[9px] font-normal text-slate-500">Полный доступ</span>
                  </button>
                </div>
              </div>

              {newRole === "cashier" && (
                <div className="space-y-2 border-t border-slate-900 pt-4">
                  <label className="text-slate-400 font-bold block uppercase tracking-wider mb-1">Разрешенные модули</label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2.5 p-2 bg-slate-900/60 rounded-lg cursor-pointer hover:bg-slate-900 transition-all">
                      <input 
                        type="checkbox" 
                        checked={newPermissions.includes("tables")}
                        onChange={(e) => {
                          setNewPermissions(prev => 
                            e.target.checked ? [...prev, "tables"] : prev.filter(p => p !== "tables")
                          );
                        }}
                        className="rounded border-slate-800 text-amber-500 focus:ring-amber-500 bg-slate-950"
                      />
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-200 flex items-center gap-1">
                          <LayoutGrid className="w-3.5 h-3.5 text-blue-400" /> Столы и Биллинг
                        </span>
                        <span className="text-[9px] text-slate-500">Управление игровым временем, тарифами и закрытием сессий</span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2.5 p-2 bg-slate-900/60 rounded-lg cursor-pointer hover:bg-slate-900 transition-all">
                      <input 
                        type="checkbox" 
                        checked={newPermissions.includes("bar")}
                        onChange={(e) => {
                          setNewPermissions(prev => 
                            e.target.checked ? [...prev, "bar"] : prev.filter(p => p !== "bar")
                          );
                        }}
                        className="rounded border-slate-800 text-amber-500 focus:ring-amber-500 bg-slate-950"
                      />
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-200 flex items-center gap-1">
                          <Wine className="w-3.5 h-3.5 text-amber-400" /> Бар и Склад
                        </span>
                        <span className="text-[9px] text-slate-500">Управление продажами напитков/закусок и остатками продукции</span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2.5 p-2 bg-slate-900/60 rounded-lg cursor-pointer hover:bg-slate-900 transition-all">
                      <input 
                        type="checkbox" 
                        checked={newPermissions.includes("settings")}
                        onChange={(e) => {
                          setNewPermissions(prev => 
                            e.target.checked ? [...prev, "settings"] : prev.filter(p => p !== "settings")
                          );
                        }}
                        className="rounded border-slate-800 text-amber-500 focus:ring-amber-500 bg-slate-950"
                      />
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-200 flex items-center gap-1">
                          <SettingsIcon className="w-3.5 h-3.5 text-purple-400" /> Настройки Системы
                        </span>
                        <span className="text-[9px] text-slate-500">Полный доступ к тарификации, смене валюты и реле</span>
                      </div>
                    </label>
                  </div>
                </div>
              )}
            </div>
            <DialogFooter className="border-t border-slate-900 pt-4 flex gap-2">
              <Button 
                variant="ghost" 
                onClick={() => setIsAddOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ОТМЕНА
              </Button>
              <Button 
                onClick={handleAddUser}
                className="bg-amber-500 text-slate-950 hover:bg-amber-600 font-bold"
              >
                ДОБАВИТЬ
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch bg-white border-2 border-slate-100 p-4 rounded-2xl shadow-[0_4px_12px_rgba(0,0,0,0.02)]">
        {/* Search input */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input 
            placeholder="Поиск по имени или логину..." 
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-10 border-2 rounded-xl focus-visible:ring-slate-400 bg-slate-50/50"
          />
        </div>

        {/* Filter buttons */}
        <div className="flex gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-mono font-bold self-start sm:self-auto">
          <button 
            onClick={() => setRoleFilter("all")}
            className={`px-3.5 py-2 rounded-lg transition-all ${roleFilter === "all" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
          >
            ВСЕ
          </button>
          <button 
            onClick={() => setRoleFilter("admin")}
            className={`px-3.5 py-2 rounded-lg transition-all ${roleFilter === "admin" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
          >
            АДМИНИСТРАТОРЫ
          </button>
          <button 
            onClick={() => setRoleFilter("cashier")}
            className={`px-3.5 py-2 rounded-lg transition-all ${roleFilter === "cashier" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
          >
            КАССИРЫ
          </button>
        </div>
      </div>

      {/* Main content table / cards list */}
      <Card className="border-2 rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.01)] bg-white">
        <Table>
          <TableHeader className="bg-slate-50/80">
            <TableRow className="border-b">
              <TableHead className="w-[30%] font-black font-mono text-[10px] uppercase text-slate-500">Сотрудник / Логин</TableHead>
              <TableHead className="w-[15%] font-black font-mono text-[10px] uppercase text-slate-500">Системная Роль</TableHead>
              <TableHead className="w-[35%] font-black font-mono text-[10px] uppercase text-slate-500">Разрешенные модули</TableHead>
              <TableHead className="w-[20%] text-right font-black font-mono text-[10px] uppercase text-slate-500">Действия</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="font-mono text-xs">
            {filteredUsers.length > 0 ? (
              filteredUsers.map((u) => {
                const isAdminUser = u.role === "admin";
                const userInitials = getInitials(u.name || u.username);
                
                return (
                  <TableRow key={u.id} className="hover:bg-slate-50/30 transition-all border-b">
                    {/* User display name & username */}
                    <TableCell className="py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full font-black flex items-center justify-center text-xs select-none shadow-sm ${
                          isAdminUser 
                            ? "bg-amber-100 text-amber-700 border-2 border-amber-200" 
                            : "bg-blue-100 text-blue-700 border-2 border-blue-200"
                        }`}>
                          {userInitials}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                            {u.name || u.username}
                            <button 
                              onClick={() => {
                                setSelectedUserForName(u);
                                setNewNameValue(u.name || u.username);
                              }}
                              className="opacity-0 group-hover:opacity-100 hover:opacity-100 p-1 text-slate-400 hover:text-slate-600 transition-all inline-block"
                              title="Изменить имя"
                            >
                              <Edit className="w-3.5 h-3.5 inline" />
                            </button>
                          </div>
                          <span className="text-[10px] font-bold text-slate-400 bg-slate-50 border px-2 py-0.5 rounded mt-1 inline-block">
                            ID: {u.username}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    {/* Sys role */}
                    <TableCell className="py-4">
                      <select 
                        value={u.role} 
                        onChange={(e) => handleUpdateRole(u.id, e.target.value as "admin" | "cashier")}
                        className={`text-xs font-bold border-2 rounded-xl p-1.5 focus:outline-none transition-all ${
                          isAdminUser 
                            ? "bg-amber-50 border-amber-200 text-amber-800" 
                            : "bg-slate-50 border-slate-200 text-slate-800"
                        }`}
                      >
                        <option value="cashier" className="bg-white text-slate-900">Кассир</option>
                        <option value="admin" className="bg-white text-slate-900">Администратор</option>
                      </select>
                    </TableCell>

                    {/* Permissions checklist */}
                    <TableCell className="py-4">
                      {isAdminUser ? (
                        <div className="flex items-center gap-1.5 text-amber-600 font-bold">
                          <ShieldCheck className="w-4 h-4" />
                          <span>Полный неограниченный доступ (Admin)</span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-3">
                          {[
                            { key: "tables", label: "Биллинг столов", color: "blue" },
                            { key: "bar", label: "Бар и склад", color: "amber" },
                            { key: "settings", label: "Настройки", color: "purple" }
                          ].map((perm) => {
                            const isGranted = (u.permissions || []).includes(perm.key);
                            return (
                              <label 
                                key={perm.key} 
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl cursor-pointer border-2 transition-all ${
                                  isGranted 
                                    ? "bg-slate-900 border-slate-950 text-white" 
                                    : "bg-slate-50 border-slate-200 text-slate-400 hover:border-slate-300"
                                }`}
                              >
                                <input 
                                  type="checkbox" 
                                  checked={isGranted}
                                  onChange={() => handleTogglePermission(u, perm.key)}
                                  className="sr-only"
                                />
                                <span className="w-1.5 h-1.5 rounded-full" style={{
                                  backgroundColor: isGranted ? "#f59e0b" : "#cbd5e1"
                                }} />
                                <span className="text-[10px] font-black uppercase tracking-wider">{perm.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </TableCell>

                    {/* Quick actions */}
                    <TableCell className="py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {/* Change Password */}
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => {
                            setSelectedUserForPass(u);
                            setNewPasswordValue("");
                          }}
                          className="text-slate-500 hover:text-slate-900 font-bold"
                          title="Сменить пароль"
                        >
                          <Key className="w-4 h-4" />
                        </Button>

                        {/* Edit Display Name */}
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => {
                            setSelectedUserForName(u);
                            setNewNameValue(u.name || u.username);
                          }}
                          className="text-slate-500 hover:text-slate-950 font-bold"
                          title="Редактировать имя"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>

                        {/* Delete user */}
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => setSelectedUserForDelete(u)}
                          className="text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                          title="Удалить"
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
                    <User className="w-8 h-8 text-slate-300" />
                    <span>Пользователи не найдены</span>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Security note */}
      <div className="bg-slate-50 border-2 border-slate-100 p-5 rounded-3xl flex items-start gap-4">
        <div className="p-2 bg-slate-200 text-slate-700 rounded-xl mt-0.5">
          <Info className="w-5 h-5" />
        </div>
        <div className="space-y-1 font-mono text-xs">
          <h4 className="font-black text-slate-900 uppercase">БЕЗОПАСНОСТЬ И УЧЕТ ДЕЙСТВИЙ</h4>
          <p className="text-slate-500 leading-relaxed text-[11px]">
            Каждая финансовая операция (открытие стола, расчет игрового времени, добавление товаров, инкассация и закрытие смены) автоматически привязывается к активной учетной записи. Разделение ролей обеспечивает защиту от несанкционированных списаний и гарантирует прозрачность финансового учета.
          </p>
        </div>
      </div>

      {/* MODAL: Edit Name */}
      <Dialog open={!!selectedUserForName} onOpenChange={(open) => !open && setSelectedUserForName(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
              <Edit className="w-5 h-5 text-amber-500" /> Редактировать профиль
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4 text-xs">
            <div className="space-y-1">
              <label className="text-slate-400 font-bold block uppercase tracking-wider">ФИО сотрудника</label>
              <Input 
                value={newNameValue} 
                onChange={e => setNewNameValue(e.target.value)}
                className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
              />
            </div>
          </div>
          <DialogFooter className="border-t border-slate-900 pt-4">
            <Button 
              variant="ghost" 
              onClick={() => setSelectedUserForName(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleChangeName}
              className="bg-amber-500 text-slate-950 hover:bg-amber-600 font-bold"
            >
              СОХРАНИТЬ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: Change Password */}
      <Dialog open={!!selectedUserForPass} onOpenChange={(open) => !open && setSelectedUserForPass(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-white uppercase flex items-center gap-2">
              <Lock className="w-5 h-5 text-amber-500" /> Смена пароля сотрудника
            </DialogTitle>
            <DialogDescription className="text-[10px] text-neutral-500 mt-1 uppercase tracking-widest">
              Сотрудник: {selectedUserForPass?.name || selectedUserForPass?.username}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 text-xs">
            <div className="space-y-1">
              <label className="text-slate-400 font-bold block uppercase tracking-wider">Новый пароль / PIN-код</label>
              <Input 
                type="password"
                placeholder="Минимум 4 символа" 
                value={newPasswordValue} 
                onChange={e => setNewPasswordValue(e.target.value)}
                className="bg-slate-900 border-slate-800 text-white rounded-lg focus-visible:ring-amber-500"
              />
            </div>
          </div>
          <DialogFooter className="border-t border-slate-900 pt-4">
            <Button 
              variant="ghost" 
              onClick={() => setSelectedUserForPass(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleChangePassword}
              className="bg-amber-500 text-slate-950 hover:bg-amber-600 font-bold"
            >
              ОБНОВИТЬ ПАРОЛЬ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: Delete user confirmation */}
      <Dialog open={!!selectedUserForDelete} onOpenChange={(open) => !open && setSelectedUserForDelete(null)}>
        <DialogContent className="sm:max-w-md bg-slate-950 border border-slate-800 text-slate-100 font-mono rounded-xl shadow-[0_12px_40px_rgba(0,0,0,0.95)]">
          <DialogHeader className="border-b border-slate-900 pb-4">
            <DialogTitle className="text-lg font-black tracking-tight text-rose-500 uppercase flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" /> Подтверждение удаления
            </DialogTitle>
          </DialogHeader>
          <div className="py-4 text-xs leading-relaxed text-slate-300">
            Вы действительно хотите безвозвратно удалить учетную запись сотрудника <strong className="text-white">{(selectedUserForDelete?.name || selectedUserForDelete?.username)}</strong>?
            <p className="mt-2 text-[10px] text-rose-400 font-bold uppercase tracking-wider">Это действие необратимо!</p>
          </div>
          <DialogFooter className="border-t border-slate-900 pt-4">
            <Button 
              variant="ghost" 
              onClick={() => setSelectedUserForDelete(null)}
              className="text-slate-400 hover:text-white"
            >
              ОТМЕНА
            </Button>
            <Button 
              onClick={handleDeleteUser}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
            >
              УДАЛИТЬ ПОЛЬЗОВАТЕЛЯ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
