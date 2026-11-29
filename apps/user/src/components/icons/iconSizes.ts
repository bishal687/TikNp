export const iconSize = {
  xs: 12,
  sm: 14,
  md: 16,
  base: 18,
  lg: 20,
  xl: 24,
  '2xl': 28,
  '3xl': 32,
  hero: 40,
} as const;

export type IconSizeToken = keyof typeof iconSize;

export const iconLayout = {
  navIconContainer: 24,
  navIconGap: 12,
  iconButtonMin: 40,
  touchTargetMin: 44,
  largeInteractionButton: 56,
} as const;

export function getIconSize(size: IconSizeToken | number): number {
  if (typeof size === 'number') return size;
  return iconSize[size];
}