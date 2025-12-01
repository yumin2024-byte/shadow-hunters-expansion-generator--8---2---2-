
export enum Faction {
  SHADOW = 'SHADOW',
  HUNTER = 'HUNTER',
  CIVILIAN = 'CIVILIAN', // Renamed from NEUTRAL
  UNKNOWN = 'UNKNOWN' // For initial state or errors
}

export enum CardType {
  CHARACTER = 'CHARACTER',
  AREA = 'AREA',
  WHITE = 'WHITE',
  BLACK = 'BLACK',
  HERMIT = 'HERMIT'
}

export enum Theme {
  CLASSIC = 'CLASSIC',
  CYBERPUNK = 'CYBERPUNK',
  LOVECRAFT = 'LOVECRAFT',
  GHIBLI = 'GHIBLI',
  NEON_ARCANE = 'NEON_ARCANE'
}

export interface BaseCardData {
  id: string;
  type: CardType;
  theme: Theme;
  name: string;
  visualDescription: string;
  imageUrl?: string;
  showTypeBadge?: boolean;
}

export interface CharacterData extends BaseCardData {
  type: CardType.CHARACTER;
  faction: Faction;
  hp: number;
  winCondition: string;
  abilityName: string;
  abilityDescription: string;
}

export interface AreaCardData extends BaseCardData {
  type: CardType.AREA;
  diceNumbers: string; // e.g. "7" or "2 & 3"
  effectName: string;
  effectDescription: string;
}

export interface ItemCardData extends BaseCardData {
  type: CardType.WHITE | CardType.BLACK;
  subType: 'EQUIPMENT' | 'EVENT'; // e.g., Equipment or Single-use
  subTypeLabel?: string; // editable display label (e.g., 装备/事件/行动)
  effectToneLabel?: string; // editable badge label (e.g., 正面/负面/中性)
  effectToneColor?: string; // badge color hex (e.g., #22c55e / #ef4444)
  subTypeLabelCn?: string; // 中文主标签
  subTypeLabelEn?: string; // 英文副标签
  labelIcon?: 'SHIELD' | 'ZAP' | 'HEART' | 'SWORD' | 'EYE' | 'USER'; // 行内图标类型
  labelIconColor?: string; // 行内图标颜色
  condition?: string; // For amber highlighting
  effectDescription: string;
}

export interface HermitCardData extends BaseCardData {
  type: CardType.HERMIT;
  condition: string; // The "I bet you are..." part
  effect: string;    // The "Then you take 1 damage" part
}

export type GameCard = CharacterData | AreaCardData | ItemCardData | HermitCardData;

export interface GenerationConfig {
  faction?: Faction; // If undefined, random
}

declare global {
  interface Window {
    html2canvas: any;
    JSZip: any;
  }
}
