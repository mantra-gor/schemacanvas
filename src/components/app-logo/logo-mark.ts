export interface LogoColors {
    tile: string;
    /** The line and the node it starts from. */
    line: string;
    /** The node it ends at. */
    accent: string;
}

/** Two linked nodes, and the link is an S. As SVG, for a 24 × 24 view box. */
export const logoShapes = ({ tile, line, accent }: LogoColors): string =>
    `<rect width="24" height="24" rx="6.5" fill="${tile}"/>` +
    `<path d="M15 7h-4.75a2.5 2.5 0 0 0 0 5h3.5a2.5 2.5 0 0 1 0 5H9" fill="none" stroke="${line}" stroke-width="2.1" stroke-linecap="round"/>` +
    `<rect x="14.6" y="4.6" width="4.8" height="4.8" rx="1.4" fill="${line}"/>` +
    `<rect x="4.6" y="14.6" width="4.8" height="4.8" rx="1.4" fill="${accent}"/>`;
