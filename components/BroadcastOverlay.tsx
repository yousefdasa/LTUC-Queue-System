
import React, { useState, useEffect } from 'react';
import { BroadcastMessage } from '../types';
import { AlertTriangle, Info, Siren, X } from 'lucide-react';

interface BroadcastOverlayProps {
  broadcast?: BroadcastMessage;
}

export const BroadcastOverlay: React.FC<BroadcastOverlayProps> = ({ broadcast }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [lastTimestamp, setLastTimestamp] = useState(0);

  useEffect(() => {
    if (broadcast?.active && broadcast.timestamp !== lastTimestamp) {
      setIsVisible(true);
      setLastTimestamp(broadcast.timestamp);
      
      // Play sound for critical alerts
      if (broadcast.type === 'critical') {
        const audio = new Audio("https://codeskulptor-demos.commondatastorage.googleapis.com/assets/sounddogs/soundtrack.mp3"); 
        audio.volume = 0.5;
        audio.play().catch(() => {});
      }
    } else if (!broadcast?.active) {
      setIsVisible(false);
    }
  }, [broadcast, lastTimestamp]);

  if (!isVisible || !broadcast || !broadcast.active) return null;

  const getStyle = () => {
    switch (broadcast.type) {
      case 'critical':
        return 'bg-red-600 text-white shadow-red-300 animate-pulse';
      case 'warning':
        return 'bg-orange-500 text-white shadow-orange-300';
      case 'info':
      default:
        return 'bg-blue-600 text-white shadow-blue-300';
    }
  };

  const getIcon = () => {
    switch (broadcast.type) {
      case 'critical': return <Siren size={32} className="animate-bounce" />;
      case 'warning': return <AlertTriangle size={32} />;
      case 'info': default: return <Info size={32} />;
    }
  };

  const getTitle = () => {
    switch (broadcast.type) {
      case 'critical': return 'تنبيه طارئ';
      case 'warning': return 'تحذير هام';
      case 'info': default: return 'تعميم إداري';
    }
  };

  return (
    <div className={`fixed top-0 left-0 right-0 z-[100] p-4 shadow-2xl flex items-center justify-between transition-all duration-500 transform ${isVisible ? 'translate-y-0' : '-translate-y-full'} ${getStyle()}`}>
      <div className="container mx-auto flex items-center gap-4 max-w-7xl px-4">
        <div className="bg-white/20 p-2 rounded-full backdrop-blur-sm">
          {getIcon()}
        </div>
        <div className="flex-1">
          <h4 className="font-black text-lg opacity-90 mb-0.5">{getTitle()}</h4>
          <p className="font-bold text-base md:text-lg leading-tight">{broadcast.message}</p>
        </div>
        <button 
          onClick={() => setIsVisible(false)}
          className="p-2 hover:bg-white/20 rounded-full transition-colors active:scale-95"
        >
          <X size={24} />
        </button>
      </div>
    </div>
  );
};
