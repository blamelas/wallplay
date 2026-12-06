import type { GameId } from '../game/types';
import { drawLavaCard } from '../games/lava';
import { drawMonsterCard } from '../games/monster';
import { drawSkyCard } from '../games/sky';
import { drawJungleCard } from '../games/jungle';
import { drawBubblesCard } from '../games/bubbles';
import { drawDanceCard } from '../games/dance';
import { drawPaintCard } from '../games/paint';
import { drawNinjaCard } from '../games/ninja';

const painters: Record<GameId, (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void> = {
  lava: drawLavaCard,
  monster: drawMonsterCard,
  sky: drawSkyCard,
  jungle: drawJungleCard,
  bubbles: drawBubblesCard,
  dance: drawDanceCard,
  paint: drawPaintCard,
  ninja: drawNinjaCard,
};

export function renderCardArt(canvas: HTMLCanvasElement, id: GameId, t = 0) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  painters[id](ctx, w, h, t);
  ctx.restore();
}
