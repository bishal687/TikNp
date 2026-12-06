import { AVYRAThemeMode } from '../types/AVYRA';

export interface DhakaPatternOptions {
  /** Tile width & height in px (default: 48) */
  size?: number;
  /** Primary weave thread color (default: deep Dhaka maroon) */
  primaryColor?: string;
  /** Secondary highlight thread color (default: mustard yellow) */
  accentColor?: string;
  /** Tertiary weave thread color (default: forest green) */
  secondaryColor?: string;
  /** Base stroke/fill opacity between 0 and 1 (default: 0.1) */
  opacity?: number;
  /** Pattern geometry style */
  variant?: 'classic' | 'diamond' | 'festive';
}

/**
 * Generates a classic Nepali Dhaka textile SVG tile inspired by traditional
 * Palpali & Tehrathum handloom geometric weaves (stepped diamonds & cross-hatching).
 */
export function generateDhakaPatternSvg(options: DhakaPatternOptions = {}): string {
  const size = Math.max(24, Math.min(120, Math.round(options.size ?? 48)));
  const primary = options.primaryColor ?? '#9e1b32';
  const accent = options.accentColor ?? '#eab308';
  const secondary = options.secondaryColor ?? '#188c48';
  const opacity = Math.max(0.02, Math.min(0.45, options.opacity ?? 0.1));
  const variant = options.variant ?? 'classic';

  const half = size / 2;
  const q1 = size * 0.25;
  const q3 = size * 0.75;
  const innerOffset = size * 0.16;

  const secondaryOpacity = (opacity * 0.85).toFixed(3);
  const accentOpacity = (opacity * 0.95).toFixed(3);
  const fillOpacity = (opacity * 0.42).toFixed(3);
  const primaryOpacity = opacity.toFixed(3);

  const centerDiamond = `M ${half} ${innerOffset} L ${size - innerOffset} ${half} L ${half} ${size - innerOffset} L ${innerOffset} ${half} Z`;
  const innerLozenge = `M ${half} ${q1 + 2} L ${q3 - 2} ${half} L ${half} ${q3 - 2} L ${q1 + 2} ${half} Z`;

  const extraMotifs =
    variant === 'festive' || variant === 'classic'
      ? `
    <path d="M 0 0 L ${q1} ${q1} M ${size} 0 L ${q3} ${q1} M 0 ${size} L ${q1} ${q3} M ${size} ${size} L ${q3} ${q3}" stroke="${secondary}" stroke-width="1.15" stroke-opacity="${secondaryOpacity}" fill="none" />
    <path d="M ${half} 0 L ${half} ${innerOffset} M ${half} ${size - innerOffset} L ${half} ${size} M 0 ${half} L ${innerOffset} ${half} M ${size - innerOffset} ${half} L ${size} ${half}" stroke="${accent}" stroke-width="1" stroke-opacity="${accentOpacity}" stroke-dasharray="2 2" fill="none" />
    <rect x="${half - 2}" y="${half - 2}" width="4" height="4" transform="rotate(45 ${half} ${half})" fill="${accent}" fill-opacity="${accentOpacity}" />`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <g shape-rendering="geometricPrecision">
    <path d="M 0 ${half} L ${half} 0 L ${size} ${half} L ${half} ${size} Z" stroke="${primary}" stroke-width="1.25" stroke-opacity="${primaryOpacity}" fill="none" />
    <path d="${centerDiamond}" fill="${primary}" fill-opacity="${fillOpacity}" stroke="${accent}" stroke-width="1.1" stroke-opacity="${accentOpacity}" />
    <path d="${innerLozenge}" stroke="${secondary}" stroke-width="1.15" stroke-opacity="${secondaryOpacity}" fill="none" />${extraMotifs}
  </g>
</svg>`;
}

/**
 * Converts a Dhaka SVG pattern into a CSS `url("data:image/svg+xml,...")` value.
 */
export function generateDhakaPatternDataUri(options: DhakaPatternOptions = {}): string {
  const svg = generateDhakaPatternSvg(options)
    .replace(/\s+/g, ' ')
    .trim();
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function getThemeDhakaPatternCssValue(
  themeKey: AVYRAThemeMode | string,
  surfaceLevel: 3 | 4 = 3
): string {
  const isLevel4 = surfaceLevel === 4;

  switch (themeKey) {
    case AVYRAThemeMode.NEPALI_FESTIVE:
      return generateDhakaPatternDataUri({
        size: isLevel4 ? 52 : 44,
        primaryColor: '#b91c3c',
        accentColor: '#eab308',
        secondaryColor: '#22c55e',
        opacity: isLevel4 ? 0.095 : 0.125,
        variant: 'festive',
      });
    case AVYRAThemeMode.LIGHT:
      return generateDhakaPatternDataUri({
        size: isLevel4 ? 52 : 44,
        primaryColor: '#c02658',
        accentColor: '#d97706',
        secondaryColor: '#0ea5a4',
        opacity: isLevel4 ? 0.055 : 0.075,
        variant: 'classic',
      });
    case AVYRAThemeMode.PINK:
      return generateDhakaPatternDataUri({
        size: isLevel4 ? 52 : 44,
        primaryColor: '#9f4e32',
        accentColor: '#c08a5e',
        secondaryColor: '#6c4a3c',
        opacity: isLevel4 ? 0.06 : 0.08,
        variant: 'classic',
      });
    case AVYRAThemeMode.DARK:
    default:
      return generateDhakaPatternDataUri({
        size: isLevel4 ? 52 : 44,
        primaryColor: '#f23868',
        accentColor: '#ffd166',
        secondaryColor: '#25f4ee',
        opacity: isLevel4 ? 0.055 : 0.075,
        variant: 'classic',
      });
  }
}

/**
 * Syncs theme-matched Dhaka SVG pattern variables onto the document root so
 * `.AVYRA-surface-3` and `.AVYRA-surface-4` automatically reflect the active theme.
 */
export function applyDhakaSurfacePatterns(themeKey: AVYRAThemeMode | string): void {
  if (typeof document === 'undefined') return;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty(
    '--AVYRA-dhaka-pattern-3',
    getThemeDhakaPatternCssValue(themeKey, 3)
  );
  rootStyle.setProperty(
    '--AVYRA-dhaka-pattern-4',
    getThemeDhakaPatternCssValue(themeKey, 4)
  );
}

