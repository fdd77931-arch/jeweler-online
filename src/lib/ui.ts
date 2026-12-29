import type { GemColor, TokenColor } from '@shared/types';

export const GEM_ORDER: GemColor[] = ['white', 'blue', 'green', 'red', 'black'];
export const TOKEN_ORDER: TokenColor[] = [...GEM_ORDER, 'gold'];

export interface GemMeta {
  label: string;
  short: string;
  english: string;
  accent: string;
  light: string;
  edge?: string;
  code: string;
}

export const GEM_META: Record<TokenColor, GemMeta> = {
  white: {
    label: '钻石',
    short: '钻',
    english: 'Diamond',
    accent: '#f8f3e8',
    light: '#ffffff',
    code: 'white',
  },
  blue: {
    label: '蓝宝石',
    short: '蓝',
    english: 'Sapphire',
    accent: '#5b91f5',
    light: '#a8c7ff',
    code: 'blue',
  },
  green: {
    label: '祖母绿',
    short: '翠',
    english: 'Emerald',
    accent: '#2cba86',
    light: '#8ef0c4',
    code: 'green',
  },
  red: {
    label: '红宝石',
    short: '红',
    english: 'Ruby',
    accent: '#e85a6c',
    light: '#ffa6ae',
    code: 'red',
  },
  black: {
    label: '缟玛瑙',
    short: '缟',
    english: 'Onyx',
    accent: '#3f4656',
    light: '#929cb5',
    edge: '#c9d2e6',
    code: 'black',
  },
  gold: {
    label: '黄金',
    short: '金',
    english: 'Gold',
    accent: '#e2b46a',
    light: '#ffe2a9',
    code: 'gold',
  },
};

export const ROMAN: Record<1 | 2 | 3, string> = { 1: 'I', 2: 'II', 3: 'III' };

export const QUICK_CHATS = [
  '今晚的宝石，我全都要。',
  '这一手，漂亮。',
  '稍等，我在盘算一件大事。',
  '再不出手，我可要赢了。',
  '承让，承让。',
];

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function relativeTime(timestamp: number, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 20) return '刚刚';
  if (seconds < 60) return `${seconds} 秒前`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  return `${Math.round(minutes / 60)} 小时前`;
}

export function seatAccent(index: number): string {
  return ['#e2b46a', '#71c7a4', '#80a8f6', '#e88492', '#bca4e8', '#e6d5b1'][index % 6];
}

export function isGemColor(value: unknown): value is GemColor {
  return typeof value === 'string' && (GEM_ORDER as string[]).includes(value);
}
