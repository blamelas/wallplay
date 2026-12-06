import type { Game, GameId } from './types';
import { LavaGame } from '../games/lava';
import { MonsterGame } from '../games/monster';
import { SkyGame } from '../games/sky';
import { JungleGame } from '../games/jungle';
import { BubbleGame } from '../games/bubbles';
import { DanceGame } from '../games/dance';
import { PaintGame } from '../games/paint';
import { NinjaGame } from '../games/ninja';

export function createGame(id: GameId): Game {
  switch (id) {
    case 'lava':
      return new LavaGame();
    case 'monster':
      return new MonsterGame();
    case 'sky':
      return new SkyGame();
    case 'jungle':
      return new JungleGame();
    case 'bubbles':
      return new BubbleGame();
    case 'dance':
      return new DanceGame();
    case 'paint':
      return new PaintGame();
    case 'ninja':
      return new NinjaGame();
    default:
      return new LavaGame();
  }
}
