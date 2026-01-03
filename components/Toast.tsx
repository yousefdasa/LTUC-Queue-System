import React, { useEffect } from 'react';
import { CheckCircle, AlertCircle, X } from 'lucide-react';

interface ToastProps {
  message: string;
  type?: 'success' | 'error';
  onClose: () => void;
  duration?: number;
}

export const Toast: React.FC<ToastProps> = ({ message, type = 'success', onClose, duration = 3000 }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [duration, onClose]);

  return (
    <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-[60] animate-in fade-in slide-in-from-top-4">
      <div className={`flex items-center gap-3 px-6 py-4 rounded-xl shadow-2xl border ${
        type === 'success' ? 'bg-white border-green-100' : 'bg-white border-red-100'
      }`}>
        {type === 'success' ? (
          <CheckCircle className="text-green-500" size={24} />
        ) : (
          <AlertCircle className="text-red-500" size={24} />
        )}
        <p className={`text-lg font-medium ${type === 'success' ? 'text-gray-800' : 'text-red-800'}`}>
          {message}
        </p>
        <button onClick={onClose} className="mr-2 text-gray-400 hover:text-gray-600">
          <X size={18} />
        </button>
      </div>
    </div>
  );
};