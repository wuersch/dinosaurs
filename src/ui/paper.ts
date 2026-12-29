/** The bare page: one paper, wherever nothing is painted. What it looks like stands in index.html (`--paper`), because the loading page needs it before this code is there. Laid down it takes the blend mode with it. */
export const PAPER = 'background:var(--paper);background-blend-mode:multiply';
/** The same as a pattern to fill a canvas with, whose units are css pixels, d device pixels each. Plain in its colour until the grain is there. */
export class Paper {
  private readonly parts = /^\s*(#\w+)\s+url\("(.*)"\)\s*$/s.exec(getComputedStyle(document.documentElement).getPropertyValue('--paper'));
  private readonly grain = new Image();
  private made: { d: number; fill: CanvasPattern } | null = null;
  constructor() {
    if (this.parts) this.grain.src = this.parts[2]!;
  }
  fill(c: CanvasRenderingContext2D, d: number): CanvasPattern | string {
    const colour = this.parts?.[1] ?? '#fbf6e7',
      { grain } = this;
    if (!grain.complete || !grain.naturalWidth) return colour;
    if (this.made?.d !== d) {
      const tile = document.createElement('canvas'),
        g = tile.getContext('2d')!;
      tile.width = Math.round(grain.naturalWidth * d);
      tile.height = Math.round(grain.naturalHeight * d);
      g.fillStyle = colour;
      g.fillRect(0, 0, tile.width, tile.height);
      g.globalCompositeOperation = 'multiply';
      g.drawImage(grain, 0, 0, tile.width, tile.height);
      const fill = c.createPattern(tile, 'repeat')!;
      fill.setTransform(new DOMMatrix().scale(grain.naturalWidth / tile.width, grain.naturalHeight / tile.height));
      this.made = { d, fill };
    }
    return this.made!.fill;
  }
}
