
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { db } from '../services/db';
import { Visitor, VisitorStatus, OfficeStatus, ProgramType, StudentStatus, SystemSettings, VisitType } from '../types';
import { Toast } from '../components/Toast';
import { Modal } from '../components/Modal';
import { BroadcastOverlay } from '../components/BroadcastOverlay';
import { ChatWidget } from '../components/ChatWidget';
import { 
  LogOut, Send, Clock, User, MessageCircle, 
  CheckCircle, Play, Filter, Search, ArrowRightLeft, 
  Briefcase, GraduationCap, X, RotateCcw, Download, FileSpreadsheet, Edit, Save, Calendar
} from 'lucide-react';

interface EmployeeDashboardProps {
  officeId: number;
  onLogout: () => void;
}

const STATUS_CONFIG = {
  [OfficeStatus.AVAILABLE]: { label: 'متاح', color: 'bg-green-500', border: 'border-green-600', shadow: 'shadow-green-200' },
  [OfficeStatus.BUSY]: { label: 'مشغول', color: 'bg-red-500', border: 'border-red-600', shadow: 'shadow-red-200' },
  [OfficeStatus.BREAK]: { label: 'استراحة', color: 'bg-orange-500', border: 'border-orange-600', shadow: 'shadow-orange-200' },
  [OfficeStatus.OFFLINE]: { label: 'مغلق', color: 'bg-gray-500', border: 'border-gray-600', shadow: 'shadow-gray-200' },
};

export const EmployeeDashboard: React.FC<EmployeeDashboardProps> = ({ officeId, onLogout }) => {
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [currentStatus, setCurrentStatus] = useState<OfficeStatus>(OfficeStatus.AVAILABLE);
  const isFirstLoad = useRef(true);
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  // Settings
  const [settings, setSettings] = useState<SystemSettings>({
     kioskTitle: '', kioskSubtitle: '', whatsappMessageTemplate: '', offices: [], broadcast: { active: false, message: '', type: 'info', timestamp: 0 }
  });

  // --- Advanced Filters State ---
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilterType, setDateFilterType] = useState<'TODAY' | 'ALL' | 'SPECIFIC'>('TODAY');
  const [specificDate, setSpecificDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [programFilter, setProgramFilter] = useState<ProgramType | 'ALL'>('ALL');
  const [visitTypeFilter, setVisitTypeFilter] = useState<VisitType | 'ALL'>('ALL');
  const [studentStatusFilter, setStudentStatusFilter] = useState<StudentStatus | 'ALL'>('ALL');

  // Modals
  const [isMsgModalOpen, setIsMsgModalOpen] = useState(false);
  const [selectedVisitor, setSelectedVisitor] = useState<Visitor | null>(null);
  const [messageText, setMessageText] = useState('');
  
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [visitorToTransfer, setVisitorToTransfer] = useState<Visitor | null>(null);
  const [transferTargetOffice, setTransferTargetOffice] = useState<number | null>(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [visitorToEdit, setVisitorToEdit] = useState<Visitor | null>(null);
  const [editStudentStatus, setEditStudentStatus] = useState<StudentStatus | null>(null);

  // --- Effects ---
  useEffect(() => {
    if ("Notification" in window && Notification.permission !== "granted") {
      Notification.requestPermission();
    }
    const unsubSettings = db.subscribeToSettings(setSettings);
    return () => unsubSettings();
  }, []);

  useEffect(() => {
    const unsubVisitors = db.subscribeToVisitors((allVisitors, changes) => {
      // Logic: Show visitors assigned to this office OR visitors currently waiting (global pool logic dependent)
      // For now: Show visitors assigned to this office.
      const officeVisitors = allVisitors.filter(v => v.officeNumber === officeId);
      setVisitors(officeVisitors);

      if (isFirstLoad.current) {
        isFirstLoad.current = false;
        return;
      }

      changes.forEach(change => {
        if ((change.type === 'modified' || change.type === 'added') && 
            change.doc.officeNumber === officeId && 
            change.doc.status === VisitorStatus.WAITING) {
             
             setToast({ message: `زائر جديد: ${change.doc.name}`, type: 'success' });
             const audio = new Audio("https://codeskulptor-demos.commondatastorage.googleapis.com/pang/pop.mp3");
             audio.volume = 0.5;
             audio.play().catch(() => {});
             
             if (Notification.permission === "granted") {
               new Notification("زائر جديد", { body: `تم تعيين ${change.doc.name} إلى مكتبك` }); 
             }
        }
      });
    });

    db.updateOfficeStatus(officeId, OfficeStatus.AVAILABLE);

    return () => {
      unsubVisitors();
      db.updateOfficeStatus(officeId, OfficeStatus.OFFLINE);
    };
  }, [officeId]);

  // --- Logic ---

  const handleStatusChange = async (status: OfficeStatus) => {
    setCurrentStatus(status);
    await db.updateOfficeStatus(officeId, status);
  };

  const handleStudentStatusChange = async (visitorId: string, newStatus: string) => {
    try {
      await db.updateVisitor(visitorId, { studentStatus: newStatus as StudentStatus });
      setToast({ message: 'تم تحديث حالة الطالب', type: 'success' });
    } catch (e) {
      setToast({ message: 'حدث خطأ', type: 'error' });
    }
  };

  const handleCallNext = async () => {
    // Only call visitors assigned to this office who are waiting
    const nextVisitor = visitors
      .filter(v => v.status === VisitorStatus.WAITING)
      .sort((a, b) => a.timestamp - b.timestamp)[0];

    if (!nextVisitor) {
      setToast({ message: 'لا يوجد زوار في الانتظار حالياً لهذا المكتب', type: 'error' });
      return;
    }

    try {
      await db.updateVisitor(nextVisitor.id, {
        status: VisitorStatus.CALLED,
        calledAt: Date.now()
      });
      handleStatusChange(OfficeStatus.BUSY);
      setToast({ message: `تم استدعاء ${nextVisitor.name}`, type: 'success' });
    } catch (e) {
      setToast({ message: 'حدث خطأ', type: 'error' });
    }
  };

  const handleRecall = async (visitor: Visitor) => {
     try {
       await db.updateVisitor(visitor.id, { calledAt: Date.now() }); 
       setToast({ message: `تم إعادة استدعاء ${visitor.name}`, type: 'success' });
     } catch(e) { console.error(e); }
  };

  const handleCompleteService = async (visitor: Visitor) => {
    if (!visitor.calledAt) return;
    try {
      await db.updateVisitor(visitor.id, {
        status: VisitorStatus.COMPLETED,
        completedAt: Date.now()
      });
      handleStatusChange(OfficeStatus.AVAILABLE);
      setToast({ message: `تم إنهاء خدمة ${visitor.name}`, type: 'success' });
    } catch (e) { console.error(e); }
  };

  // Transfer Logic
  const openTransferModal = (visitor: Visitor) => {
    setVisitorToTransfer(visitor);
    setTransferTargetOffice(null);
    setIsTransferModalOpen(true);
  };

  const executeTransfer = async () => {
    if (!visitorToTransfer || !transferTargetOffice) return;
    try {
      await db.updateVisitor(visitorToTransfer.id, {
        officeNumber: transferTargetOffice,
        status: VisitorStatus.WAITING,
      });
      setToast({ message: `تم تحويل ${visitorToTransfer.name} إلى مكتب ${transferTargetOffice}`, type: 'success' });
      setIsTransferModalOpen(false);
      // If we transferred the active visitor, free up the office
      if (visitorToTransfer.status === VisitorStatus.CALLED) {
         handleStatusChange(OfficeStatus.AVAILABLE);
      }
    } catch (e) {
      setToast({ message: 'حدث خطأ أثناء التحويل', type: 'error' });
    }
  };

  // Message Logic
  const openMessageModal = (visitor: Visitor) => { 
      setSelectedVisitor(visitor); 
      setMessageText(`مرحباً ${visitor.name}،\nيرجى التوجه لمكتب ${officeId} لاستكمال إجراءاتك.`); 
      setIsMsgModalOpen(true); 
  };
  
  const sendWhatsApp = () => {
    if (!selectedVisitor) return;
    let phone = selectedVisitor.phone.replace(/\D/g, ''); 
    if (!selectedVisitor.phone.startsWith('+')) {
       if (phone.startsWith('00')) phone = phone.substring(2);
       if (phone.startsWith('0')) phone = phone.substring(1);
       if (!phone.startsWith('962')) phone = '962' + phone;
    }
    const encodedMessage = encodeURIComponent(messageText);
    window.open(`https://wa.me/${phone}?text=${encodedMessage}`, '_blank');
    setIsMsgModalOpen(false);
  };

  // Edit Logic
  const openEditModal = (visitor: Visitor) => {
    setVisitorToEdit(visitor);
    setEditStudentStatus(visitor.studentStatus || null);
    setIsEditModalOpen(true);
  };

  const saveEdit = async () => {
    if (!visitorToEdit) return;
    try {
      await db.updateVisitor(visitorToEdit.id, { 
        studentStatus: editStudentStatus as StudentStatus 
      });
      setToast({ message: 'تم حفظ التعديلات بنجاح', type: 'success' });
      setIsEditModalOpen(false);
    } catch(e) {
      setToast({ message: 'فشل الحفظ', type: 'error' });
    }
  };

  // Export Logic
  const exportToCSV = () => {
    const headers = ['الاسم', 'الهاتف', 'نوع الزيارة', 'البرنامج', 'حالة الطالب', 'وقت الوصول', 'الحالة'];
    const rows = filteredVisitors.map(v => [
      v.name,
      v.phone,
      v.visitType,
      v.program || '-',
      v.studentStatus || 'غير محدد',
      new Date(v.timestamp).toLocaleString('ar-JO'),
      v.status
    ]);

    const bom = "\uFEFF";
    const csvContent = "data:text/csv;charset=utf-8," + bom + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `سجل_مكتب_${officeId}_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- Filtering Logic ---
  const isSameDay = (date1: Date, date2: Date) => {
    return date1.getFullYear() === date2.getFullYear() &&
           date1.getMonth() === date2.getMonth() &&
           date1.getDate() === date2.getDate();
  };

  const filteredVisitors = useMemo(() => {
    return visitors.filter(v => {
      // 1. Date Filter
      let dateMatch = true;
      const vDate = new Date(v.timestamp);
      
      if (dateFilterType === 'TODAY') {
        dateMatch = isSameDay(vDate, new Date());
      } else if (dateFilterType === 'SPECIFIC') {
        dateMatch = isSameDay(vDate, new Date(specificDate));
      }
      // 'ALL' implies no date filtering

      // 2. Text Search
      const matchesSearch = v.name.includes(searchTerm) || v.phone.includes(searchTerm);
      
      // 3. Dropdowns
      const matchesProgram = programFilter === 'ALL' || v.program === programFilter;
      const matchesVisitType = visitTypeFilter === 'ALL' || v.visitType === visitTypeFilter;
      const matchesStudentStatus = studentStatusFilter === 'ALL' || v.studentStatus === studentStatusFilter;
      
      return dateMatch && matchesSearch && matchesProgram && matchesVisitType && matchesStudentStatus;
    });
  }, [visitors, dateFilterType, specificDate, searchTerm, programFilter, visitTypeFilter, studentStatusFilter]);

  const activeVisitor = visitors.find(v => v.status === VisitorStatus.CALLED);
  const waitingCount = visitors.filter(v => v.status === VisitorStatus.WAITING).length;
  const servedCount = visitors.filter(v => v.status === VisitorStatus.COMPLETED).length;

  const resetFilters = () => {
      setSearchTerm('');
      setDateFilterType('TODAY');
      setProgramFilter('ALL');
      setVisitTypeFilter('ALL');
      setStudentStatusFilter('ALL');
  };

  const employeeName = useMemo(() => {
    return settings.offices?.find(o => o.id === officeId)?.employeeName;
  }, [settings.offices, officeId]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans relative">
      <BroadcastOverlay broadcast={settings.broadcast} />
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <ChatWidget currentUser={`office-${officeId}`} userName={employeeName || `موظف ${officeId}`} />

      {/* --- HEADER --- */}
      <header className="bg-white px-6 py-4 shadow-sm border-b border-gray-200 flex flex-col md:flex-row justify-between items-center sticky top-0 z-30 gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-gradient-to-br from-uni-600 to-uni-800 rounded-xl flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-uni-200">
            {officeId}
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">مكتب رقم {officeId}</h1>
            <p className="text-sm text-uni-600 font-bold">{employeeName || 'الموظف المناوب'}</p>
          </div>
        </div>

        {/* Status Toggles */}
        <div className="flex items-center bg-gray-100 p-1 rounded-xl shadow-inner">
          {Object.entries(STATUS_CONFIG).map(([status, config]) => (
            <button key={status} onClick={() => handleStatusChange(status as OfficeStatus)} className={`px-4 py-2 rounded-lg font-bold text-sm transition-all flex items-center gap-2 ${currentStatus === status ? `${config.color} text-white shadow-md` : 'text-gray-500 hover:bg-gray-200'}`}>
              {config.label}
            </button>
          ))}
        </div>

        {/* Stats Mini Cards */}
        <div className="flex items-center gap-3 hidden xl:flex">
             <div className="px-5 py-2 bg-yellow-50 text-yellow-700 rounded-xl text-center border border-yellow-100 shadow-sm">
                <span className="block text-xs font-bold opacity-70">في الانتظار</span>
                <span className="block text-xl font-black">{waitingCount}</span>
             </div>
             <div className="px-5 py-2 bg-green-50 text-green-700 rounded-xl text-center border border-green-100 shadow-sm">
                <span className="block text-xs font-bold opacity-70">تم خدمتهم</span>
                <span className="block text-xl font-black">{servedCount}</span>
             </div>
             <div className="px-5 py-2 bg-purple-50 text-purple-700 rounded-xl text-center border border-purple-100 shadow-sm">
                <span className="block text-xs font-bold opacity-70">الكل</span>
                <span className="block text-xl font-black">{visitors.length}</span>
             </div>
        </div>

        <button onClick={onLogout} className="p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors border border-transparent hover:border-red-100"><LogOut size={20} /></button>
      </header>

      {/* --- MAIN CONTENT --- */}
      <main className="flex-1 p-4 md:p-6 overflow-y-auto max-w-[1800px] mx-auto w-full space-y-6">
        
        {/* 1. ACTIVE SESSION CARD (If someone is CALLED) */}
        {activeVisitor && (
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden animate-in slide-in-from-top-4 relative ring-1 ring-green-100">
                <div className="absolute top-0 right-0 left-0 h-1 bg-green-500"></div>
                <div className="p-6 flex flex-col xl:flex-row gap-6 items-center justify-between">
                    
                    {/* Visitor Info */}
                    <div className="flex items-center gap-6 w-full xl:w-auto">
                        <div className="relative">
                           <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center border-4 border-green-100 shadow-inner">
                              <User size={48} className="text-green-600" />
                           </div>
                           <div className="absolute -bottom-2 -right-2 bg-green-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md border-2 border-white">
                              الزائر الحالي
                           </div>
                        </div>
                        <div>
                            <h2 className="text-3xl font-black text-gray-800 mb-2">{activeVisitor.name}</h2>
                            <div className="flex flex-wrap gap-3 text-sm text-gray-600 font-medium">
                                <span className="px-3 py-1 bg-gray-100 rounded-lg flex items-center gap-2"><Clock size={14}/> وقت الاستدعاء: {new Date(activeVisitor.calledAt!).toLocaleTimeString('ar-JO')}</span>
                                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-lg flex items-center gap-2 border border-blue-100"><Briefcase size={14}/> {activeVisitor.visitType}</span>
                                {activeVisitor.program && <span className="px-3 py-1 bg-purple-50 text-purple-700 rounded-lg flex items-center gap-2 border border-purple-100"><GraduationCap size={14}/> {activeVisitor.program}</span>}
                            </div>
                        </div>
                    </div>

                    {/* Quick Actions (Status) */}
                    <div className="flex-1 w-full xl:max-w-xl bg-gray-50 p-4 rounded-xl border border-gray-200">
                         <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide">تحديث حالة الطالب الفورية:</label>
                         <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                            {Object.values(StudentStatus).map((status) => (
                                <button 
                                  key={status}
                                  onClick={() => handleStudentStatusChange(activeVisitor.id, status)}
                                  className={`py-2 px-1 text-[11px] md:text-xs font-bold rounded-lg border transition-all shadow-sm ${activeVisitor.studentStatus === status ? 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-200' : 'bg-white border-gray-200 text-gray-600 hover:bg-white hover:border-blue-300'}`}
                                >
                                    {status}
                                </button>
                            ))}
                         </div>
                    </div>

                    {/* Main Actions */}
                    <div className="flex flex-wrap items-center justify-end gap-3 w-full xl:w-auto">
                        <button onClick={() => handleRecall(activeVisitor)} className="p-4 bg-orange-50 text-orange-600 rounded-xl hover:bg-orange-100 border border-orange-200 shadow-sm" title="إعادة استدعاء"><RotateCcw size={20}/></button>
                        <button onClick={() => openMessageModal(activeVisitor)} className="p-4 bg-green-50 text-green-600 rounded-xl hover:bg-green-100 border border-green-200 shadow-sm" title="إرسال واتساب"><MessageCircle size={20}/></button>
                        <button onClick={() => openTransferModal(activeVisitor)} className="p-4 bg-purple-50 text-purple-600 rounded-xl hover:bg-purple-100 border border-purple-200 shadow-sm" title="تحويل"><ArrowRightLeft size={20}/></button>
                        <button onClick={() => handleCompleteService(activeVisitor)} className="px-8 py-4 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 shadow-lg shadow-green-200 active:scale-95 transition-all flex items-center gap-2">
                            <CheckCircle size={20} /> إنهاء الخدمة
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* 2. CALL NEXT BUTTON (If no active session) */}
        {!activeVisitor && (
            <button 
                onClick={handleCallNext} 
                disabled={waitingCount === 0}
                className={`w-full py-8 rounded-2xl shadow-sm border-2 border-dashed transition-all flex items-center justify-center gap-6 group relative overflow-hidden
                ${waitingCount > 0 
                    ? 'bg-white border-uni-300 hover:border-uni-500 hover:bg-uni-50 hover:shadow-md cursor-pointer' 
                    : 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'}`}
            >
                <div className={`p-4 rounded-full transition-colors shadow-lg ${waitingCount > 0 ? 'bg-uni-600 text-white group-hover:scale-110 group-hover:rotate-3' : 'bg-gray-200'}`}>
                    <Play size={40} fill="currentColor" className={waitingCount > 0 ? 'ml-1' : ''} />
                </div>
                <div className="text-right z-10">
                    <h3 className={`text-3xl font-black ${waitingCount > 0 ? 'text-uni-800' : 'text-gray-400'}`}>استدعاء الزائر التالي</h3>
                    <p className="text-base font-bold opacity-60 mt-1">يوجد {waitingCount} زائر في قائمة الانتظار</p>
                </div>
            </button>
        )}

        {/* 3. ADVANCED FILTERS & TOOLS */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 space-y-5">
             <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-4">
                 <div className="flex items-center gap-2 text-gray-800 font-bold text-lg">
                     <div className="p-2 bg-uni-50 rounded-lg text-uni-600"><Filter size={20} /></div>
                     سجل الزوار والبحث المتقدم
                 </div>
                 
                 <div className="flex items-center gap-3">
                    <button onClick={resetFilters} className="px-4 py-2 text-sm font-bold text-red-500 bg-red-50 hover:bg-red-100 rounded-lg transition-colors flex items-center gap-2">
                         <X size={16} /> مسح الفلاتر
                    </button>
                    <button onClick={exportToCSV} className="px-5 py-2 text-sm font-bold text-green-700 bg-green-50 hover:bg-green-100 border border-green-200 rounded-lg transition-colors flex items-center gap-2 shadow-sm">
                         <FileSpreadsheet size={18} /> تصدير إلى Excel
                    </button>
                 </div>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
                 {/* Search - 3 cols */}
                 <div className="lg:col-span-3 relative">
                     <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                     <input 
                        type="text" 
                        placeholder="بحث بالاسم أو الهاتف..." 
                        value={searchTerm} 
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pr-10 pl-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-uni-100 outline-none text-sm transition-all text-black"
                      />
                 </div>

                 {/* Date - 3 cols */}
                 <div className="lg:col-span-3 flex bg-gray-50 rounded-xl border border-gray-200 p-1">
                     <button onClick={() => setDateFilterType('TODAY')} className={`flex-1 py-1 text-xs font-bold rounded-lg transition-all ${dateFilterType === 'TODAY' ? 'bg-white text-uni-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>اليوم</button>
                     <button onClick={() => setDateFilterType('ALL')} className={`flex-1 py-1 text-xs font-bold rounded-lg transition-all ${dateFilterType === 'ALL' ? 'bg-white text-uni-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>الكل</button>
                     <div className="relative flex-1">
                        <input 
                            type="date" 
                            value={specificDate} 
                            onChange={(e) => { setSpecificDate(e.target.value); setDateFilterType('SPECIFIC'); }}
                            className={`w-full h-full bg-transparent border-none outline-none text-xs font-bold px-2 text-center ${dateFilterType === 'SPECIFIC' ? 'text-uni-700' : 'text-gray-400'}`}
                        />
                     </div>
                 </div>

                 {/* Filters - 6 cols */}
                 <div className="lg:col-span-2">
                    <select value={programFilter} onChange={(e) => setProgramFilter(e.target.value as any)} className="w-full px-3 py-3 bg-white border border-gray-200 rounded-xl outline-none text-sm font-medium text-gray-600 focus:ring-2 focus:ring-uni-100">
                        <option value="ALL">جميع البرامج</option>
                        {Object.values(ProgramType).map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                 </div>
                 <div className="lg:col-span-2">
                    <select value={visitTypeFilter} onChange={(e) => setVisitTypeFilter(e.target.value as any)} className="w-full px-3 py-3 bg-white border border-gray-200 rounded-xl outline-none text-sm font-medium text-gray-600 focus:ring-2 focus:ring-uni-100">
                        <option value="ALL">كل أنواع الزيارات</option>
                        {Object.values(VisitType).map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                 </div>
                 <div className="lg:col-span-2">
                    <select value={studentStatusFilter} onChange={(e) => setStudentStatusFilter(e.target.value as any)} className="w-full px-3 py-3 bg-white border border-gray-200 rounded-xl outline-none text-sm font-medium text-gray-600 focus:ring-2 focus:ring-uni-100">
                        <option value="ALL">جميع الحالات</option>
                        {Object.values(StudentStatus).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                 </div>
             </div>
        </div>

        {/* 4. DATA TABLE */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
             <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
                <h3 className="font-bold text-gray-700">نتائج البحث</h3>
                <span className="text-xs font-bold bg-white border px-2 py-1 rounded text-gray-500">العدد: {filteredVisitors.length}</span>
             </div>
             <div className="overflow-x-auto">
               <table className="w-full text-right">
                 <thead className="bg-gray-50 text-gray-500 font-bold border-b border-gray-200 text-xs uppercase">
                   <tr>
                     <th className="px-6 py-4">#</th>
                     <th className="px-6 py-4">وقت الوصول</th>
                     <th className="px-6 py-4">بيانات الزائر</th>
                     <th className="px-6 py-4">التفاصيل</th>
                     <th className="px-6 py-4">حالة الطالب</th>
                     <th className="px-6 py-4">وضع الزيارة</th>
                     <th className="px-6 py-4 text-center">الإجراءات</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-gray-100">
                   {filteredVisitors.filter(v => v.status !== VisitorStatus.CALLED).map((visitor, idx) => (
                     <tr key={visitor.id} className="hover:bg-gray-50 transition-colors group">
                       <td className="px-6 py-4 text-gray-400 font-mono text-xs">{idx + 1}</td>
                       <td className="px-6 py-4">
                           <div className="flex flex-col">
                               <div className="flex items-center gap-2 text-gray-800 font-bold text-sm">
                                   <Clock size={14} className="text-gray-400"/>
                                   {new Date(visitor.timestamp).toLocaleTimeString('ar-JO', {hour: '2-digit', minute:'2-digit'})}
                               </div>
                               <span className="text-[10px] text-gray-400 mr-6">{new Date(visitor.timestamp).toLocaleDateString('ar-JO')}</span>
                           </div>
                       </td>
                       <td className="px-6 py-4">
                           <div>
                               <p className="font-bold text-gray-800 text-sm">{visitor.name}</p>
                               <p className="text-xs text-gray-400 dir-ltr font-mono">{visitor.phone}</p>
                           </div>
                       </td>
                       <td className="px-6 py-4">
                           <div className="flex flex-col gap-1 items-start">
                               {visitor.program ? (
                                   <span className="text-[10px] px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-md font-bold flex items-center gap-1"><GraduationCap size={10}/> {visitor.program}</span>
                               ) : <span className="text-[10px] text-gray-400">-</span>}
                               <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold flex items-center gap-1 border ${visitor.visitType === VisitType.SECOND ? 'bg-pink-50 text-pink-700 border-pink-100' : 'bg-gray-50 text-gray-600 border-gray-100'}`}>
                                   <Briefcase size={10}/> {visitor.visitType}
                               </span>
                           </div>
                       </td>
                       <td className="px-6 py-4">
                            {visitor.studentStatus ? (
                                <span className="inline-block px-2 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
                                    {visitor.studentStatus}
                                </span>
                            ) : (
                                <span className="text-gray-400 text-xs">غير محدد</span>
                            )}
                       </td>
                       <td className="px-6 py-4">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                visitor.status === VisitorStatus.COMPLETED ? 'bg-green-50 text-green-700 border-green-200' :
                                visitor.status === VisitorStatus.WAITING ? 'bg-yellow-50 text-yellow-700 border-yellow-200' : 'bg-gray-50 text-gray-600 border-gray-200'
                            }`}>
                                {visitor.status}
                            </span>
                       </td>
                       <td className="px-6 py-4">
                           <div className="flex items-center justify-center gap-2">
                                <button onClick={() => openEditModal(visitor)} className="p-2 bg-white border border-gray-200 text-gray-600 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 rounded-lg transition-colors" title="تعديل الحالة"><Edit size={16}/></button>
                                <button onClick={() => openMessageModal(visitor)} className="p-2 bg-white border border-gray-200 text-gray-600 hover:bg-green-50 hover:text-green-600 hover:border-green-200 rounded-lg transition-colors" title="واتساب"><MessageCircle size={16}/></button>
                                <button onClick={() => openTransferModal(visitor)} className="p-2 bg-white border border-gray-200 text-gray-600 hover:bg-purple-50 hover:text-purple-600 hover:border-purple-200 rounded-lg transition-colors" title="تحويل"><ArrowRightLeft size={16}/></button>
                           </div>
                       </td>
                     </tr>
                   ))}
                   {filteredVisitors.filter(v => v.status !== VisitorStatus.CALLED).length === 0 && (
                       <tr>
                           <td colSpan={7} className="py-12 text-center text-gray-400">
                               <div className="flex flex-col items-center gap-2">
                                   <Search size={32} className="opacity-20"/>
                                   <p>لا توجد نتائج مطابقة للفلاتر</p>
                               </div>
                           </td>
                       </tr>
                   )}
                 </tbody>
               </table>
             </div>
        </div>
      </main>

      {/* MODALS */}
      <Modal isOpen={isMsgModalOpen} onClose={() => setIsMsgModalOpen(false)} title="إرسال رسالة واتساب">
          <div className="space-y-4">
              <div className="bg-green-50 p-3 rounded-lg border border-green-100 text-green-800 text-sm">
                  سيتم فتح تطبيق واتساب لإرسال الرسالة التالية إلى <strong>{selectedVisitor?.name}</strong>
              </div>
              <textarea value={messageText} onChange={e=>setMessageText(e.target.value)} className="w-full h-32 border border-gray-300 p-3 rounded-xl focus:ring-2 focus:ring-green-500 outline-none resize-none" placeholder="نص الرسالة..."/>
              <button onClick={sendWhatsApp} className="w-full bg-green-600 text-white py-3 rounded-xl font-bold hover:bg-green-700 flex items-center justify-center gap-2"><Send size={18}/> إرسال الآن</button>
          </div>
      </Modal>

      <Modal isOpen={isTransferModalOpen} onClose={() => setIsTransferModalOpen(false)} title="تحويل الزائر">
          <div className="space-y-6">
              <p className="text-gray-600 text-center">اختر المكتب الذي تود تحويل <strong>{visitorToTransfer?.name}</strong> إليه:</p>
              <div className="grid grid-cols-3 gap-3 max-h-60 overflow-y-auto">
                 {(settings.offices || []).filter(o => o.id !== officeId).map((office) => (
                    <button key={office.id} onClick={() => setTransferTargetOffice(office.id)} className={`p-4 rounded-xl border-2 font-bold flex flex-col items-center gap-1 transition-all ${transferTargetOffice === office.id ? 'border-uni-600 bg-uni-50 text-uni-700' : 'border-gray-200 hover:bg-gray-50'}`}>
                        <span className="text-xl">{office.id}</span>
                        <span className="text-[10px] text-gray-400">{office.employeeName}</span>
                    </button>
                 ))}
              </div>
              <button onClick={executeTransfer} disabled={!transferTargetOffice} className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">تأكيد التحويل</button>
          </div>
      </Modal>

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="تعديل حالة الطالب">
          <div className="space-y-6">
              <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                  <p className="text-sm text-gray-500 mb-1">الطالب</p>
                  <p className="font-bold text-gray-800 text-lg">{visitorToEdit?.name}</p>
              </div>
              
              <div>
                  <label className="block text-gray-700 font-bold mb-3">اختر الحالة الجديدة:</label>
                  <div className="grid grid-cols-2 gap-3">
                      {Object.values(StudentStatus).map((status) => (
                          <button
                              key={status}
                              onClick={() => setEditStudentStatus(status)}
                              className={`p-3 rounded-xl border-2 font-bold text-sm transition-all ${editStudentStatus === status ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                          >
                              {status}
                          </button>
                      ))}
                  </div>
              </div>

              <div className="flex gap-3 pt-2">
                  <button onClick={saveEdit} className="flex-1 py-3 bg-uni-600 text-white rounded-xl font-bold hover:bg-uni-700 shadow-lg active:scale-95 flex items-center justify-center gap-2">
                      <Save size={18} /> حفظ التغييرات
                  </button>
                  <button onClick={() => setIsEditModalOpen(false)} className="px-6 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200">
                      إلغاء
                  </button>
              </div>
          </div>
      </Modal>
    </div>
  );
};
