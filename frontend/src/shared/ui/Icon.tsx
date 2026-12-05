import { SVGProps } from 'react';

export type IconName =
  | 'home' | 'clipboard' | 'boxes' | 'database' | 'shopping' | 'receipt' | 'wallet'
  | 'chart' | 'shield' | 'globe' | 'file' | 'download' | 'sun' | 'moon' | 'help'
  | 'chevron' | 'menu' | 'logout' | 'bell' | 'search' | 'plus' | 'settings'
  | 'arrow-up' | 'arrow-down' | 'refresh' | 'check' | 'wrench';

const paths: Record<IconName, string> = {
  home: 'M3 10.5 12 3l9 7.5M5.5 9v10.5h13V9M9 19.5v-6h6v6',
  clipboard: 'M8 5h8M9 3h6v4H9V3ZM6 5H4.5v16h15V5H18M8 12h8M8 16h5',
  boxes: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 0v9m8-4.5-8 4.5m-8-4.5 8 4.5',
  database: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6m-16 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  shopping: 'M4 5h2l1.2 10.5h10.6L20 8H7M9 19.5h.01M17 19.5h.01',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6M9 15h4',
  wallet: 'M4 6.5h15a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12M15 13h5',
  chart: 'M4 19V5m0 14h16M7 15l3-4 3 2 5-7',
  shield: 'M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3Zm-3 9 2 2 4-4',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-18c2.2 2.1 3.3 5.1 3.3 9S14.2 18.9 12 21m0-18C9.8 5.1 8.7 8.1 8.7 12s1.1 6.9 3.3 9M3 12h18',
  file: 'M6 3h8l4 4v14H6V3Zm8 0v5h4M9 12h6M9 16h6',
  download: 'M12 3v12m0 0 4-4m-4 4-4-4M5 19h14',
  sun: 'M12 4V2m0 20v-2m8-8h2M2 12h2m14.4-5.6 1.4-1.4M4.2 19.8l1.4-1.4m12.6 0 1.4 1.4M4.2 4.2l1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  moon: 'M20.5 14.4A8.5 8.5 0 0 1 9.6 3.5 8.5 8.5 0 1 0 20.5 14.4Z',
  help: 'M9.4 9a2.8 2.8 0 1 1 4.9 1.9c-.9.9-2.3 1.4-2.3 2.8M12 17.5h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  chevron: 'm8 10 4 4 4-4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  logout: 'M10 5H5v14h5M14 8l4 4-4 4M18 12H9',
  bell: 'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  search: 'm20 20-4.5-4.5M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z',
  plus: 'M12 5v14M5 12h14',
  settings: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm0-5v2m0 15v2m9-9h-2M5 12H3m15.4-6.4-1.4 1.4M7 17l-1.4 1.4m11.8 0L16 17M7 7 5.6 5.6',
  'arrow-up': 'M12 19V5m0 0-5 5m5-5 5 5',
  'arrow-down': 'M12 5v14m0 0 5-5m-5 5-5-5',
  refresh: 'M20 11a8 8 0 0 0-14.8-4L3 10m0 0V5m0 5h5M4 13a8 8 0 0 0 14.8 4L21 14m0 0v5m0-5h-5',
  check: 'm5 12 4 4L19 6',
  wrench: 'm14.7 6.3 3-3a5.5 5.5 0 0 0-7.2 6.9L4.2 16.5a2 2 0 1 0 2.8 2.8l6.3-6.3a5.5 5.5 0 0 0 6.9-7.2l-3 3-2.5-.5-.5-2.5Z',
};

export function Icon({ name, size = 20, strokeWidth = 1.8, ...props }: SVGProps<SVGSVGElement> & { name: IconName; size?: number; strokeWidth?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...props}><path d={paths[name]} /></svg>;
}
