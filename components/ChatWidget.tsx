
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { db } from '../services/db';
import { ChatMessage, OfficeConfig } from '../types';
import { MessageCircle, Send, X, User, Users, ChevronLeft, Bell, Pencil, Trash2, Check, MoreHorizontal } from 'lucide-react';

interface ChatWidgetProps {
  currentUser: string; // 'admin' or 'office-1', 'office-2'
  userName: string; // Display name for the sender
  offices?: OfficeConfig[]; // List of offices (needed for Admin to start chats)
}

export const ChatWidget: React.FC<ChatWidgetProps> = ({ currentUser, userName, offices = [] }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  
  // Edit State
  const [editingId, setEditingId] = useState<string | null>(null);

  // 'all' = General Channel. 
  // For Admin: 'office-X' = Private channel. 
  // For Employee: 'admin' = Private channel (viewed as 'private' or 'admin' locally).
  const [activeChannel, setActiveChannel] = useState<string>('all'); 
  
  // Tracking unread messages per sender ID
  const [unreadMap, setUnreadMap] = useState<Record<string, number>>({});
  const [globalUnread, setGlobalUnread] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isAdmin = currentUser === 'admin';

  useEffect(() => {
    // Initialize Audio
    try {
      audioRef.current = new Audio("https://codeskulptor-demos.commondatastorage.googleapis.com/assets/sounddogs/soundtrack.mp3"); 
      audioRef.current.volume = 0.5;
    } catch (e) {
      console.warn("Audio init failed", e);
    }

    const unsubscribe = db.subscribeToChat((allMessages) => {
      setMessages(allMessages);
    });

    return () => unsubscribe();
  }, []);

  // --- Notification Logic ---
  useEffect(() => {
    if (messages.length === 0) return;

    const lastMsg = messages[messages.length - 1];
    
    // Ignore my own messages or old messages on initial load (simple check)
    if (lastMsg.sender === currentUser) return; 
    if (Date.now() - lastMsg.timestamp > 5000) return; // Only notify for messages newer than 5s

    // Determine if this message is for me
    let isForMe = false;
    let channelKey = 'all'; 

    if (lastMsg.recipient === 'all') {
      isForMe = true;
      channelKey = 'all';
    } else if (lastMsg.recipient === currentUser) {
      isForMe = true;
      // If Admin, channel is sender (office-X). If Employee, channel is 'admin' (private)
      channelKey = isAdmin ? lastMsg.sender : 'admin';
    }

    if (isForMe) {
        // Only increment if we are NOT looking at this channel right now OR chat is closed
        // Also checks if we are an employee looking at 'private' alias for 'admin'
        const isViewingChannel = isOpen && (activeChannel === channelKey || (activeChannel === 'private' && channelKey === 'admin'));

        if (!isViewingChannel) {
            setUnreadMap(prev => ({
                ...prev,
                [channelKey]: (prev[channelKey] || 0) + 1
            }));
            
            // Play sound
            audioRef.current?.play().catch(() => {});
        }
    }
  }, [messages, currentUser, isAdmin, isOpen, activeChannel]);

  // Update Global Unread Count
  useEffect(() => {
    const total = Object.values(unreadMap).reduce((a: number, b: number) => a + b, 0);
    setGlobalUnread(total);
  }, [unreadMap]);

  // Clear unread for active channel when opened or switched
  useEffect(() => {
    if (isOpen) {
        setUnreadMap(prev => {
            const newMap = { ...prev };
            delete newMap[activeChannel];
            // Also clear 'admin' if looking at 'private' alias for employees
            if (activeChannel === 'private') delete newMap['admin'];
            return newMap;
        });
    }
  }, [isOpen, activeChannel]);

  // Scroll to bottom
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeChannel, isOpen, editingId]); // Scroll on edit mode too to show input

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    if (editingId) {
      // Handle Edit Mode
      await db.updateChatMessage(editingId, newMessage);
      setEditingId(null);
      setNewMessage('');
    } else {
      // Handle New Message
      let recipient = activeChannel;
      
      // Logic Mapping
      if (!isAdmin) {
          if (activeChannel === 'all') recipient = 'all';
          else recipient = 'admin'; 
      } else {
          recipient = activeChannel;
      }
      
      await db.sendChatMessage({
        text: newMessage,
        sender: currentUser,
        senderName: userName,
        recipient: recipient
      });

      setNewMessage('');
    }
  };

  const handleStartEdit = (msg: ChatMessage) => {
    setEditingId(msg.id);
    setNewMessage(msg.text);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setNewMessage('');
  };

  const handleDelete = async (msgId: string) => {
    // Small timeout to allow UI to update if needed, but mainly ensuring confirmation doesn't block event loop oddly
    setTimeout(async () => {
        if (window.confirm("هل أنت متأكد من حذف هذه الرسالة؟")) {
            await db.deleteChatMessage(msgId);
            if (editingId === msgId) {
                handleCancelEdit();
            }
        }
    }, 10);
  };

  // Filter messages
  const filteredMessages = useMemo(() => messages.filter(msg => {
    if (activeChannel === 'all') {
      return msg.recipient === 'all';
    }

    if (isAdmin) {
      // Admin viewing Office X
      const officeKey = activeChannel; 
      return (msg.sender === 'admin' && msg.recipient === officeKey) || 
             (msg.sender === officeKey && msg.recipient === 'admin');
    } else {
      // Employee viewing Admin (Private)
      return (msg.sender === currentUser && msg.recipient === 'admin') ||
             (msg.sender === 'admin' && msg.recipient === currentUser);
    }
  }), [messages, activeChannel, isAdmin, currentUser]);

  return (
    <>
      {/* Floating Button with Advanced Notification Animation */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed bottom-6 left-6 z-[60] p-4 rounded-full shadow-2xl transition-all border-4 border-white active:scale-95 group flex items-center justify-center
          ${isOpen 
            ? 'bg-gray-800 rotate-90' 
            : globalUnread > 0 
              ? 'bg-red-600 hover:bg-red-700 animate-pulse' 
              : 'bg-uni-600 hover:bg-uni-700 hover:scale-105'
          }
        `}
      >
        {/* Ping Animation Ring for notifications */}
        {globalUnread > 0 && !isOpen && (
          <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 animate-ping"></span>
        )}

        {isOpen ? (
          <X size={28} className="text-white transition-transform" />
        ) : (
          <MessageCircle size={28} className="text-white" />
        )}
        
        {/* Counter Badge */}
        {globalUnread > 0 && !isOpen && (
          <div className="absolute -top-2 -right-2 bg-white text-red-600 text-xs font-black w-7 h-7 rounded-full flex items-center justify-center border-2 border-red-600 shadow-sm animate-bounce">
            {globalUnread}
          </div>
        )}
      </button>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-24 left-4 md:left-6 z-[60] w-[95%] md:w-[400px] h-[600px] max-h-[80vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-gray-100 animate-in slide-in-from-bottom-10 fade-in duration-300 ring-1 ring-black/5 font-sans">
          
          {/* Header */}
          <div className={`p-4 flex items-center justify-between text-white shrink-0 shadow-lg relative z-20 ${isAdmin ? 'bg-gradient-to-r from-gray-800 to-gray-700' : 'bg-gradient-to-r from-uni-600 to-uni-800'}`}>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/20 rounded-full backdrop-blur-sm">
                <MessageCircle size={20} />
              </div>
              <div>
                <h3 className="font-bold text-lg leading-tight">المحادثة الفورية</h3>
                <p className="text-[10px] opacity-80 font-medium">{userName}</p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors">
              <ChevronLeft size={20} className="rtl:rotate-180" />
            </button>
          </div>

          {/* Body Container */}
          <div className="flex flex-1 overflow-hidden relative">
            
            {/* Admin Sidebar (Only for Admin) */}
            {isAdmin && (
              <div className="w-20 bg-gray-50 border-l border-gray-200 flex flex-col items-center py-4 gap-3 overflow-y-auto shrink-0 scrollbar-hide pb-20 shadow-inner">
                
                {/* General Channel */}
                <div className="relative group w-full px-2">
                    <button 
                       onClick={() => setActiveChannel('all')}
                       className={`w-full aspect-square rounded-2xl transition-all duration-200 flex flex-col items-center justify-center gap-1 ${activeChannel === 'all' ? 'bg-uni-600 text-white shadow-lg shadow-uni-200' : 'bg-white text-gray-500 hover:bg-gray-200 hover:text-uni-600 border border-gray-200'}`}
                       title="الكل"
                    >
                       <Users size={20} />
                       <span className="text-[9px] font-bold">الكل</span>
                    </button>
                    {unreadMap['all'] > 0 && (
                        <span className="absolute top-0 right-0 bg-red-500 text-white text-[10px] min-w-[20px] h-5 flex items-center justify-center rounded-full border-2 border-white font-bold shadow-sm scale-110">{unreadMap['all']}</span>
                    )}
                </div>

                <div className="w-12 h-[1px] bg-gray-300 rounded-full my-1"></div>

                {/* Offices List */}
                {offices.map(office => {
                    const officeKey = `office-${office.id}`;
                    const unread = unreadMap[officeKey] || 0;
                    const isActive = activeChannel === officeKey;
                    
                    return (
                      <div key={office.id} className="relative group w-full px-2">
                          <button 
                            onClick={() => setActiveChannel(officeKey)}
                            className={`w-full aspect-square rounded-2xl flex flex-col items-center justify-center gap-0 transition-all duration-200 border-2 ${
                              isActive
                                ? 'bg-white border-uni-500 text-uni-700 shadow-md scale-105' 
                                : 'bg-white border-transparent text-gray-500 hover:bg-gray-100 hover:border-gray-200'
                            }`}
                          >
                            <span className="text-sm font-black">{office.id}</span>
                            <span className="text-[8px] opacity-60">مكتب</span>
                          </button>
                          {unread > 0 && (
                             <span className="absolute top-0 right-0 bg-red-600 text-white text-[10px] min-w-[20px] h-5 flex items-center justify-center rounded-full border-2 border-white font-bold animate-pulse shadow-md z-10">{unread}</span>
                          )}
                      </div>
                    );
                })}
              </div>
            )}

            {/* Chat Area */}
            <div className="flex-1 flex flex-col bg-[#f8f9fa] w-full min-w-0 relative">
              
              {/* Employee Top Tabs */}
              {!isAdmin && (
                <div className="bg-white p-2 border-b border-gray-100 grid grid-cols-2 gap-2 shadow-sm z-10">
                    <button 
                      onClick={() => setActiveChannel('all')} 
                      className={`relative py-2.5 rounded-xl text-xs transition-all font-bold flex items-center justify-center gap-2 ${activeChannel === 'all' ? 'bg-uni-50 text-uni-700 border border-uni-200' : 'text-gray-500 hover:bg-gray-50'}`}
                    >
                       <Users size={16}/> 
                       التعاميم (العام)
                       {unreadMap['all'] > 0 && <span className="bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{unreadMap['all']}</span>}
                    </button>
                    <button 
                      onClick={() => setActiveChannel('private')} 
                      className={`relative py-2.5 rounded-xl text-xs transition-all font-bold flex items-center justify-center gap-2 ${activeChannel !== 'all' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'text-gray-500 hover:bg-gray-50'}`}
                    >
                       <User size={16}/> 
                       الإدارة (خاص)
                       {unreadMap['admin'] > 0 && <span className="bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{unreadMap['admin']}</span>}
                    </button>
                </div>
              )}

              {/* Context Header for Admin */}
              {isAdmin && (
                <div className="bg-white/90 backdrop-blur px-4 py-2 border-b text-xs font-bold text-gray-500 flex items-center gap-2 sticky top-0 z-10">
                   {activeChannel === 'all' ? (
                      <> <Users size={14} className="text-uni-600"/> <span className="text-uni-700">القناة العامة (يظهر للجميع)</span> </>
                   ) : (
                      <> <User size={14} className="text-gray-700"/> <span className="text-gray-800">محادثة خاصة مع مكتب {activeChannel.replace('office-', '')}</span> </>
                   )}
                </div>
              )}

              {/* Messages List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 relative">
                <div className="absolute inset-0 opacity-[0.03] bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none"></div>
                
                {filteredMessages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-60 gap-4">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center animate-pulse">
                        <MessageCircle size={40} />
                    </div>
                    <p className="text-sm font-bold">لا توجد رسائل بعد</p>
                  </div>
                )}
                
                {filteredMessages.map((msg, idx) => {
                  const isMe = msg.sender === currentUser;
                  const isSystem = msg.recipient === 'all';
                  const showSender = !isMe && (idx === 0 || filteredMessages[idx - 1].sender !== msg.sender);
                  
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} animate-in slide-in-from-bottom-2 duration-300 group`}>
                      {showSender && (
                        <span className="text-[10px] text-gray-500 mb-1 px-2 font-bold flex items-center gap-1">
                          {isSystem && <Users size={10} />}
                          {msg.senderName}
                        </span>
                      )}
                      <div className="relative max-w-[85%]">
                        {/* Action Buttons for own messages - Floating Pill */}
                        {isMe && (
                            <div 
                              className="absolute top-[-10px] right-0 opacity-0 group-hover:opacity-100 transition-all duration-200 flex items-center gap-0.5 bg-white shadow-lg border border-gray-200 rounded-full px-1.5 py-0.5 z-[100] scale-95 group-hover:scale-100 pointer-events-auto"
                            >
                                <button 
                                  type="button" 
                                  onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); handleStartEdit(msg); }} 
                                  className="p-1 text-blue-500 hover:bg-blue-50 rounded-full transition-colors cursor-pointer active:scale-90" 
                                  title="تعديل"
                                >
                                  <Pencil size={12} />
                                </button>
                                <div className="w-[1px] h-3 bg-gray-200 mx-0.5"></div>
                                <button 
                                  type="button" 
                                  onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); handleDelete(msg.id); }} 
                                  className="p-1 text-red-500 hover:bg-red-50 rounded-full transition-colors cursor-pointer active:scale-90" 
                                  title="حذف"
                                >
                                  <Trash2 size={12} />
                                </button>
                            </div>
                        )}

                        <div 
                          className={`px-4 py-3 text-sm leading-relaxed shadow-sm break-words transition-all hover:shadow-md relative
                            ${isMe 
                              ? 'bg-uni-600 text-white rounded-2xl rounded-bl-none' 
                              : isSystem 
                                ? 'bg-white border-2 border-uni-100 text-gray-800 rounded-2xl rounded-br-none'
                                : 'bg-white text-gray-800 border border-gray-200 rounded-2xl rounded-br-none'
                            }`}
                        >
                          {msg.text}
                          <div className="flex items-center justify-end gap-1 mt-1 opacity-70">
                            {msg.isEdited && <span className="text-[9px] italic">(معدل)</span>}
                             <span className={`text-[9px] ${isMe ? 'text-uni-100' : 'text-gray-400'}`}>
                                {new Date(msg.timestamp).toLocaleTimeString('ar-JO', {hour: '2-digit', minute:'2-digit'})}
                             </span>
                             {isMe && <span className="text-[10px]">✓</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <form onSubmit={handleSendMessage} className={`p-3 bg-white border-t border-gray-200 flex gap-2 items-end z-20 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] transition-colors ${editingId ? 'bg-orange-50 border-orange-200' : ''}`}>
                {editingId && (
                    <button type="button" onClick={handleCancelEdit} className="p-3 bg-gray-200 text-gray-600 rounded-2xl hover:bg-gray-300 transition-colors shrink-0 mb-0.5">
                        <X size={20} />
                    </button>
                )}
                
                <textarea
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyDown={(e) => {
                      if(e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage(e);
                      }
                  }}
                  placeholder={editingId ? "تعديل الرسالة..." : (activeChannel === 'all' ? "إرسال تعميم للجميع..." : "اكتب رسالة خاصة...")}
                  className="flex-1 bg-gray-50 text-black placeholder-gray-500 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-uni-200 focus:bg-white transition-all resize-none max-h-24 min-h-[48px] font-medium"
                  rows={1}
                />
                
                <button 
                  type="submit" 
                  disabled={!newMessage.trim()}
                  className={`p-3 text-white rounded-2xl transition-all shadow-md shrink-0 active:scale-95 mb-0.5
                    ${editingId 
                        ? 'bg-orange-500 hover:bg-orange-600' 
                        : 'bg-uni-600 hover:bg-uni-700 disabled:opacity-50 disabled:bg-gray-100 disabled:text-gray-400'
                    }`}
                >
                  {editingId ? <Check size={20} /> : <Send size={20} className={!newMessage.trim() ? "" : "mr-0.5"} />}
                </button>
              </form>

            </div>
          </div>
        </div>
      )}
    </>
  );
};
