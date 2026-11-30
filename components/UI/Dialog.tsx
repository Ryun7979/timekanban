import React, { useEffect, useRef } from 'react';

interface DialogProps {
  isOpen: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  width?: string;
  // 右に広げて並べる欄。本文とは別にスクロールする
  side?: { content: React.ReactNode; onClose: () => void };
}

export const Dialog: React.FC<DialogProps> = ({ isOpen, title, children, onClose, width = "max-w-md", side }) => {
  const closeSide = side?.onClose;
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      // 日本語変換の取り消しの Esc では閉じない（229 は変換中のキー入力）
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') (closeSide ?? onClose)();
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose, closeSide]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm transition-opacity p-4">
      <div
        ref={dialogRef}
        className={`bg-white rounded-xl shadow-2xl w-full ${side ? 'max-w-5xl overflow-hidden' : width} transform transition-all flex flex-col max-h-full`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
      >
        <div className="flex justify-between items-center p-6 border-b border-slate-100">
          <h2 id="dialog-title" className="text-xl font-bold text-slate-800">{title}</h2>
          <button
            onClick={onClose}
            aria-label="閉じる"
            className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-full hover:bg-slate-100"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 開閉で本文を作り直さないよう、side の有無で構造を変えない（入力中の内容が消えるため） */}
        <div className="flex min-h-0">
          <div className={`p-6 overflow-y-auto custom-scrollbar ${side ? 'w-[448px] shrink-0' : 'w-full'}`}>
            {children}
          </div>
          {side && (
            <div className="flex-1 min-w-0 overflow-x-hidden overflow-y-auto custom-scrollbar border-l border-slate-200 bg-slate-50">
              {/* 広がる途中で文章が折り返し直さないよう、幅を固定する */}
              <div className="w-[560px] p-6">{side.content}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
