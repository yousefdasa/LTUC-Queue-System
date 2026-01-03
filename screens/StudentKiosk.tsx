

import React, { useState, useEffect } from 'react';
import { db } from '../services/db';
import { VisitType, ProgramType, Visitor, SystemSettings } from '../types';
import { VirtualKeyboard } from '../components/VirtualKeyboard';
import { User, Phone, Briefcase, HelpCircle, CheckCircle, GraduationCap, AlertCircle, ChevronLeft, ChevronDown } from 'lucide-react';

interface StudentKioskProps {
  onAdminLogin: (view: 'admin' | 'employee', officeId?: number) => void;
}

const COUNTRY_CODES = [
  { code: '+962', flag: '🇯🇴', label: 'الأردن' },
  { code: '+966', flag: '🇸🇦', label: 'السعودية' },
  { code: '+971', flag: '🇦🇪', label: 'الإمارات' },
  { code: '+964', flag: '🇮🇶', label: 'العراق' },
  { code: '+970', flag: '🇵🇸', label: 'فلسطين' },
  { code: '+965', flag: '🇰🇼', label: 'الكويت' },
  { code: '+974', flag: '🇶🇦', label: 'قطر' },
  { code: '+973', flag: '🇧🇭', label: 'البحرين' },
  { code: '+968', flag: '🇴🇲', label: 'عمان' },
  { code: '+20', flag: '🇪🇬', label: 'مصر' },
  { code: '+963', flag: '🇸🇾', label: 'سوريا' },
  { code: '+961', flag: '🇱🇧', label: 'لبنان' },
];

export const StudentKiosk: React.FC<StudentKioskProps> = ({ onAdminLogin }) => {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('+962');
  const [visitType, setVisitType] = useState<VisitType | null>(null);
  const [prevOffice, setPrevOffice] = useState<number | null>(null);
  const [calledCenter, setCalledCenter] = useState<boolean | null>(null);
  const [program, setProgram] = useState<ProgramType | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [existingUser, setExistingUser] = useState<Visitor | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [settings, setSettings] = useState<SystemSettings>({
    kioskTitle: 'أهلاً بك في كلية لومينوس الجامعية التقنية',
    kioskSubtitle: 'نظام الاستقبال الذكي',
    whatsappMessageTemplate: '',
    offices: []
  });

  useEffect(() => {
    // Subscribe to global settings
    const unsub = db.subscribeToSettings(setSettings);
    return () => unsub();
  }, []);

  // Reset all state to initial values
  const resetKiosk = () => {
    setName('');
    setPhone('');
    setCountryCode('+962');
    setVisitType(null);
    setPrevOffice(null);
    setCalledCenter(null);
    setProgram(null);
    setExistingUser(null);
    setError(null);
    setLoading(false);
    setStep(1);
  };

  // Clear error on input change
  useEffect(() => {
    if (error) setError(null);
  }, [name, phone]);

  // Keyboard Helpers
  const handleKey = (key: string, field: 'name' | 'phone') => {
    if (field === 'name') setName(prev => prev + key);
    if (field === 'phone' && phone.length < 15) setPhone(prev => prev + key);
  };

  const handleDelete = (field: 'name' | 'phone') => {
    if (field === 'name') setName(prev => prev.slice(0, -1));
    if (field === 'phone') setPhone(prev => prev.slice(0, -1));
  };

  const getFormattedPhone = () => {
    let cleanPhone = phone;
    // Remove leading zero if present when combined with country code
    if (cleanPhone.startsWith('0')) {
      cleanPhone = cleanPhone.substring(1);
    }
    return `${countryCode}${cleanPhone}`;
  };

  // Step 1: Name Submit
  const handleNameSubmit = () => {
    const trimmedName = name.trim().toLowerCase();
    if (!trimmedName) return;
    
    // Check for Admin Login
    if (trimmedName === 'admin') {
      onAdminLogin('admin');
      return;
    }

    // Check for Office Login (office1 to office7)
    const officeMatch = trimmedName.match(/^office([0-9]+)$/);
    if (officeMatch) {
      const officeId = parseInt(officeMatch[1]);
      onAdminLogin('employee', officeId);
      return;
    }
    
    // Normal User Flow
    const parts = name.trim().split(' ').filter(part => part.length > 0);
    if (parts.length < 2) {
      setError("الرجاء إدخال الاسم الأول واسم العائلة (مقطعين على الأقل)");
      return;
    }
    setStep(2);
  };

  // Step 2: Phone Submit & Check
  const handlePhoneSubmit = async () => {
    if (phone.length < 8) {
      setError("رقم الهاتف قصير جداً");
      return;
    }
    
    setLoading(true);
    const formattedPhone = getFormattedPhone();
    const found = await db.findVisitorByPhone(formattedPhone);

    if (found) {
      await db.addVisitor({
        name: found.name,
        phone: found.phone, // Use stored phone
        visitType: VisitType.SECOND,
        program: found.program || undefined,
        officeNumber: found.officeNumber ?? null, 
        contactedCallCenter: found.contactedCallCenter ?? false,
      });

      setExistingUser(found);
      setLoading(false);
      setStep(100); 
    } else {
      setLoading(false);
      setStep(3);
    }
  };

  // Final Submission
  const submitData = async (finalData: Partial<Visitor>) => {
    setLoading(true);
    
    const formattedPhone = getFormattedPhone();
    const visitorData = {
      name,
      phone: formattedPhone,
      visitType: visitType!,
      contactedCallCenter: calledCenter || false,
      program: program || undefined,
      officeNumber: prevOffice ?? null,
      ...finalData
    };
    
    await db.addVisitor(visitorData as any);
    setLoading(false);
    setStep(6); 
    
    setTimeout(() => {
      resetKiosk();
    }, 6000);
  };

  // --- Common UI Components ---

  const Header = () => (
    <div className="mb-4 md:mb-8 text-center animate-float">
      <h1 className="text-3xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-uni-800 to-uni-600 mb-2 drop-shadow-sm">
        {settings.kioskTitle}
      </h1>
      <p className="text-lg md:text-xl text-gray-500 font-medium tracking-wide">{settings.kioskSubtitle}</p>
    </div>
  );

  const BackButton = ({ onClick }: { onClick: () => void }) => (
    <button 
      onClick={onClick}
      className="absolute top-8 right-8 p-3 bg-white rounded-full shadow-md text-gray-500 hover:text-uni-600 hover:bg-uni-50 transition-all active:scale-90"
    >
      <ChevronLeft size={28} className="transform rotate-180" /> {/* Mirrored icon for RTL */}
    </button>
  );

  // --- Screens ---

  // Step 1: Name
  if (step === 1) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 max-w-5xl mx-auto animate-fade-slide">
        <Header />
        
        <div className="w-full glass p-8 md:p-12 rounded-[3rem] shadow-2xl border border-white/50 relative overflow-hidden">
          {/* Decorative background blob */}
          <div className="absolute -top-20 -left-20 w-40 h-40 bg-uni-100 rounded-full blur-3xl opacity-50 pointer-events-none"></div>

          <label className="block text-2xl md:text-3xl font-bold text-gray-800 mb-6 flex items-center gap-3">
            <div className="p-3 bg-uni-100 rounded-2xl text-uni-600 shadow-sm">
              <User size={32} />
            </div>
            الرجاء إدخال الاسم كامل
          </label>
          
          <div 
            className={`w-full h-24 bg-gray-50 border-2 rounded-[2rem] flex items-center px-8 text-3xl md:text-4xl font-bold text-gray-800 transition-all cursor-text shadow-inner ${error ? 'border-red-300 bg-red-50' : 'border-gray-200 focus-within:border-uni-500 focus-within:ring-4 focus-within:ring-uni-100/50'}`}
          >
            {name}<span className="animate-pulse text-accent-500 ml-1">|</span>
          </div>
          
          {error && (
            <div className="flex items-center gap-2 text-red-600 mt-4 bg-red-50 p-4 rounded-2xl animate-in fade-in slide-in-from-top-2 border border-red-100">
              <AlertCircle size={24} />
              <span className="font-bold text-lg">{error}</span>
            </div>
          )}
          
          <div className="mt-4">
            <VirtualKeyboard 
              mode="text" 
              onKeyPress={(k) => handleKey(k, 'name')} 
              onDelete={() => handleDelete('name')} 
            />
          </div>

          <button
            onClick={handleNameSubmit}
            disabled={name.length < 3}
            className="w-full mt-8 bg-gradient-to-r from-accent-500 to-accent-600 text-white h-24 rounded-[2rem] text-3xl font-bold hover:from-accent-600 hover:to-accent-700 active:scale-[0.99] active:translate-y-1 hover:shadow-xl hover:shadow-accent-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none shadow-lg"
          >
            التالي
          </button>
        </div>
      </div>
    );
  }

  // Step 2: Phone
  if (step === 2) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 max-w-4xl mx-auto animate-fade-slide">
        <BackButton onClick={() => setStep(1)} />
        <Header />
        
        <div className="w-full glass p-8 md:p-12 rounded-[3rem] shadow-2xl border border-white/50">
          <label className="block text-2xl md:text-3xl font-bold text-gray-800 mb-6 flex items-center gap-3">
            <div className="p-3 bg-uni-100 rounded-2xl text-uni-600 shadow-sm">
              <Phone size={32} />
            </div>
            رقم الهاتف
          </label>
          
          <div className="flex direction-ltr gap-4">
            <div className="relative w-40 h-24">
               <select 
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full h-full bg-uni-50 border-2 border-uni-100 rounded-[2rem] text-xl font-bold text-uni-800 appearance-none pl-4 pr-10 focus:outline-none focus:border-uni-500 text-center cursor-pointer shadow-sm"
                dir="ltr"
               >
                 {COUNTRY_CODES.map(c => (
                   <option key={c.code} value={c.code}>
                     {c.code} {c.label}
                   </option>
                 ))}
               </select>
               <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-uni-600">
                 <ChevronDown size={24} />
               </div>
            </div>
            
            <div className={`flex-1 h-24 bg-gray-50 border-2 rounded-[2rem] flex items-center px-8 text-4xl font-mono font-bold text-gray-800 tracking-wider shadow-inner ${error ? 'border-red-300 bg-red-50' : 'border-gray-200 focus-within:border-uni-500 focus-within:ring-4 focus-within:ring-uni-100/50'}`}>
              {phone}<span className="animate-pulse text-accent-500">|</span>
            </div>
          </div>
          
          {error && (
             <div className="flex items-center gap-2 text-red-600 mt-4 bg-red-50 p-4 rounded-2xl animate-in fade-in slide-in-from-top-2 border border-red-100">
              <AlertCircle size={24} />
              <span className="font-bold text-lg">{error}</span>
            </div>
          )}
          
          <div className="mt-4">
            <VirtualKeyboard 
              mode="numeric" 
              onKeyPress={(k) => handleKey(k, 'phone')} 
              onDelete={() => handleDelete('phone')} 
            />
          </div>

          <button
            onClick={handlePhoneSubmit}
            disabled={phone.length < 8 || loading}
            className="w-full mt-8 bg-gradient-to-r from-accent-500 to-accent-600 text-white h-24 rounded-[2rem] text-3xl font-bold hover:from-accent-600 hover:to-accent-700 active:scale-[0.99] active:translate-y-1 hover:shadow-xl hover:shadow-accent-500/30 transition-all disabled:opacity-50 flex items-center justify-center shadow-lg"
          >
            {loading ? <span className="animate-spin h-10 w-10 border-4 border-white border-t-transparent rounded-full"></span> : 'التالي'}
          </button>
        </div>
      </div>
    );
  }

  // Step 3: Visit Type
  if (step === 3) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 max-w-4xl mx-auto animate-fade-slide">
         <BackButton onClick={() => setStep(2)} />
         <h2 className="text-4xl font-extrabold text-uni-900 mb-10 drop-shadow-sm">سبب الزيارة</h2>
         <div className="grid grid-cols-2 gap-8 w-full">
            {[VisitType.FIRST, VisitType.SECOND].map((type) => (
              <button
                key={type}
                onClick={() => {
                  setVisitType(type);
                  if (type === VisitType.SECOND) {
                    setStep(31);
                  } else {
                    setStep(4);
                  }
                }}
                className="h-80 bg-white rounded-[2.5rem] shadow-xl border-4 border-transparent hover:border-uni-500 hover:shadow-2xl hover:bg-uni-50 transition-all duration-300 flex flex-col items-center justify-center gap-8 group active:scale-95 active:shadow-inner"
              >
                <div className="w-40 h-40 rounded-full bg-uni-50 group-hover:bg-white flex items-center justify-center transition-colors shadow-inner">
                  {type === VisitType.FIRST ? 
                    <User size={80} className="text-uni-600 group-hover:scale-110 transition-transform duration-300"/> : 
                    <Briefcase size={80} className="text-accent-500 group-hover:scale-110 transition-transform duration-300"/>
                  }
                </div>
                <span className="text-4xl font-bold text-gray-700 group-hover:text-uni-800">{type}</span>
              </button>
            ))}
         </div>
      </div>
    );
  }

  // Step 3.1: 2nd Visit Office Selection
  if (step === 31) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 max-w-5xl mx-auto animate-fade-slide">
        <BackButton onClick={() => setStep(3)} />
        <h2 className="text-4xl font-bold text-gray-800 mb-10 text-center leading-relaxed">
          اختر رقم المكتب الذي زرته سابقاً
          <br/>
          <span className="text-xl text-gray-500 font-normal mt-2 block">ساعدنا في توجيهك لنفس الموظف</span>
        </h2>
        <div className="grid grid-cols-4 gap-6 w-full max-h-[500px] overflow-y-auto p-2">
          {(settings.offices || []).map((office) => (
            <button
              key={office.id}
              onClick={() => {
                setPrevOffice(office.id);
                submitData({ officeNumber: office.id, visitType: VisitType.SECOND });
              }}
              className="aspect-square bg-white rounded-[2rem] shadow-lg border-b-4 border-gray-200 hover:border-accent-500 hover:bg-accent-50 flex flex-col items-center justify-center gap-2 transition-all active:scale-95 active:border-t-4 active:border-b-0"
            >
              <span className="text-5xl font-bold text-gray-700 hover:text-accent-600">{office.id}</span>
              <span className="text-xs text-gray-400 font-medium px-2 truncate max-w-full">{office.employeeName}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Step 4: Call Center
  if (step === 4) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 max-w-3xl mx-auto animate-fade-slide">
        <BackButton onClick={() => setStep(3)} />
        <div className="w-full glass p-12 rounded-[3rem] shadow-2xl text-center border border-white">
          <div className="w-32 h-32 bg-uni-50 rounded-full flex items-center justify-center mx-auto mb-10 shadow-sm">
            <HelpCircle size={80} className="text-uni-600" />
          </div>
          <h2 className="text-4xl font-bold text-gray-800 mb-12 leading-relaxed">
            هل تواصلت مع قسم <span className="text-uni-600">الكول سنتر</span> من قبل؟
          </h2>
          <div className="flex gap-8">
            <button
              onClick={() => { setCalledCenter(true); setStep(5); }}
              className="flex-1 h-32 bg-uni-600 text-white rounded-[2rem] text-4xl font-bold shadow-xl shadow-uni-600/30 hover:bg-uni-700 active:scale-95 transition-all hover:-translate-y-1"
            >
              نعم
            </button>
            <button
              onClick={() => { setCalledCenter(false); setStep(5); }}
              className="flex-1 h-32 bg-gray-100 text-gray-700 rounded-[2rem] text-4xl font-bold shadow-xl hover:bg-gray-200 active:scale-95 transition-all hover:-translate-y-1"
            >
              لا
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 5: Program Selection
  if (step === 5) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 max-w-6xl mx-auto animate-fade-slide">
        <BackButton onClick={() => setStep(4)} />
        <h2 className="text-4xl md:text-5xl font-extrabold text-uni-900 mb-12 flex items-center gap-5">
          <div className="p-4 bg-uni-100 rounded-3xl">
             <GraduationCap size={48} className="text-uni-600"/>
          </div>
          اختر البرنامج المهتم به
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 w-full">
          {Object.values(ProgramType).map((p) => (
            <button
              key={p}
              onClick={() => {
                setProgram(p);
                submitData({ program: p });
              }}
              className="h-48 bg-white p-6 rounded-[2.5rem] shadow-xl border-b-8 border-gray-100 hover:border-accent-500 hover:shadow-2xl hover:shadow-accent-100 transition-all flex items-center justify-center text-center group active:scale-[0.98] active:border-b-0 active:translate-y-2"
            >
              <span className="text-2xl md:text-3xl font-bold text-gray-700 group-hover:text-accent-600 leading-snug">{p}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Final Screen: Success
  if (step === 6) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center animate-in zoom-in duration-500">
        <div className="w-48 h-48 bg-green-100 rounded-full flex items-center justify-center mb-12 shadow-lg animate-bounce">
          <CheckCircle size={96} className="text-green-600" />
        </div>
        <h1 className="text-6xl font-extrabold text-uni-900 mb-8">شكراً لك، {name}</h1>
        <div className="bg-white p-10 rounded-[3rem] shadow-2xl max-w-2xl border border-gray-100">
          <p className="text-3xl text-gray-600 leading-relaxed font-medium">
            تم تسجيل دورك بنجاح.
            <br/>
             يرجى الانتظار، سيصلك إشعار عبر <span className="text-green-600 font-bold">الواتساب</span> برقم المكتب.
          </p>
        </div>
        <div className="mt-16 text-uni-600 font-bold text-2xl animate-pulse flex items-center gap-3">
          <div className="w-3 h-3 bg-uni-600 rounded-full"></div>
          جاري العودة للشاشة الرئيسية...
          <div className="w-3 h-3 bg-uni-600 rounded-full"></div>
        </div>
      </div>
    );
  }

  // Special Case: Existing User (Step 100)
  if (step === 100 && existingUser) {
    const officeInfo = settings.offices?.find(o => o.id === existingUser.officeNumber);

     return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center animate-fade-slide">
        <div className="w-full max-w-3xl bg-white p-16 rounded-[3rem] shadow-2xl border-t-8 border-uni-500 relative">
          <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-uni-500 rounded-full flex items-center justify-center border-8 border-white shadow-xl">
             <User size={60} className="text-white" />
          </div>

          <h1 className="text-5xl font-extrabold text-gray-900 mb-6 mt-10">أهلاً بعودتك، {existingUser.name}</h1>
          <p className="text-2xl text-gray-500 mb-10 font-medium">تم تسجيل وصولك في قائمة الانتظار تلقائياً</p>
          
          <div className="bg-gradient-to-br from-uni-50 to-white p-10 rounded-[2.5rem] mb-12 border border-uni-100 shadow-inner">
            <p className="text-uni-600 text-2xl mb-4 font-bold">رقم مكتبك السابق</p>
            <p className="text-8xl font-black text-uni-800 tracking-tighter">{existingUser.officeNumber || '?'}</p>
            {officeInfo && <p className="text-2xl text-gray-500 font-bold mt-2 pt-2 border-t border-uni-200/50">{officeInfo.employeeName}</p>}
          </div>

          <p className="text-3xl text-gray-800 font-bold mb-10 leading-relaxed">
            يرجى الانتظار، ستصلك رسالة واتساب للدخول لنفس المكتب.
          </p>
          
          <button 
            onClick={resetKiosk}
            className="w-full py-6 bg-gray-100 rounded-[2rem] text-gray-600 font-bold text-2xl hover:bg-gray-200 hover:text-gray-800 transition-all active:scale-95"
          >
            خروج
          </button>
        </div>
      </div>
    );
  }

  return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin h-16 w-16 border-8 border-uni-600 border-t-transparent rounded-full"></div></div>;
};
