
import React from 'react';

export const LoadingSpinner: React.FC = () => (
  <div className="flex flex-col items-center justify-center space-y-4 p-8">
    <div className="relative w-16 h-16">
      <div className="absolute top-0 left-0 w-full h-full border-4 border-stone-700 rounded-full"></div>
      <div className="absolute top-0 left-0 w-full h-full border-4 border-t-amber-500 rounded-full animate-spin"></div>
    </div>
    <p className="text-stone-400 animate-pulse font-gothic tracking-widest text-sm">正在召唤灵魂...</p>
  </div>
);