import type { GameId } from '../game/types';
import { drawLavaCard } from '../games/lava';
import { drawMonsterCard } from '../games/monster';
import { drawSkyCard } from '../games/sky';
import { drawJungleCard } from '../games/jungle';
import { drawBubblesCard } from '../games/bubbles';
import { drawDanceCard } from '../games/dance';
import { drawPaintCard } from '../games/paint';
import { drawNinjaCard } from '../games/ninja';
import { drawOrchestraCard } from '../games/orchestra';
import { drawGardenCard } from '../games/garden';
import { drawLightCard } from '../games/light';
import { drawUniverseCard } from '../games/universe';
import { drawSculptureCard } from '../games/sculpture';

const painters: Record<GameId, (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void> = {
  lava: drawLavaCard,
  monster: drawMonsterCard,
  sky: drawSkyCard,
  jungle: drawJungleCard,
  bubbles: drawBubblesCard,
  dance: drawDanceCard,
  paint: drawPaintCard,
  ninja: drawNinjaCard,
  orchestra: drawOrchestraCard,
  garden: drawGardenCard,
  light: drawLightCard,
  universe: drawUniverseCard,
  sculpture: drawSculptureCard,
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
