

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { db } from '../services/db';
import { Visitor, VisitorStatus, BroadcastMessage, OfficeConfig } from '../types';
import { Clock, Volume2, VolumeX, Maximize, User } from 'lucide-react';

export const TVDisplay: React.FC = () => {
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [broadcast, setBroadcast] = useState<BroadcastMessage | null>(null);
  const [offices, setOffices] = useState<OfficeConfig[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isMuted, setIsMuted] = useState(false); // Browser blocks auto-audio usually
  const [hasInteracted, setHasInteracted] = useState(false);
  
  // Track last called visitor to trigger animation/sound
  const lastCalledIdRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize Audio
  useEffect(() => {
    audioRef.current = new Audio("https://codeskulptor-demos.commondatastorage.googleapis.com/assets/sounddogs/soundtrack.mp3"); // Simple chime
  }, []);

  // Clock Tick
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Data Subscription
  useEffect(() => {
    const unsubVisitors = db.subscribeToVisitors((data) => setVisitors(data));
    const unsubSettings = db.subscribeToSettings((data) => {
      setBroadcast(data.broadcast || null);
      setOffices(data.offices || []);
    });
    return () => {
      unsubVisitors();
      unsubSettings();
    }
  }, []);

  // Trigger Sound & Speech on New Call
  const calledVisitors = useMemo(() => 
    visitors.filter(v => v.status === VisitorStatus.CALLED).sort((a, b) => (b.calledAt || 0) - (a.calledAt || 0)), 
  [visitors]);

  const latestCalled = calledVisitors[0];

  useEffect(() => {
    if (latestCalled && latestCalled.id !== lastCalledIdRef.current) {
      lastCalledIdRef.current = latestCalled.id;
      
      if (hasInteracted && !isMuted) {
        playAnnouncement(latestCalled);
      }
    }
  }, [latestCalled, hasInteracted, isMuted, offices]);

  const playAnnouncement = async (visitor: Visitor) => {
    try {
      // 1. Play Chime
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        await audioRef.current.play();
      }

      // 2. Text to Speech (Wait 1s for chime)
      setTimeout(() => {
        const officeInfo = offices.find(o => o.id === visitor.officeNumber);
        const officeNamePart = officeInfo?.employeeName ? `مع ${officeInfo.employeeName}` : '';
        
        const utterance = new SpeechSynthesisUtterance();
        utterance.lang = 'ar-SA';
        utterance.rate = 0.9;
        utterance.text = `عميلنا الكريم، ${visitor.name}، يرجى التوجه إلى مكتب رقم ${visitor.officeNumber} ${officeNamePart}`;
        window.speechSynthesis.speak(utterance);
      }, 1500);

    } catch (e) {
      console.error("Audio play failed", e);
    }
  };

  const enableAudio = () => {
    setHasInteracted(true);
    setIsMuted(false);
    // Play silent sound to unlock audio context
    const audio = new Audio("");
    audio.play().catch(() => {});
  };

  const waitingList = useMemo(() => 
    visitors.filter(v => v.status === VisitorStatus.WAITING).reverse().slice(0, 5), 
  [visitors]);

  const currentOfficeInfo = latestCalled ? offices.find(o => o.id === latestCalled.officeNumber) : null;

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans overflow-hidden flex flex-col relative">
      
      {/* Interaction Overlay (to enable Audio) */}
      {!hasInteracted && (
        <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center backdrop-blur-sm">
          <button 
            onClick={enableAudio}
            className="px-8 py-4 bg-uni-600 rounded-2xl text-2xl font-bold hover:scale-105 transition-transform shadow-2xl animate-bounce"
          >
            اضغط هنا لتفعيل شاشة العرض والصوت
          </button>
        </div>
      )}

      {/* Header */}
      <header className="h-24 bg-gradient-to-r from-uni-900 to-gray-900 flex items-center justify-between px-8 border-b border-gray-800 shadow-lg z-10">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-white rounded-xl flex items-center justify-center text-uni-800 font-bold text-3xl shadow-lg">L</div>
          <div>
            <h1 className="text-2xl font-bold text-white tracking-wide">Luminus University College</h1>
            <p className="text-gray-400 text-sm font-medium">نظام الدور الذكي</p>
          </div>
        </div>
        
        {/* Scrolling Ticker if broadcast is active */}
        <div className="flex-1 mx-8 h-12 bg-black/30 rounded-lg overflow-hidden relative flex items-center border border-white/10">
           {broadcast?.active ? (
             <div className="whitespace-nowrap animate-marquee text-yellow-400 font-bold text-lg px-4 w-full">
                {broadcast.type === 'critical' && '⚠️ '} 
                {broadcast.message} 
                {broadcast.type === 'critical' && ' ⚠️'}
             </div>
           ) : (
             <div className="w-full text-center text-gray-500 text-sm font-medium">أهلاً بكم في حرم الكلية الجامعية التقنية - نسعد بخدمتكم</div>
           )}
        </div>

        <div className="flex items-center gap-6">
           <div className="text-left">
             <p className="text-3xl font-black font-mono leading-none">{currentTime.toLocaleTimeString('en-US', {hour12: false, hour: '2-digit', minute:'2-digit'})}</p>
             <p className="text-xs text-gray-400 text-right">{currentTime.toLocaleDateString('ar-JO')}</p>
           </div>
           <button onClick={() => setIsMuted(!isMuted)} className="p-2 rounded-full bg-white/10 hover:bg-white/20">
             {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
           </button>
        </div>
      </header>

      {/* Main Grid */}
      <main className="flex-1 grid grid-cols-12 gap-0">
        
        {/* Left: Queue Status (7 Cols) */}
        <div className="col-span-12 lg:col-span-4 bg-gray-800 flex flex-col border-l border-gray-700">
           
           {/* Current Call (Hero) */}
           <div className="flex-[2] p-6 flex flex-col border-b border-gray-700 bg-gradient-to-b from-uni-900/50 to-gray-800 relative overflow-hidden">
              <h2 className="text-gray-400 font-bold text-xl uppercase tracking-wider mb-4 flex items-center gap-2">
                <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
                الخدمة الحالية (Now Serving)
              </h2>
              
              {latestCalled ? (
                <div key={latestCalled.id} className="flex-1 flex flex-col items-center justify-center animate-in zoom-in duration-500">
                  <div className="text-8xl md:text-9xl font-black text-white mb-2 drop-shadow-[0_0_30px_rgba(168,85,247,0.5)] text-center leading-tight">
                    {latestCalled.name.split(' ')[0]} {/* First Name Only for layout safety */}
                  </div>
                  <div className="text-2xl text-uni-300 font-bold mb-8 opacity-80">{latestCalled.visitType}</div>
                  
                  <div className="bg-white text-gray-900 rounded-[2rem] px-12 py-6 flex flex-col items-center gap-2 shadow-2xl transform scale-110 min-w-[300px]">
                     <div className="flex items-center gap-6 w-full justify-center">
                        <div className="text-right">
                          <p className="text-gray-500 text-sm font-bold uppercase">تفضل إلى</p>
                          <p className="text-lg font-bold">مكتب رقم</p>
                        </div>
                        <div className="h-16 w-1 bg-gray-200"></div>
                        <div className="text-8xl font-black text-uni-700 font-mono">{latestCalled.officeNumber}</div>
                     </div>
                     
                     {/* Employee Name Display */}
                     {currentOfficeInfo?.employeeName && (
                        <div className="w-full pt-2 mt-2 border-t border-gray-100 text-center">
                            <p className="text-xl font-bold text-gray-500">{currentOfficeInfo.employeeName}</p>
                        </div>
                     )}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-600 font-bold text-2xl">
                  لا يوجد استدعاء حالياً
                </div>
              )}
           </div>

           {/* Waiting List */}
           <div className="flex-[3] bg-gray-900 p-6">
             <h3 className="text-gray-500 font-bold text-lg mb-4 border-b border-gray-800 pb-2">في الانتظار (Waiting)</h3>
             <div className="space-y-3">
               {waitingList.map((v, i) => (
                 <div key={v.id} className="flex items-center justify-between p-4 bg-gray-800 rounded-xl border border-gray-700/50 shadow-sm animate-in slide-in-from-right duration-300" style={{animationDelay: `${i*100}ms`}}>
                    <div className="flex items-center gap-4">
                       <div className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center text-gray-400">
                         <User size={20} />
                       </div>
                       <div>
                         <p className="font-bold text-lg text-gray-200">{v.name}</p>
                         <p className="text-xs text-gray-500">{v.visitType}</p>
                       </div>
                    </div>
                    <div className="px-3 py-1 bg-gray-700 rounded-lg text-xs font-mono text-gray-400">
                       {new Date(v.timestamp).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'})}
                    </div>
                 </div>
               ))}
               {waitingList.length === 0 && (
                 <div className="text-center py-10 text-gray-600">القائمة فارغة</div>
               )}
             </div>
           </div>
        </div>

        {/* Right: Media / Ads (8 Cols) */}
        <div className="col-span-12 lg:col-span-8 bg-black relative">
           {/* Placeholder for Video/Image Carousel */}
           <img 
             src="https://images.unsplash.com/photo-1523050854058-8df90110c9f1?q=80&w=2070&auto=format&fit=crop" 
             className="w-full h-full object-cover opacity-60"
             alt="University Campus"
           />
           <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
           
           <div className="absolute bottom-10 right-10 max-w-2xl">
              <h2 className="text-5xl font-black text-white mb-4 drop-shadow-lg">مستقبلك يبدأ من هنا</h2>
              <p className="text-2xl text-gray-200 font-medium drop-shadow-md">انضم إلى مجتمع لومينوس الرائد في التعليم التقني والجامعي.</p>
           </div>
        </div>
      </main>
    </div>
  );
};
