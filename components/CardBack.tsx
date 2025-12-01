
import React from 'react';
import { CardType, Faction } from '../types';

interface CardBackProps {
  type: CardType;
  faction?: Faction;
  masterImageUrl?: string | null;
}

const CardBack: React.FC<CardBackProps> = ({ type, masterImageUrl }) => {
  // 1. Color Palettes based on Card Type
  let config = {
    bg: 'bg-stone-900',
    stroke: 'stroke-stone-600',
    text: 'text-stone-500',
    fill: 'fill-stone-800',
    label: 'SHADOW HUNTERS'
  };

  switch (type) {
    case CardType.WHITE:
      config = {
        bg: 'bg-[#e5e5e5]', // Off-white
        stroke: 'stroke-[#d4af37]', // Gold stroke
        text: 'text-[#8a7e57]',
        fill: 'fill-[#ffffff]',
        label: 'LIGHT' // White cards are often associated with aid/light
      };
      break;
    case CardType.BLACK:
      config = {
        bg: 'bg-[#1a1a1a]', // Dark Grey
        stroke: 'stroke-[#8b0000]', // Blood Red
        text: 'text-[#a0a0a0]',
        fill: 'fill-[#000000]',
        label: 'DARKNESS'
      };
      break;
    case CardType.HERMIT:
      config = {
        bg: 'bg-[#064e3b]', // Deep Green
        stroke: 'stroke-[#34d399]', // Light Green
        text: 'text-[#6ee7b7]',
        fill: 'fill-[#022c22]',
        label: 'HERMIT'
      };
      break;
    case CardType.AREA:
      config = {
        bg: 'bg-[#451a03]', // Brown
        stroke: 'stroke-[#d97706]', // Amber
        text: 'text-[#fbbf24]',
        fill: 'fill-[#271c19]',
        label: 'AREA'
      };
      break;
    case CardType.CHARACTER:
      config = {
        bg: 'bg-[#1e1b4b]', // Deep Indigo
        stroke: 'stroke-[#6366f1]', // Indigo 500
        text: 'text-[#818cf8]',
        fill: 'fill-[#0f172a]',
        label: 'CHARACTER'
      };
      break;
  }

  // If a Master Image is present, use it with tinting
  if (masterImageUrl) {
      return (
        <div className={`w-full h-full ${config.bg} relative flex items-center justify-center overflow-hidden`}>
            {/* The Master Image blended with the background color */}
            <div className="absolute inset-0">
                <img 
                    src={masterImageUrl} 
                    alt="Card Back" 
                    className="w-full h-full object-cover mix-blend-multiply opacity-90" 
                />
            </div>
            
            {/* Optional Overlay Text or Frame from SVG (Simplified) to maintain branding */}
            <div className="relative z-10 pointer-events-none">
                 <div className={`border-4 ${config.stroke.replace('stroke-', 'border-')} w-[90%] h-[90%] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded opacity-40`}></div>
            </div>
        </div>
      );
  }

  // Fallback SVG Generator
  return (
    <div className={`w-full h-full ${config.bg} relative flex items-center justify-center overflow-hidden`}>
      {/* 1. Background Pattern (SVG) */}
      <svg className="absolute inset-0 w-full h-full opacity-20" width="100%" height="100%">
        <defs>
          <pattern id={`pattern-${type}`} x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
             <path d="M0 20 L20 0 L40 20 L20 40 Z" fill="none" stroke="currentColor" strokeWidth="1" className={config.stroke} />
             <circle cx="20" cy="20" r="5" fill="currentColor" className={config.text} opacity="0.5"/>
          </pattern>
        </defs>
        <rect x="0" y="0" width="100%" height="100%" fill={`url(#pattern-${type})`} />
      </svg>

      {/* 2. Ornate Border Frame */}
      <div className={`absolute inset-4 border-4 ${config.stroke.replace('stroke-', 'border-')} rounded-lg opacity-80 flex items-center justify-center`}>
         <div className={`absolute inset-1 border-2 ${config.stroke.replace('stroke-', 'border-')} border-dashed rounded opacity-50`}></div>
      </div>

      {/* 3. Central Emblem */}
      <div className="relative z-10 flex flex-col items-center justify-center p-8 text-center">
         {/* Decorative Circle */}
         <div className={`w-32 h-32 rounded-full border-4 ${config.stroke.replace('stroke-', 'border-')} flex items-center justify-center mb-4 ${config.fill} shadow-2xl`}>
             <svg viewBox="0 0 100 100" className={`w-20 h-20 ${config.stroke} drop-shadow-md`}>
                {/* Abstract Eye / Star */}
                <circle cx="50" cy="50" r="40" fill="none" strokeWidth="2" />
                <path d="M50 10 L60 40 L90 50 L60 60 L50 90 L40 60 L10 50 L40 40 Z" fill="none" strokeWidth="2" />
                <circle cx="50" cy="50" r="10" fill="currentColor" className={config.text} />
             </svg>
         </div>

         {/* Text */}
         <h2 className={`font-gothic text-3xl font-black tracking-[0.2em] ${config.text} drop-shadow-lg leading-none`}>
            SHADOW<br/>HUNTERS
         </h2>
         <div className={`h-px w-24 mt-4 ${config.stroke.replace('stroke-', 'bg-')}`}></div>
         <span className={`mt-2 text-[10px] uppercase tracking-[0.4em] ${config.text} opacity-80`}>
            {config.label} DECK
         </span>
      </div>
    </div>
  );
};

export default CardBack;
