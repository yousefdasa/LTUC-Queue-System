
import React, { useState } from 'react';
import { Delete, Globe, Delete as DeleteIcon, Space } from 'lucide-react';

interface VirtualKeyboardProps {
  onKeyPress: (key: string) => void;
  onDelete: () => void;
  mode: 'text' | 'numeric';
}

const NUMBER_ROW = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

// Standard PC Arabic Layout (Row by row, Right to Left visually)
const ARABIC_LAYOUT = [
  NUMBER_ROW,
  ['د', 'ج', 'ح', 'خ', 'ه', 'ع', 'غ', 'ف', 'ق', 'ث', 'ص', 'ض'],
  ['ط', 'ك', 'م', 'ن', 'ت', 'ا', 'ل', 'ب', 'ي', 'س', 'ش'],
  ['ظ', 'ز', 'و', 'ة', 'ى', 'لا', 'ر', 'ؤ', 'ء', 'ئ', 'ذ']
];

const ENGLISH_LAYOUT = [
  NUMBER_ROW,
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm']
];

const NUMERIC_CHARS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = ({ onKeyPress, onDelete, mode }) => {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  
  // Numeric Keypad Mode
  if (mode === 'numeric') {
    return (
      <div 
        className="grid grid-cols-3 gap-4 p-6 bg-gray-200/50 backdrop-blur-xl rounded-[2.5rem] mt-6 max-w-lg w-full mx-auto shadow-inner border border-white/40" 
        dir="ltr" 
      >
        {NUMERIC_CHARS.map((char) => (
          <button
            key={char}
            onClick={() => onKeyPress(char)}
            className="h-24 text-4xl font-bold bg-white rounded-2xl shadow-[0_6px_0_0_rgba(209,213,219,1)] border-b-2 border-gray-200 active:shadow-none active:translate-y-[6px] active:border-t-4 transition-all text-gray-800 hover:bg-gray-50"
          >
            {char}
          </button>
        ))}
        <button
          onClick={onDelete}
          className="col-span-2 h-24 text-3xl font-bold bg-red-50 text-red-600 rounded-2xl shadow-[0_6px_0_0_rgba(254,202,202,1)] border-b-2 border-red-100 active:shadow-none active:translate-y-[6px] active:border-t-4 transition-all flex items-center justify-center hover:bg-red-100 group"
        >
          <span className="mr-3">حذف</span>
          <DeleteIcon size={36} className="group-active:scale-90 transition-transform" />
        </button>
      </div>
    );
  }

  // Text Keyboard Mode
  const layout = lang === 'ar' ? ARABIC_LAYOUT : ENGLISH_LAYOUT;

  return (
    <div className="flex flex-col gap-3 p-6 bg-gray-200/60 backdrop-blur-xl rounded-[3rem] mt-8 shadow-2xl select-none border border-white/60 w-full animate-in slide-in-from-bottom-6 duration-500">
      <div className="flex flex-col gap-2 w-full">
        {layout.map((row, rowIndex) => (
          <div 
            key={rowIndex} 
            className="flex justify-center gap-2 md:gap-3"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            {row.map((char) => (
              <button
                key={char}
                onClick={() => onKeyPress(char)}
                className="flex-1 h-14 md:h-16 text-xl md:text-2xl font-bold bg-white rounded-xl shadow-[0_4px_0_0_rgba(203,213,225,1)] border-b-2 border-gray-200 active:shadow-none active:translate-y-[4px] active:bg-gray-50 transition-all hover:bg-white text-gray-800 flex items-center justify-center min-w-[2.5rem] md:min-w-[3.5rem]"
              >
                {char}
              </button>
            ))}
          </div>
        ))}
      </div>
      
      {/* Control Row */}
      <div className="flex justify-center gap-3 mt-2 px-1" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        {/* Language Switch */}
        <button
          onClick={() => setLang(prev => prev === 'ar' ? 'en' : 'ar')}
          className="w-24 md:w-32 h-16 md:h-20 font-bold bg-gray-100 text-gray-700 rounded-2xl shadow-[0_5px_0_0_rgba(209,213,219,1)] active:shadow-none active:translate-y-[5px] transition-all hover:bg-gray-200 text-lg md:text-xl flex items-center justify-center gap-2"
        >
          <Globe size={24} />
          <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
        </button>

        {/* Space Bar */}
         <button
          onClick={() => onKeyPress(' ')}
          className="flex-[2] h-16 md:h-20 font-medium bg-white rounded-2xl shadow-[0_5px_0_0_rgba(203,213,225,1)] active:shadow-none active:translate-y-[5px] transition-all text-gray-800 hover:bg-gray-50 text-lg md:text-xl flex items-center justify-center"
        >
          <Space size={32} className="opacity-40" />
        </button>

        {/* Backspace */}
        <button
          onClick={onDelete}
          className="w-24 md:w-32 h-16 md:h-20 font-bold bg-red-50 text-red-600 rounded-2xl shadow-[0_5px_0_0_rgba(254,202,202,1)] border border-red-100 active:shadow-none active:translate-y-[5px] transition-all flex items-center justify-center hover:bg-red-100 hover:text-red-700"
        >
          <DeleteIcon size={32} />
        </button>
      </div>
    </div>
  );
};
