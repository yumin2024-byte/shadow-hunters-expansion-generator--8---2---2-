
import { Faction, Theme, CardType } from './types';

export const FACTION_COLORS = {
  [Faction.SHADOW]: {
    border: 'border-[#3f0f0f]', // Dark Red Brown
    badge: 'bg-gradient-to-br from-red-900 to-black',
    badgeBorder: 'border-red-800',
    label: 'S'
  },
  [Faction.HUNTER]: {
    border: 'border-[#0f283f]', // Dark Blue Brown
    badge: 'bg-gradient-to-br from-blue-900 to-black',
    badgeBorder: 'border-blue-800',
    label: 'H'
  },
  [Faction.CIVILIAN]: {
    border: 'border-[#383325]', // Dark Greenish Brown (Matching Reference)
    badge: 'bg-gradient-to-br from-amber-600 to-amber-900', 
    badgeBorder: 'border-amber-500',
    label: 'C'
  },
  [Faction.UNKNOWN]: {
    border: 'border-stone-800',
    badge: 'bg-stone-700',
    badgeBorder: 'border-stone-500',
    label: '?'
  }
};

export const THEME_CONFIG = {
  [Theme.CLASSIC]: {
    label: '复古哥特 (Classic)',
    fontTitle: 'font-gothic',
    fontBody: 'font-serif',
    cardBg: 'bg-[#1c1917]', // Dark stone
    desc: '90年代复古RPG风格，暗黑幻想与手绘质感'
  },
  [Theme.CYBERPUNK]: {
    label: '赛博朋克 (Cyberpunk)',
    fontTitle: 'font-cyber',
    fontBody: 'font-sans',
    cardBg: 'bg-slate-900',
    desc: '黑客、仿生人与企业特工'
  },
  [Theme.LOVECRAFT]: {
    label: '克苏鲁神话 (Lovecraft)',
    fontTitle: 'font-lovecraft',
    fontBody: 'font-serif',
    cardBg: 'bg-emerald-950',
    desc: '调查员、邪教徒与古神'
  },
  [Theme.GHIBLI]: {
    label: '宫崎骏风格 (Ghibli)',
    fontTitle: 'font-lovecraft',
    fontBody: 'font-sans',
    cardBg: 'bg-sky-900',
    desc: '水彩手绘、自然守护者与灵界怪诞'
  },
  [Theme.NEON_ARCANE]: {
    label: '霓虹秘林 (Neon Arcane)',
    fontTitle: 'font-cyber',
    fontBody: 'font-sans',
    cardBg: 'bg-[#0b1322]', // 深蓝夜色
    desc: '暗林秘术、符文环绕、青绿霓虹光'
  }
};

export const CARD_STYLES = {
  [CardType.AREA]: {
    border: 'border-stone-700',
    badge: 'bg-stone-800',
    label: 'A'
  },
  [CardType.WHITE]: {
    border: 'border-stone-500',
    badge: 'bg-stone-400',
    label: 'W'
  },
  [CardType.BLACK]: {
    border: 'border-stone-900',
    badge: 'bg-stone-900',
    label: 'B'
  },
  [CardType.HERMIT]: {
    border: 'border-emerald-900',
    badge: 'bg-emerald-900',
    label: 'I'
  }
};

export const PLACEHOLDER_IMAGE = "https://picsum.photos/300/400";
