import { transparentColor } from '@/lib/colors';

/** Distance of the fine lines on the paper, and of the points to snap to. */
export const GRID_STEP = 20;
export const STRONG_GRID_STEP = 100;

export const strongGridColor = 'var(--color-canvas-grid)';
export const fineGridColor = transparentColor(strongGridColor, 60);
