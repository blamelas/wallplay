import type { Game, GameId } from './types';
import { LavaGame } from '../games/lava';
import { MonsterGame } from '../games/monster';
import { SkyGame } from '../games/sky';
import { JungleGame } from '../games/jungle';
import { BubbleGame } from '../games/bubbles';
import { DanceGame } from '../games/dance';
import { PaintGame } from '../games/paint';
import { NinjaGame } from '../games/ninja';
import { OrchestraGame } from '../games/orchestra';
import { GardenGame } from '../games/garden';
import { LightGame } from '../games/light';
import { UniverseGame } from '../games/universe';
import { SculptureGame } from '../games/sculpture';
import { DreamPainterGame } from '../games/dream-painter';
import { CosmicTouchGame } from '../games/cosmic-touch';
import { MagicBubblesGame } from '../games/magic-bubbles';
import { AquariumGame } from '../games/aquarium';
import { CloudGardenGame } from '../games/cloud-garden';
import { MusicDreamsGame } from '../games/music-dreams';
import { MagicMirrorGame } from '../games/magic-mirror';
import { StoryWorldsGame } from '../games/story-worlds';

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
    case 'orchestra':
      return new OrchestraGame();
    case 'garden':
      return new GardenGame();
    case 'light':
      return new LightGame();
    case 'universe':
      return new UniverseGame();
    case 'sculpture':
      return new SculptureGame();
    case 'dreamPainter':
      return new DreamPainterGame();
    case 'cosmicTouch':
      return new CosmicTouchGame();
    case 'magicBubbles':
      return new MagicBubblesGame();
    case 'aquarium':
      return new AquariumGame();
    case 'cloudGarden':
      return new CloudGardenGame();
    case 'musicDreams':
      return new MusicDreamsGame();
    case 'magicMirror':
      return new MagicMirrorGame();
    case 'storyWorlds':
      return new StoryWorldsGame();
    default:
      return new LavaGame();
  }
}
