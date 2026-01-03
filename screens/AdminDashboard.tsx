

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { db } from '../services/db';
import { Visitor, VisitorStatus, ProgramType, VisitType, OfficeState, OfficeStatus, SystemSettings, BroadcastType } from '../types';
import { Modal } from '../components/Modal';
import { Toast } from '../components/Toast';
import { BroadcastOverlay } from '../components/BroadcastOverlay';
import { ChatWidget } from '../components/ChatWidget';
import { 
  Users, Clock, Phone, LayoutDashboard, 
  Search, Download, RefreshCw, Send, CheckCircle, BarChart2, PieChart,
  Filter, ChevronDown, UserCheck, Timer, RotateCcw, Trash2, Lock,
  TrendingUp, Activity, Briefcase, Edit, CalendarDays, Save, Megaphone, Headset, Settings, MessageCircle, ArrowRightLeft,
  User as UserIcon, Plus, AlertTriangle, Info, Siren, XCircle, Zap, Hourglass, Monitor
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  PieChart as RePie, Pie, Cell, AreaChart, Area, Line, ComposedChart, Scatter
} from 'recharts';

export const AdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'queue' | 'analytics' | 'settings'>('queue');
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [officesStatus, setOfficesStatus] = useState<OfficeState[]>([]);
  const [loading, setLoading] = useState(false);
  const isFirstLoad = useRef(true);
  
  // Settings State
  const [settings, setSettings] = useState<SystemSettings>({
    kioskTitle: '',
    kioskSubtitle: '',
    whatsappMessageTemplate: '',
    offices: [],
    broadcast: { active: false, message: '', type: 'info', timestamp: 0 }
  });

  // Office Management State
  const [newOfficeId, setNewOfficeId] = useState<string>('');
  const [newEmployeeName, setNewEmployeeName] = useState<string>('');
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<VisitorStatus | 'ALL'>('ALL');
  const [programFilter, setProgramFilter] = useState<ProgramType | 'ALL'>('ALL');
  
  // Date Filter State
  const [dateFilterType, setDateFilterType] = useState<'TODAY' | 'ALL' | 'SPECIFIC'>('TODAY');
  const [specificDate, setSpecificDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Modal States
  const [selectedVisitor, setSelectedVisitor] = useState<Visitor | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [assignOffice, setAssignOffice] = useState<number | null>(null);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [isRecall, setIsRecall] = useState(false);

  // Broadcast Modal
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastType, setBroadcastType] = useState<BroadcastType>('info');

  // Delete Modal
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [visitorToDelete, setVisitorToDelete] = useState<Visitor | null>(null);
  const [deletePassword, setDeletePassword] = useState('');

  // Edit Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [visitorToEdit, setVisitorToEdit] = useState<Visitor | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<Visitor>>({});
  const [editPassword, setEditPassword] = useState('');

  // Transfer Modal
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [visitorToTransfer, setVisitorToTransfer] = useState<Visitor | null>(null);
  const [transferTargetOffice, setTransferTargetOffice] = useState<number | null>(null);
  
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  const playNotificationSound = () => {
    const audio = new Audio("https://codeskulptor-demos.commondatastorage.googleapis.com/pang/pop.mp3");
    audio.volume = 0.5;
    audio.play().catch(e => console.error("Audio play failed", e));
  };

  useEffect(() => {
    setLoading(true);
    const unsubscribeVisitors = db.subscribeToVisitors((data, changes) => {
      setVisitors(data);
      setLoading(false);

      if (isFirstLoad.current) {
        isFirstLoad.current = false;
        return;
      }

      changes.forEach(change => {
        if (change.type === 'added') {
          setToast({ message: `زائر جديد: ${change.doc.name}`, type: 'success' });
          playNotificationSound();
        }
      });
    });

    const unsubscribeOffices = db.subscribeToOffices((data) => {
      setOfficesStatus(data);
    });

    const unsubscribeSettings = db.subscribeToSettings((data) => {
      setSettings(prev => ({
          ...prev, 
          ...data,
          offices: data.offices || prev.offices || [] 
      }));
    });

    return () => {
      unsubscribeVisitors();
      unsubscribeOffices();
      unsubscribeSettings();
    };
  }, []);

  const manualRefresh = async () => {
    setLoading(true);
    const data = await db.getVisitors();
    setVisitors(data);
    setLoading(false);
  };

  // Helper for date comparison
  const isSameDay = (date1: Date, date2: Date) => {
    return date1.getFullYear() === date2.getFullYear() &&
           date1.getMonth() === date2.getMonth() &&
           date1.getDate() === date2.getDate();
  };

  // --- Filtering Logic ---
  const filteredVisitors = useMemo(() => {
    return visitors.filter(v => {
      // Date Filter
      let dateMatch = true;
      const vDate = new Date(v.timestamp);
      const today = new Date();

      if (dateFilterType === 'TODAY') {
        dateMatch = isSameDay(vDate, today);
      } else if (dateFilterType === 'SPECIFIC') {
         const targetDate = new Date(specificDate);
         dateMatch = isSameDay(vDate, targetDate);
      }

      const matchesSearch = v.name.includes(searchTerm) || v.phone.includes(searchTerm);
      const matchesStatus = statusFilter === 'ALL' || v.status === statusFilter;
      const matchesProgram = programFilter === 'ALL' || v.program === programFilter;
      
      return dateMatch && matchesSearch && matchesStatus && matchesProgram;
    });
  }, [visitors, dateFilterType, specificDate, searchTerm, statusFilter, programFilter]);

  // --- Statistics Logic ---
  const stats = useMemo(() => {
    const total = filteredVisitors.length;
    const waiting = filteredVisitors.filter(v => v.status === VisitorStatus.WAITING).length;
    const served = filteredVisitors.filter(v => v.status === VisitorStatus.COMPLETED || v.status === VisitorStatus.CALLED).length;
    
    // Detailed stats
    const firstVisit = filteredVisitors.filter(v => v.visitType === VisitType.FIRST).length;
    const secondVisit = filteredVisitors.filter(v => v.visitType === VisitType.SECOND).length;

    return { total, waiting, served, firstVisit, secondVisit };
  }, [filteredVisitors]);

  // --- Actions ---

  const handleCallVisitor = (visitor: Visitor, isRecallAction: boolean = false) => {
    setSelectedVisitor(visitor);
    setAssignOffice(visitor.officeNumber || null);
    setIsRecall(isRecallAction);
    setIsModalOpen(true);
  };

  const confirmCall = async () => {
    if (!selectedVisitor || !assignOffice) return;
    
    setSendingMsg(true);
    
    let phone = selectedVisitor.phone.replace(/\D/g, ''); 
    if (!selectedVisitor.phone.startsWith('+')) {
       if (phone.startsWith('00')) phone = phone.substring(2);
       if (phone.startsWith('0')) phone = phone.substring(1);
       if (!phone.startsWith('962')) phone = '962' + phone;
    }

    const actionText = isRecall ? "إعادة استدعاء" : "استدعاء";
    let message = settings.whatsappMessageTemplate;
    if (!message) message = "يرجى التوجه إلى مكتب رقم {office}"; 

    message = message.replace(/{name}/g, selectedVisitor.name)
                     .replace(/{office}/g, assignOffice.toString())
                     .replace(/{action}/g, actionText);

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${phone}?text=${encodedMessage}`;
    window.open(whatsappUrl, '_blank');
    
    await db.updateVisitor(selectedVisitor.id, {
      status: VisitorStatus.CALLED,
      officeNumber: assignOffice,
      calledAt: Date.now()
    });

    setSendingMsg(false);
    setIsModalOpen(false);
    setIsRecall(false);
    
    setToast({
      message: `تم ${actionText} ${selectedVisitor.name} بنجاح`,
      type: 'success'
    });
  };

  const handleDeleteClick = (visitor: Visitor) => {
    setVisitorToDelete(visitor);
    setDeletePassword('');
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!visitorToDelete) return;
    if (deletePassword !== '2002') {
      setToast({ message: 'كلمة المرور غير صحيحة', type: 'error' });
      return;
    }
    try {
      await db.deleteVisitor(visitorToDelete.id);
      setIsDeleteModalOpen(false);
      setVisitorToDelete(null);
      setToast({ message: 'تم حذف السجل بنجاح', type: 'success' });
    } catch (e) {
      setToast({ message: 'حدث خطأ أثناء الحذف', type: 'error' });
    }
  };

  const handleEditClick = (visitor: Visitor) => {
    setVisitorToEdit(visitor);
    setEditFormData({
      name: visitor.name,
      phone: visitor.phone,
      visitType: visitor.visitType,
      program: visitor.program,
      officeNumber: visitor.officeNumber
    });
    setEditPassword('');
    setIsEditModalOpen(true);
  };

  const confirmEdit = async () => {
    if (!visitorToEdit) return;
    if (editPassword !== '2002') {
      setToast({ message: 'كلمة المرور غير صحيحة', type: 'error' });
      return;
    }
    try {
      await db.updateVisitor(visitorToEdit.id, editFormData);
      setIsEditModalOpen(false);
      setVisitorToEdit(null);
      setToast({ message: 'تم تعديل البيانات بنجاح', type: 'success' });
    } catch (e) {
      setToast({ message: 'حدث خطأ أثناء التعديل', type: 'error' });
    }
  };

  const openTransferModal = (visitor: Visitor) => {
    setVisitorToTransfer(visitor);
    setTransferTargetOffice(visitor.officeNumber || null);
    setIsTransferModalOpen(true);
  };

  const confirmTransfer = async () => {
    if (!visitorToTransfer || !transferTargetOffice) return;
    try {
        await db.updateVisitor(visitorToTransfer.id, {
            officeNumber: transferTargetOffice,
            status: VisitorStatus.WAITING
        });
        setToast({ message: 'تم تحويل الزائر بنجاح', type: 'success' });
        setIsTransferModalOpen(false);
        setVisitorToTransfer(null);
    } catch (e) {
        setToast({ message: 'فشل التحويل', type: 'error' });
    }
  };

  const saveSettings = async () => {
    try {
      await db.updateSettings(settings);
      setToast({ message: 'تم حفظ الإعدادات بنجاح', type: 'success' });
    } catch (e) {
      setToast({ message: 'حدث خطأ أثناء حفظ الإعدادات', type: 'error' });
    }
  };

  // Broadcast Logic
  const handleOpenBroadcast = () => {
    setBroadcastMessage(settings.broadcast?.message || '');
    setBroadcastType(settings.broadcast?.type || 'info');
    setIsBroadcastModalOpen(true);
  };

  const sendBroadcast = async () => {
    if (!broadcastMessage) return;
    const newBroadcast = {
      active: true,
      message: broadcastMessage,
      type: broadcastType,
      timestamp: Date.now()
    };
    try {
      await db.updateSettings({ ...settings, broadcast: newBroadcast });
      setToast({ message: 'تم إرسال التعميم للمكاتب بنجاح', type: 'success' });
      setIsBroadcastModalOpen(false);
    } catch (e) {
      setToast({ message: 'فشل الإرسال', type: 'error' });
    }
  };

  const clearBroadcast = async () => {
    try {
      await db.updateSettings({ 
        ...settings, 
        broadcast: { active: false, message: '', type: 'info', timestamp: Date.now() } 
      });
      setToast({ message: 'تم إلغاء التعميم', type: 'success' });
      setIsBroadcastModalOpen(false);
    } catch (e) {
      setToast({ message: 'فشل الإلغاء', type: 'error' });
    }
  };


  const handleAddOffice = () => {
    if (!newOfficeId || !newEmployeeName) return;
    const id = parseInt(newOfficeId);
    if (isNaN(id)) return;

    if (settings.offices?.find(o => o.id === id)) {
      setToast({ message: 'رقم المكتب موجود مسبقاً', type: 'error' });
      return;
    }

    const updatedOffices = [...(settings.offices || []), { id, employeeName: newEmployeeName }];
    updatedOffices.sort((a, b) => a.id - b.id);
    
    setSettings({ ...settings, offices: updatedOffices });
    setNewOfficeId('');
    setNewEmployeeName('');
  };

  const handleRemoveOffice = (id: number) => {
    const updatedOffices = settings.offices?.filter(o => o.id !== id);
    setSettings({ ...settings, offices: updatedOffices });
  };

  const handleUpdateOfficeName = (id: number, newName: string) => {
     const updatedOffices = settings.offices?.map(o => o.id === id ? { ...o, employeeName: newName } : o);
     setSettings({ ...settings, offices: updatedOffices });
  };

  const exportToCSV = () => {
    const headers = ['Name', 'Phone', 'Type', 'Program', 'Status', 'Time', 'Office'];
    const rows = filteredVisitors.map(v => [
      v.name,
      v.phone,
      v.visitType,
      v.program || '-',
      v.status,
      new Date(v.timestamp).toLocaleString('ar-JO'),
      v.officeNumber || '-'
    ]);

    const bom = "\uFEFF";
    const csvContent = "data:text/csv;charset=utf-8," + bom + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `queue_data_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderAnalytics = () => {
    const dataSet = filteredVisitors;
    
    // --- Advanced Calculations ---
    
    // 1. Time Calculations
    const servedVisitors = dataSet.filter(v => v.calledAt && v.timestamp);
    const completedVisitors = dataSet.filter(v => v.completedAt && v.calledAt);

    // Avg Wait Time (Arrival -> Called)
    const totalWaitTimeMs = servedVisitors.reduce((sum, v) => sum + (v.calledAt! - v.timestamp), 0);
    const avgWaitTimeMinutes = servedVisitors.length > 0 ? Math.round((totalWaitTimeMs / servedVisitors.length) / 60000) : 0;

    // Avg Service Time (Called -> Completed)
    const totalServiceTimeMs = completedVisitors.reduce((sum, v) => sum + (v.completedAt! - v.calledAt!), 0);
    const avgServiceTimeMinutes = completedVisitors.length > 0 ? Math.round((totalServiceTimeMs / completedVisitors.length) / 60000) : 0;

    // Completion Rate
    const totalCount = dataSet.length;
    const completedCount = dataSet.filter(v => v.status === VisitorStatus.COMPLETED || v.status === VisitorStatus.CALLED).length;
    const completionPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    // 2. Hourly Traffic (Composed Chart Data)
    const hours = Array.from({ length: 11 }, (_, i) => i + 8); // 8 AM to 6 PM
    const hourlyData = hours.map(hour => {
      const visitorsInHour = dataSet.filter(v => new Date(v.timestamp).getHours() === hour);
      const completedInHour = visitorsInHour.filter(v => v.status === VisitorStatus.COMPLETED || v.status === VisitorStatus.CALLED);
      
      return { 
        name: `${hour}:00`, 
        total: visitorsInHour.length,
        completed: completedInHour.length
      };
    });

    // 3. Office Performance & Efficiency
    const officeMap = new Map<string, { count: number, totalServiceTime: number, completedCount: number }>();
    
    // Init with settings
    (settings.offices || []).forEach(o => officeMap.set(`مكتب ${o.id}`, { count: 0, totalServiceTime: 0, completedCount: 0 }));

    dataSet.forEach(v => {
      if (v.officeNumber) {
         const key = `مكتب ${v.officeNumber}`;
         if (!officeMap.has(key)) officeMap.set(key, { count: 0, totalServiceTime: 0, completedCount: 0 });
         
         const entry = officeMap.get(key)!;
         
         // Count handled (Called or Completed)
         if (v.status === VisitorStatus.CALLED || v.status === VisitorStatus.COMPLETED) {
            entry.count += 1;
         }

         // Track Service Time
         if (v.completedAt && v.calledAt) {
            entry.totalServiceTime += (v.completedAt - v.calledAt);
            entry.completedCount += 1;
         }
      }
    });

    const officeEfficiencyData = Array.from(officeMap.entries()).map(([name, data]) => ({
       name,
       visitors: data.count,
       avgTime: data.completedCount > 0 ? Math.round((data.totalServiceTime / data.completedCount) / 60000) : 0
    })).sort((a, b) => b.visitors - a.visitors);


    // 4. Programs Distribution
    const programData = Object.values(ProgramType).map(type => ({
      name: type,
      value: dataSet.filter(v => v.program === type).length
    })).filter(d => d.value > 0);

    const COLORS = ['#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#6366f1'];

    return (
       <div className="space-y-8 animate-in fade-in pb-10">
          
          {/* Top Row: Detailed KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
             {/* Total Visitors */}
             <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-purple-300"></div>
                <div className="flex justify-between items-start mb-2">
                   <div>
                      <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">إجمالي الزوار</p>
                      <h3 className="text-4xl font-black text-gray-800 mt-2 group-hover:scale-110 transition-transform origin-right">{stats.total}</h3>
                   </div>
                   <div className="p-3 bg-purple-50 text-purple-600 rounded-2xl">
                      <Users size={24} />
                   </div>
                </div>
                <div className="flex gap-2 text-xs font-medium text-gray-400 mt-4">
                   <span className="flex items-center gap-1 text-purple-600 bg-purple-50 px-2 py-0.5 rounded-lg"><UserCheck size={12}/> {stats.served} منجز</span>
                   <span className="flex items-center gap-1 text-yellow-600 bg-yellow-50 px-2 py-0.5 rounded-lg"><Hourglass size={12}/> {stats.waiting} انتظار</span>
                </div>
             </div>

             {/* Avg Wait Time */}
             <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 to-yellow-300"></div>
                <div className="flex justify-between items-start mb-2">
                   <div>
                      <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">معدل الانتظار</p>
                      <h3 className="text-4xl font-black text-gray-800 mt-2 flex items-baseline gap-1">
                        {avgWaitTimeMinutes} <span className="text-lg font-bold text-gray-400">دقيقة</span>
                      </h3>
                   </div>
                   <div className="p-3 bg-orange-50 text-orange-600 rounded-2xl">
                      <Clock size={24} />
                   </div>
                </div>
                <p className="text-xs text-gray-400 mt-4">الوقت من التسجيل حتى الاستدعاء</p>
             </div>

             {/* Avg Service Time */}
             <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-cyan-300"></div>
                <div className="flex justify-between items-start mb-2">
                   <div>
                      <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">معدل الخدمة</p>
                      <h3 className="text-4xl font-black text-gray-800 mt-2 flex items-baseline gap-1">
                        {avgServiceTimeMinutes} <span className="text-lg font-bold text-gray-400">دقيقة</span>
                      </h3>
                   </div>
                   <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                      <Zap size={24} />
                   </div>
                </div>
                <p className="text-xs text-gray-400 mt-4">الوقت من الاستدعاء حتى الإنهاء</p>
             </div>

             {/* Completion Rate */}
             <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100 relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-500 to-emerald-300"></div>
                <div className="flex justify-between items-start mb-2">
                   <div>
                      <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">نسبة الإنجاز</p>
                      <h3 className="text-4xl font-black text-gray-800 mt-2 dir-ltr">{completionPercentage}%</h3>
                   </div>
                   <div className="p-3 bg-green-50 text-green-600 rounded-2xl">
                      <Activity size={24} />
                   </div>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2 mt-5 overflow-hidden">
                   <div className="bg-green-500 h-full rounded-full transition-all duration-1000" style={{ width: `${completionPercentage}%` }}></div>
                </div>
             </div>
          </div>

          {/* Middle Row: Main Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
             
             {/* Chart 1: Traffic & Throughput */}
             <div className="lg:col-span-2 bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-6">
                   <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                      <TrendingUp className="text-purple-600" size={20} />
                      تحليل ضغط العمل وسرعة الإنجاز
                   </h3>
                </div>
                <div className="h-80 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={hourlyData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2}/>
                          <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} />
                      <Tooltip 
                        contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)'}}
                        cursor={{ fill: '#f9fafb' }}
                      />
                      <Legend verticalAlign="top" height={36} iconType="circle" />
                      
                      {/* Area for Total Visitors */}
                      <Area type="monotone" dataKey="total" name="إجمالي الزوار" stroke="#8b5cf6" strokeWidth={3} fill="url(#colorTotal)" />
                      
                      {/* Bar for Completed (Throughput) */}
                      <Bar dataKey="completed" name="تم إنجازهم" barSize={20} fill="#10b981" radius={[4, 4, 0, 0]} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
             </div>

             {/* Chart 2: Programs Breakdown */}
             <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                   <PieChart className="text-pink-500" size={20} />
                   توزيع الاهتمامات (البرامج)
                </h3>
                <div className="h-64 relative" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <RePie>
                      <Pie
                        data={programData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {programData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="none" />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{fontSize: '11px'}} />
                    </RePie>
                  </ResponsiveContainer>
                  
                  {/* Center Stat */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                     <span className="text-3xl font-black text-gray-800">{stats.total}</span>
                     <span className="text-xs text-gray-400">زائر</span>
                  </div>
                </div>
             </div>
          </div>

          {/* Bottom Row: Office Efficiency */}
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
             <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                   <BarChart2 className="text-blue-600" size={20} />
                   تحليل كفاءة المكاتب (العدد vs متوسط الوقت)
                </h3>
             </div>
             
             <div className="h-80 w-full" dir="ltr">
               <ResponsiveContainer width="100%" height="100%">
                 <BarChart data={officeEfficiencyData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                   <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12, fontWeight: 'bold'}} />
                   <YAxis yAxisId="left" orientation="left" axisLine={false} tickLine={false} tick={{fill: '#9ca3af'}} label={{ value: 'عدد الزوار', angle: -90, position: 'insideLeft', fill: '#9ca3af' }} />
                   <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{fill: '#9ca3af'}} label={{ value: 'دقائق / زائر', angle: 90, position: 'insideRight', fill: '#9ca3af' }} />
                   <Tooltip 
                     contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)'}}
                     cursor={{fill: '#f9fafb'}}
                   />
                   <Legend />
                   <Bar yAxisId="left" dataKey="visitors" name="عدد الزوار المنجز" fill="#3b82f6" radius={[6, 6, 0, 0]} barSize={32} />
                   <Line yAxisId="right" type="monotone" dataKey="avgTime" name="متوسط وقت الخدمة (دقيقة)" stroke="#f59e0b" strokeWidth={3} dot={{r: 4, fill: '#f59e0b', strokeWidth: 2, stroke: '#fff'}} />
                 </BarChart>
               </ResponsiveContainer>
             </div>
             <p className="text-center text-xs text-gray-400 mt-4">
                * يوضح الرسم البياني العلاقة بين حجم العمل (الأعمدة) وسرعة الإنجاز (الخط البرتقالي) لكل مكتب.
             </p>
          </div>

       </div>
    );
  };

  const getOfficeStatusColor = (status: OfficeStatus) => {
    switch(status) {
      case OfficeStatus.AVAILABLE: return 'bg-green-500 border-green-600 shadow-[0_0_10px_rgba(34,197,94,0.4)]';
      case OfficeStatus.BUSY: return 'bg-red-500 border-red-600 shadow-[0_0_10px_rgba(239,68,68,0.4)]';
      case OfficeStatus.BREAK: return 'bg-orange-500 border-orange-600 shadow-[0_0_10px_rgba(249,115,22,0.4)]';
      default: return 'bg-gray-300 border-gray-400';
    }
  };

  return (
    <div className="min-h-screen bg-uni-50 flex flex-col font-sans text-right" dir="rtl">
      {/* Broadcast Overlay for Admin to see what is active */}
      <BroadcastOverlay broadcast={settings.broadcast} />
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      
      <ChatWidget currentUser="admin" userName="الأدمن" offices={settings.offices} />

      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-8 py-4 flex flex-col md:flex-row justify-between items-center sticky top-0 z-20 shadow-sm gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="w-10 h-10 bg-gradient-to-br from-uni-600 to-uni-800 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-uni-200">
            L
          </div>
          <div>
             <h1 className="text-xl font-bold text-gray-800">Luminus Queue System</h1>
             <p className="text-xs text-gray-500">لوحة التحكم</p>
          </div>
        </div>
        
        {/* Office Status Strip */}
        <div className="flex items-center gap-4 bg-gray-50/50 px-4 py-3 rounded-2xl border border-gray-100 overflow-x-auto max-w-full backdrop-blur-sm shadow-inner scrollbar-hide">
          <span className="text-xs font-bold text-gray-400 whitespace-nowrap flex items-center gap-2">
             <Settings size={14} /> <span className="hidden lg:inline">حالة المكاتب</span>
          </span>
          <div className="flex gap-2">
            {(settings.offices || []).map(office => {
                const statusInfo = officesStatus.find(o => o.id === office.id);
                const currentStatus = statusInfo?.status || OfficeStatus.OFFLINE;

                return (
                  <div key={office.id} className="relative group cursor-help transition-transform hover:scale-105">
                    <div className={`h-8 px-3 rounded-lg border-2 flex items-center gap-2 font-bold text-xs text-white transition-colors ${getOfficeStatusColor(currentStatus)}`}>
                      <span>{office.id}</span>
                      {office.employeeName && <span className="opacity-90 border-r border-white/30 pr-2 mr-1">{office.employeeName}</span>}
                    </div>
                  </div>
                );
            })}
          </div>
        </div>

        <div className="flex gap-2 bg-gray-100 p-1 rounded-xl">
          <button 
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-all ${activeTab === 'queue' ? 'bg-white text-uni-700 shadow-sm font-bold' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <Users size={18} /> سجل الزيارات
          </button>
          <button 
             onClick={() => setActiveTab('analytics')}
             className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-all ${activeTab === 'analytics' ? 'bg-white text-uni-700 shadow-sm font-bold' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <LayoutDashboard size={18} /> التقارير
          </button>
          <button 
             onClick={() => setActiveTab('settings')}
             className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-all ${activeTab === 'settings' ? 'bg-white text-uni-700 shadow-sm font-bold' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <Settings size={18} /> الإعدادات
          </button>
        </div>

        <div className="flex items-center gap-3">
           <button onClick={() => manualRefresh()} className="p-2 text-gray-400 hover:text-uni-600 transition-colors bg-white rounded-lg border border-gray-100 shadow-sm">
             <RefreshCw size={20} className={loading ? 'animate-spin' : ''} />
           </button>
        </div>
      </header>

      {/* --- MAIN CONTENT --- */}
      <main className="flex-1 p-8 overflow-y-auto">
        
        {activeTab === 'queue' && (
          <div className="space-y-6 animate-in slide-in-from-bottom-2 fade-in duration-500">
             
             {/* 1. KPI Cards */}
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border-l-4 border-uni-500 flex items-center justify-between">
                   <div className="w-14 h-14 bg-uni-50 rounded-2xl flex items-center justify-center text-uni-600">
                      <Users size={28} />
                   </div>
                   <div className="text-left">
                      <p className="text-gray-500 font-bold mb-1 text-sm">إجمالي الزوار</p>
                      <p className="text-4xl font-black text-gray-800 dir-ltr">{stats.total}</p>
                      <p className="text-xs text-gray-400 mt-1">حسب الفلتر المحدد</p>
                   </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border-l-4 border-green-500 flex items-center justify-between">
                   <div className="w-14 h-14 bg-green-50 rounded-2xl flex items-center justify-center text-green-600">
                      <UserCheck size={28} />
                   </div>
                   <div className="text-left">
                      <p className="text-gray-500 font-bold mb-1 text-sm">تمت خدمتهم</p>
                      <p className="text-4xl font-black text-gray-800 dir-ltr">{stats.served}</p>
                      <p className="text-xs text-gray-400 mt-1">حسب الفلتر المحدد</p>
                   </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border-l-4 border-yellow-400 flex items-center justify-between">
                   <div className="w-14 h-14 bg-yellow-50 rounded-2xl flex items-center justify-center text-yellow-500">
                      <Timer size={28} />
                   </div>
                   <div className="text-left">
                      <p className="text-gray-500 font-bold mb-1 text-sm">في الانتظار</p>
                      <p className="text-4xl font-black text-gray-800 dir-ltr">{stats.waiting}</p>
                      <p className="text-xs text-gray-400 mt-1">حسب الفلتر المحدد</p>
                   </div>
                </div>
             </div>

             {/* 2. Filter Bar */}
             <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row gap-3 items-center justify-between">
                {/* Left Side: Export */}
                <button 
                  onClick={exportToCSV}
                  className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors shadow-sm font-bold text-sm w-full md:w-auto justify-center"
                >
                  <Download size={16} /> <span>تصدير Excel</span>
                </button>

                {/* Middle: Filters */}
                <div className="flex flex-1 gap-2 w-full md:w-auto">
                   <div className="relative">
                      <select
                        value={programFilter}
                        onChange={(e) => setProgramFilter(e.target.value as any)}
                        className="appearance-none w-full pr-8 pl-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-uni-100 outline-none text-gray-600 text-sm font-medium"
                      >
                        <option value="ALL">جميع البرامج</option>
                        {Object.values(ProgramType).map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                      <Filter className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                   </div>

                   <div className="relative">
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as any)}
                        className="appearance-none w-full pr-8 pl-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-uni-100 outline-none text-gray-600 text-sm font-medium"
                      >
                        <option value="ALL">جميع الحالات</option>
                        {Object.values(VisitorStatus).map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <Filter className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                   </div>
                </div>

                {/* Right Side: Search & Date */}
                <div className="flex gap-2 w-full md:w-auto">
                   <div className="relative flex-1 md:w-64">
                      <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                      <input 
                        type="text" 
                        placeholder="بحث بالاسم أو الهاتف..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pr-10 pl-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-uni-100 outline-none text-sm transition-all text-black"
                      />
                   </div>

                   <div className="relative min-w-[140px]">
                      <select
                        value={dateFilterType}
                        onChange={(e) => setDateFilterType(e.target.value as any)}
                        className="appearance-none w-full pr-4 pl-8 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-uni-100 outline-none text-gray-700 font-bold text-sm bg-white"
                      >
                        <option value="TODAY">سجل اليوم</option>
                        <option value="SPECIFIC">تاريخ محدد</option>
                        <option value="ALL">كل السجل</option>
                      </select>
                      <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                   </div>
                   {dateFilterType === 'SPECIFIC' && (
                      <input type="date" value={specificDate} onChange={(e)=>setSpecificDate(e.target.value)} className="border rounded-lg px-2 text-sm" />
                   )}
                </div>
             </div>

             {/* 3. Table */}
             <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
               <div className="overflow-x-auto">
                 <table className="w-full text-right">
                   <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200 text-xs uppercase tracking-wider">
                     <tr>
                       <th className="px-6 py-4">التاريخ والوقت</th>
                       <th className="px-6 py-4">الاسم</th>
                       <th className="px-6 py-4">رقم الهاتف</th>
                       <th className="px-6 py-4">نوع الزيارة</th>
                       <th className="px-6 py-4">البرنامج</th>
                       <th className="px-6 py-4 text-center">المكتب</th>
                       <th className="px-6 py-4 text-center">الحالة</th>
                       <th className="px-6 py-4 text-center">الإجراء</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-gray-100 bg-white">
                     {filteredVisitors.map((visitor) => (
                       <tr key={visitor.id} className="hover:bg-gray-50 transition-colors">
                         <td className="px-6 py-4">
                           <div className="flex flex-col items-start">
                             <span className="font-bold text-gray-800 text-sm">{new Date(visitor.timestamp).toLocaleTimeString('ar-JO', {hour: '2-digit', minute:'2-digit'})}</span>
                             <span className="text-[10px] text-gray-400 font-mono mt-0.5">{new Date(visitor.timestamp).toLocaleDateString('en-GB')}</span>
                           </div>
                         </td>
                         <td className="px-6 py-4 font-bold text-gray-900 text-sm">{visitor.name}</td>
                         <td className="px-6 py-4 text-gray-500 font-mono text-xs" dir="ltr">{visitor.phone}</td>
                         <td className="px-6 py-4">
                           <span className={`inline-flex items-center px-3 py-1 rounded-md text-xs font-bold ${visitor.visitType === VisitType.SECOND ? 'bg-pink-100 text-pink-700' : 'bg-purple-100 text-purple-700'}`}>{visitor.visitType}</span>
                         </td>
                         <td className="px-6 py-4 text-sm text-gray-600">{visitor.program || '-'}</td>
                         <td className="px-6 py-4">
                            <div className="flex flex-col items-center justify-center">
                                {visitor.officeNumber ? (
                                    <>
                                        <div className="w-8 h-8 rounded-full bg-gray-900 text-white flex items-center justify-center font-bold text-sm shadow-md mb-1">{visitor.officeNumber}</div>
                                        <span className="text-[10px] text-gray-400 font-medium">
                                            {settings.offices?.find(o => o.id === visitor.officeNumber)?.employeeName || ''}
                                        </span>
                                    </>
                                ) : <span className="text-gray-300">-</span>}
                            </div>
                         </td>
                         <td className="px-6 py-4">
                           <div className="flex justify-center">
                             <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${visitor.status === VisitorStatus.CALLED ? 'bg-green-100 text-green-700 border-green-200' : visitor.status === VisitorStatus.WAITING ? 'bg-yellow-100 text-yellow-700 border-yellow-200' : 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                               {visitor.status === VisitorStatus.CALLED && <CheckCircle size={12} />}
                               {visitor.status === VisitorStatus.WAITING && <Timer size={12} />}
                               {visitor.status}
                             </span>
                           </div>
                         </td>
                         <td className="px-6 py-4">
                           <div className="flex items-center justify-center gap-2">
                             {visitor.status === VisitorStatus.WAITING ? <button onClick={() => handleCallVisitor(visitor)} className="w-8 h-8 bg-green-50 text-green-600 rounded flex items-center justify-center hover:bg-green-100 transition-colors" title="استدعاء"><Megaphone size={14} /></button> : visitor.status === VisitorStatus.CALLED ? <button onClick={() => handleCallVisitor(visitor, true)} className="w-8 h-8 bg-orange-50 text-orange-600 rounded flex items-center justify-center hover:bg-orange-100 transition-colors" title="إعادة استدعاء"><RotateCcw size={14} /></button> : null}
                             <button onClick={() => openTransferModal(visitor)} className="w-8 h-8 bg-teal-50 text-teal-600 rounded flex items-center justify-center hover:bg-teal-100 transition-colors" title="تحويل لمكتب آخر"><ArrowRightLeft size={14} /></button>
                             <button onClick={() => handleEditClick(visitor)} className="w-8 h-8 bg-blue-50 text-blue-600 rounded flex items-center justify-center hover:bg-blue-100 transition-colors border border-blue-100" title="تعديل"><Edit size={14} /></button>
                             <button onClick={() => handleDeleteClick(visitor)} className="w-8 h-8 bg-red-50 text-red-500 rounded flex items-center justify-center hover:bg-red-100 transition-colors border border-red-100" title="حذف"><Trash2 size={14} /></button>
                           </div>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
            </div>
          </div>
        )}

        {activeTab === 'analytics' && renderAnalytics()}

        {activeTab === 'settings' && (
          <div className="space-y-6 animate-in slide-in-from-bottom-2 fade-in duration-500 max-w-4xl mx-auto">
             {/* ... Existing Settings Code ... */}
             <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
               <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-3">
                 <Settings size={28} className="text-uni-600" />
                 إعدادات النظام
               </h2>
               
               <div className="space-y-8">
                 <section className="space-y-4">
                    <h3 className="text-lg font-bold text-gray-700 flex items-center gap-2 pb-2 border-b border-gray-100">
                      <UserIcon size={20} className="text-blue-500" />
                      تخصيص المكاتب (Office Customization)
                    </h3>
                    <div className="flex flex-col md:flex-row gap-4 items-end bg-gray-50 p-4 rounded-xl border border-gray-200 shadow-sm">
                       <div className="flex-1 w-full"><label className="block text-xs font-bold text-gray-500 mb-1 uppercase">رقم المكتب</label><input type="number" placeholder="مثال: 8" value={newOfficeId} onChange={(e) => setNewOfficeId(e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-uni-200 outline-none transition-all"/></div>
                       <div className="flex-[2] w-full"><label className="block text-xs font-bold text-gray-500 mb-1 uppercase">اسم الموظف المسؤول</label><input type="text" placeholder="مثال: أحمد محمد" value={newEmployeeName} onChange={(e) => setNewEmployeeName(e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-uni-200 outline-none transition-all"/></div>
                       <button onClick={handleAddOffice} disabled={!newOfficeId || !newEmployeeName} className="px-6 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 h-[42px] transition-all"><Plus size={18} /> إضافة مكتب</button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                       {(settings.offices || []).map((office) => (
                          <div key={office.id} className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-xl shadow-sm group hover:border-blue-300 transition-colors">
                             <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-gray-900 text-white rounded-full flex items-center justify-center font-bold text-lg shadow-md">{office.id}</div>
                                <div><input type="text" value={office.employeeName} onChange={(e) => handleUpdateOfficeName(office.id, e.target.value)} className="font-bold text-gray-800 bg-transparent border-b border-transparent focus:border-blue-400 outline-none w-full text-lg"/><p className="text-xs text-gray-400 mt-0.5">موظف الاستقبال</p></div>
                             </div>
                             <button onClick={() => handleRemoveOffice(office.id)} className="p-2 text-red-300 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="حذف المكتب"><Trash2 size={18} /></button>
                          </div>
                       ))}
                    </div>
                 </section>

                 <section className="space-y-4">
                   <h3 className="text-lg font-bold text-gray-700 flex items-center gap-2 pb-2 border-b border-gray-100">
                     <Monitor size={20} className="text-uni-500" />
                     نصوص شاشة الكشك
                   </h3>
                   <div className="grid grid-cols-1 gap-4">
                     <div><label className="block text-sm font-bold text-gray-600 mb-1">العنوان الرئيسي</label><input type="text" value={settings.kioskTitle} onChange={(e) => setSettings({...settings, kioskTitle: e.target.value})} className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-uni-200 outline-none transition-all"/></div>
                     <div><label className="block text-sm font-bold text-gray-600 mb-1">العنوان الفرعي</label><input type="text" value={settings.kioskSubtitle} onChange={(e) => setSettings({...settings, kioskSubtitle: e.target.value})} className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-uni-200 outline-none transition-all"/></div>
                   </div>
                 </section>

                 <section className="space-y-4">
                   <h3 className="text-lg font-bold text-gray-700 flex items-center gap-2 pb-2 border-b border-gray-100">
                     <MessageCircle size={20} className="text-green-500" />
                     قالب رسالة الواتساب
                   </h3>
                   <div>
                      <textarea value={settings.whatsappMessageTemplate} onChange={(e) => setSettings({...settings, whatsappMessageTemplate: e.target.value})} className="w-full h-32 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-uni-200 outline-none transition-all resize-none"/>
                   </div>
                 </section>

                 <div className="pt-4 flex justify-end border-t border-gray-100">
                   <button onClick={saveSettings} className="px-8 py-3 bg-uni-600 text-white rounded-xl font-bold hover:bg-uni-700 shadow-lg shadow-uni-200 active:scale-95 transition-all flex items-center gap-2"><Save size={20} /> حفظ كافة الإعدادات</button>
                 </div>
               </div>
             </div>
          </div>
        )}
      </main>

      {/* --- MODALS --- */}
      {/* Kept existing modals as they were correct */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={isRecall ? "إعادة استدعاء الزائر" : "استدعاء الزائر"}>
        <div className="space-y-6">
          <div className="bg-uni-50 p-4 rounded-xl border border-uni-100 text-center">
            <h3 className="text-xl font-bold text-uni-900 mb-1">{selectedVisitor?.name}</h3>
            <p className="text-uni-600" dir="ltr">{selectedVisitor?.phone}</p>
          </div>
          <div>
             <label className="block text-sm font-bold text-gray-700 mb-2">{isRecall ? "تأكيد المكتب:" : "تعيين إلى مكتب:"}</label>
             <div className="grid grid-cols-4 gap-3 max-h-60 overflow-y-auto p-1">
               {(settings.offices || []).map((office) => {
                 const officeState = officesStatus.find(o => o.id === office.id);
                 const isBusy = officeState?.status === OfficeStatus.BUSY;
                 return (
                   <button key={office.id} onClick={() => setAssignOffice(office.id)} className={`py-3 rounded-xl border-2 font-bold transition-all relative flex flex-col items-center justify-center ${assignOffice === office.id ? 'border-uni-500 bg-uni-50 text-uni-700' : 'border-gray-200 hover:border-uni-300 text-gray-600'} ${isBusy ? 'bg-red-50/50' : ''}`}>
                     <span className="text-lg">{office.id}</span>
                     <span className="text-[10px] truncate w-full text-center px-1 opacity-70">{office.employeeName}</span>
                     {isBusy && <span className="absolute top-1 left-1 w-2 h-2 bg-red-500 rounded-full"></span>}
                   </button>
                 );
               })}
             </div>
          </div>
          <div className="flex gap-3 pt-4 border-t border-gray-100">
             <button onClick={confirmCall} disabled={!assignOffice || sendingMsg} className="flex-1 py-3 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 shadow-lg shadow-green-200 active:scale-95 transition-all flex justify-center items-center gap-2 disabled:opacity-50">
               {sendingMsg ? <RefreshCw className="animate-spin" /> : isRecall ? <RotateCcw size={18} /> : <Send size={18} />}
               {isRecall ? "إعادة إرسال الاستدعاء" : "إرسال استدعاء واتساب"}
             </button>
             <button onClick={() => setIsModalOpen(false)} className="px-6 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200">إلغاء</button>
          </div>
        </div>
      </Modal>
      
      {/* Transfer, Delete, Edit, Broadcast Modals kept same... */}
      <Modal isOpen={isTransferModalOpen} onClose={() => setIsTransferModalOpen(false)} title="تحويل الزائر">
         <div className="space-y-6 text-center">
            <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
               <p className="text-gray-500 text-sm mb-1">الزائر الحالي</p>
               <h3 className="text-xl font-bold text-gray-800">{visitorToTransfer?.name}</h3>
            </div>
            <div>
               <label className="block text-gray-600 font-bold mb-3">اختر المكتب الجديد:</label>
               <div className="grid grid-cols-4 gap-3 max-h-60 overflow-y-auto p-1">
                  {(settings.offices || []).map((office) => (
                    <button key={office.id} onClick={() => setTransferTargetOffice(office.id)} className={`aspect-square rounded-xl border-2 font-bold flex flex-col items-center justify-center transition-all ${transferTargetOffice === office.id ? 'border-uni-600 bg-uni-50 text-uni-700 scale-105 shadow-md' : 'border-gray-200 hover:border-uni-300 text-gray-600 hover:bg-gray-50'}`}>
                      <span className="text-lg">{office.id}</span>
                      <span className="text-[10px] truncate w-full text-center px-1 opacity-70">{office.employeeName}</span>
                    </button>
                  ))}
               </div>
            </div>
            <div className="flex gap-3 pt-4 border-t border-gray-100">
               <button onClick={confirmTransfer} disabled={!transferTargetOffice} className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 active:scale-95 transition-all disabled:opacity-50">تأكيد التحويل</button>
               <button onClick={() => setIsTransferModalOpen(false)} className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200">إلغاء</button>
            </div>
         </div>
      </Modal>

      <Modal isOpen={isDeleteModalOpen} onClose={() => setIsDeleteModalOpen(false)} title="تأكيد الحذف">
        <div className="space-y-6 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto text-red-600"><Trash2 size={32} /></div>
          <p className="text-gray-600">هل أنت متأكد من حذف سجل <span className="font-bold text-gray-900">{visitorToDelete?.name}</span>؟ لا يمكن التراجع.</p>
          <div className="relative">
             <Lock className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
             <input type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder="أدخل كلمة مرور المشرف" className="w-full pr-10 pl-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 focus:border-red-500 outline-none text-center" autoFocus />
          </div>
          <div className="flex gap-3">
             <button onClick={confirmDelete} className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 shadow-lg shadow-red-200 active:scale-95">تأكيد الحذف</button>
             <button onClick={() => setIsDeleteModalOpen(false)} className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200">إلغاء</button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="تعديل بيانات الزائر">
        <div className="space-y-4">
          <div><label className="block text-sm font-bold text-gray-700 mb-1">الاسم</label><input type="text" value={editFormData.name || ''} onChange={(e) => setEditFormData({...editFormData, name: e.target.value})} className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none"/></div>
          <div><label className="block text-sm font-bold text-gray-700 mb-1">رقم الهاتف</label><input type="text" value={editFormData.phone || ''} onChange={(e) => setEditFormData({...editFormData, phone: e.target.value})} className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none" dir="ltr"/></div>
          <div className="grid grid-cols-2 gap-4">
             <div><label className="block text-sm font-bold text-gray-700 mb-1">نوع الزيارة</label><select value={editFormData.visitType || VisitType.FIRST} onChange={(e) => setEditFormData({...editFormData, visitType: e.target.value as VisitType})} className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none"><option value={VisitType.FIRST}>{VisitType.FIRST}</option><option value={VisitType.SECOND}>{VisitType.SECOND}</option></select></div>
             <div><label className="block text-sm font-bold text-gray-700 mb-1">البرنامج</label><select value={editFormData.program || ''} onChange={(e) => setEditFormData({...editFormData, program: e.target.value as ProgramType})} className="w-full px-4 py-2 border border-gray-200 rounded-lg outline-none"><option value="">غير محدد</option>{Object.values(ProgramType).map(p => <option key={p} value={p}>{p}</option>)}</select></div>
          </div>
          <div className="pt-4 border-t border-gray-100"><label className="block text-sm font-bold text-gray-700 mb-2 flex items-center gap-2"><Lock size={14} /> كلمة مرور المشرف</label><input type="password" value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="********" className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none text-center"/></div>
          <div className="flex gap-3 pt-2"><button onClick={confirmEdit} className="flex-1 py-3 bg-uni-600 text-white rounded-xl font-bold hover:bg-uni-700 shadow-lg active:scale-95">حفظ التعديلات</button><button onClick={() => setIsEditModalOpen(false)} className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200">إلغاء</button></div>
        </div>
      </Modal>

      <Modal isOpen={isBroadcastModalOpen} onClose={() => setIsBroadcastModalOpen(false)} title="نظام التعميم والطوارئ">
        <div className="space-y-6">
          <div className="bg-orange-50 p-4 rounded-xl border border-orange-100 flex gap-3 text-orange-800 text-sm">
             <AlertTriangle className="shrink-0" />
             <p>تحذير: هذه الرسالة ستظهر لجميع الموظفين والزوار فوراً. استخدمها بحذر.</p>
          </div>
          
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">نوع التعميم</label>
            <div className="grid grid-cols-3 gap-3">
              <button onClick={() => setBroadcastType('info')} className={`p-3 rounded-xl border-2 font-bold flex flex-col items-center gap-1 ${broadcastType === 'info' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600'}`}><Info size={24} /> معلومات</button>
              <button onClick={() => setBroadcastType('warning')} className={`p-3 rounded-xl border-2 font-bold flex flex-col items-center gap-1 ${broadcastType === 'warning' ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-gray-200 text-gray-600'}`}><AlertTriangle size={24} /> تنبيه</button>
              <button onClick={() => setBroadcastType('critical')} className={`p-3 rounded-xl border-2 font-bold flex flex-col items-center gap-1 ${broadcastType === 'critical' ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-200 text-gray-600'}`}><Siren size={24} /> طوارئ</button>
            </div>
          </div>
          <div><label className="block text-sm font-bold text-gray-700 mb-2">نص الرسالة</label><textarea value={broadcastMessage} onChange={(e) => setBroadcastMessage(e.target.value)} placeholder="مثال: يرجى التوجه للاجتماع فوراً..." className="w-full h-24 p-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-uni-500 outline-none resize-none font-medium"/></div>
          <div className="flex gap-3 pt-4 border-t border-gray-100">
             {settings.broadcast?.active ? <button onClick={clearBroadcast} className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 shadow-lg active:scale-95 flex items-center justify-center gap-2"><XCircle size={20} /> إلغاء التعميم الحالي</button> : <button onClick={sendBroadcast} disabled={!broadcastMessage} className="flex-1 py-3 bg-uni-600 text-white rounded-xl font-bold hover:bg-uni-700 shadow-lg active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"><Megaphone size={20} /> إرسال للجميع</button>}
             <button onClick={() => setIsBroadcastModalOpen(false)} className="px-6 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200">إغلاق</button>
          </div>
        </div>
      </Modal>

    </div>
  );
};
