import { icons, moveIcons, brandMark, pip, type IconName, type MoveIcon } from '../art/icons';
import type { GameCategory, GameMeta } from '../game/types';
import { GAME_META, GAME_CATEGORIES, CATEGORY_META, PLAY_LENGTHS, playLengthInfo } from '../game/meta';
import type { Progress, Settings } from '../core/storage';

export function icon(name: IconName, cls = ''): string {
  return `<span class="${cls}" style="display:inline-flex;width:1em;height:1em">${icons[name]}</span>`;
}

export function moveIcon(name: MoveIcon): string {
  return moveIcons[name] ?? moveIcons.jump;
}

export function starsRow(n: number, cls = 'card-stars'): string {
  return `<span class="${cls}" aria-label="${n} of 3 stars">${[0, 1, 2]
    .map((i) => icons.star.replace('<svg', `<svg class="${i < n ? 'on' : ''}"`))
    .join('')}</span>`;
}

function card(meta: GameMeta, stars: number): string {
  return `<button class="card ${meta.openEnded ? 'card-open-ended' : ''}" data-action="play" data-game="${meta.id}" style="--accent:${meta.accent}" aria-label="${meta.title}. ${meta.blurb}">
    <canvas class="card-art" data-card="${meta.id}" width="1280" height="768" aria-hidden="true"></canvas>
    <span class="card-shade" aria-hidden="true"></span>
    <span class="card-top" aria-hidden="true">${meta.movement.map((m) => `<span class="card-move">${moveIcon(m)}</span>`).join('')}</span>
    <span class="card-body">
      <span class="card-title">${meta.title}<small>${meta.cardLine}</small></span>
      ${meta.openEnded ? `<span class="card-open">${icons.sparkle} OPEN PLAY</span>` : starsRow(stars)}
    </span>
  </button>`;
}

export interface HomeState {
  progress: Progress;
  settings: Settings;
  cameraReady: boolean;
  demo: boolean;
  category: GameCategory;
}

export function homeScreen(s: HomeState): string {
  const ids = GAME_CATEGORIES[s.category];
  const cards = ids.map((id) => {
    const meta = GAME_META[id];
    const best = s.progress.games[id]?.stars ?? 0;
    return card(meta, best);
  }).join('');
  const tabs = (Object.keys(GAME_CATEGORIES) as GameCategory[])
    .map((key) => `<button class="cat-tab ${key === s.category ? 'on' : ''}" data-action="category" data-category="${key}" role="tab" aria-selected="${key === s.category}">
      <span class="cat-icon">${icons[key === 'play' ? 'play' : key === 'create' ? 'note' : key === 'lazy' ? 'moon' : 'globe']}</span>
      <span class="cat-text">${CATEGORY_META[key].label}<small>${CATEGORY_META[key].hint}</small></span>
    </button>`)
    .join('');
  const status = s.demo
    ? 'Demo controls · no camera'
    : s.cameraReady
      ? 'Camera on · raise a hand to point'
      : 'Camera off';
  const length = playLengthInfo(s.settings.playLength);
  const energy = s.settings.energyMode;
  const energyInfo = energy === 'lazy'
    ? { label: 'Lazy', hint: 'sofa-friendly hand play' }
    : energy === 'relaxed'
      ? { label: 'Relaxed', hint: 'gentle standing or sitting' }
      : { label: 'Active', hint: 'full-body play' };
  return `<div class="screen screen-home" data-screen="home">
    <header class="home-top">
      <div class="brand">
        <span class="brand-mark">${brandMark}</span>
        <span class="brand-word">WALL<b>PLAY</b></span>
      </div>
      <div class="top-actions">
        <button class="icon-btn" data-action="sound" aria-label="${s.settings.muted ? 'Unmute' : 'Mute'} sound" title="Sound">
          ${icons[s.settings.muted ? 'mute' : 'speaker']}
        </button>
        <button class="icon-btn" data-action="fullscreen" aria-label="Fullscreen" title="Fullscreen">
          ${icons.fullscreen}
        </button>
        <button class="icon-btn parent" data-action="parents" aria-label="Parents' corner" title="Parents' corner">
          ${icons.gear}
        </button>
      </div>
    </header>
    <main class="home-main">
      <div class="hero">
        <p class="hero-eyebrow">The room is the game</p>
        <h1 class="wordmark"><span class="word-wall tilt">WALL</span><span class="word-play tilt-2">PLAY</span></h1>
        <p class="tagline">Step in. <em>Play big.</em></p>
      </div>
      <nav class="category-tabs" role="tablist" aria-label="Experience type">${tabs}</nav>
      <div class="length-row">
        <button class="energy-pill ${energy}" data-action="cycle-energy" aria-label="Energy mode: ${energyInfo.label}. ${energyInfo.hint}. Tap to change.">
          ${icons[energy === 'lazy' ? 'moon' : energy === 'relaxed' ? 'leaf' : 'play']}
          <span><b>${energyInfo.label}</b><small>${energyInfo.hint}</small></span>
        </button>
        <button class="length-pill" data-action="cycle-length" aria-label="Play length: ${length.label}. ${length.hint}. Tap to change.">
          ${icons.timer}
          <span><b>${length.label} play</b><small>${length.short} · ${length.hint}</small></span>
        </button>
      </div>
      <div class="world-grid" data-count="${ids.length}">${cards}</div>
      <div class="home-foot">
        <div class="pip-note">
          <span aria-hidden="true">${pip('happy')}</span>
          <span>Pick a world.<br><span style="opacity:.6;font-size:.8em">Your body is the controller.</span></span>
        </div>
        <p class="privacy">${status}<br>No sign-in · No tracking · Free forever</p>
      </div>
    </main>
    <div class="body-cursor" id="body-cursor" aria-hidden="true">
      <div class="dwell-ring"></div>
      ${icons.sparkle}
    </div>
  </div>`;
}

export function welcomeScreen(): string {
  return `<div class="screen screen-centered welcome" data-screen="welcome" style="background:radial-gradient(70% 80% at 50% 40%, rgba(23,16,41,.36), rgba(10,5,20,.82))">
    <div class="welcome-inner" style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:clamp(12px,2.4vh,24px);animation:screen-in .8s var(--ease-out)">
      <span class="brand-mark" style="width:clamp(64px,12vmin,120px);height:auto">${brandMark}</span>
      <h1 class="wordmark" style="font-size:clamp(50px,13vmin,140px)"><span class="word-wall tilt">WALL</span><span class="word-play tilt-2">PLAY</span></h1>
      <p style="margin:0;font-family:var(--font-display);font-weight:700;font-size:clamp(16px,2.4vmin,24px);color:rgba(255,244,221,.7);letter-spacing:.02em">The room is the game.</p>
      <button class="btn btn-primary btn-big" data-action="enter" style="margin-top:2vh">Tap to wake the world ${icons.play}</button>
      <p class="privacy" style="text-align:center;max-width:60ch">Sound on. Camera optional. Everything stays on this device.
        <br>Free and open source · For ages 3–10 · Grown-ups nearby</p>
    </div>
  </div>`;
}

const SAFETY_ART = {
  floor: `<svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="8" y="42" width="52" height="24" rx="7" fill="#5B3A86"/>
    <rect x="13" y="36" width="42" height="12" rx="6" fill="#7C51B3"/>
    <circle cx="89" cy="28" r="9" fill="#FFD166"/>
    <path d="M84 48l6 18M94 48l-6 18M82 66h8M92 66h8" stroke="#FFF4DD" stroke-width="4" stroke-linecap="round"/>
    <path d="M54 72h50M54 72c8-10 38-10 50 0" stroke="#7BE0C3" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 6"/>
    <path d="M18 74h26" stroke="#FF7A5C" stroke-width="4" stroke-linecap="round"/>
  </svg>`,
  distance: `<svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="74" y="12" width="38" height="28" rx="5" fill="#B79CFF"/>
    <path d="M82 20h22M82 26h14" stroke="#2A1538" stroke-width="2" stroke-linecap="round"/>
    <circle cx="42" cy="34" r="9" fill="#FFD166"/>
    <path d="M37 52l5 24M47 52l-5 24M32 60l10 4M52 60l-10 4" stroke="#FFF4DD" stroke-width="4" stroke-linecap="round"/>
    <path d="M54 42h14M62 36l7 6-7 6" stroke="#7BE0C3" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12 34c8-6 12 6 20 0" stroke="#FF7A5C" stroke-width="3" stroke-linecap="round"/>
    <path d="M8 80h104" stroke="rgba(255,244,221,.35)" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  adult: `<svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="46" cy="26" r="9" fill="#FFD166"/>
    <path d="M40 44v28M52 44v28M34 52l12 4M58 52l-12 4" stroke="#FFF4DD" stroke-width="4" stroke-linecap="round"/>
    <circle cx="78" cy="44" r="7" fill="#FFB3A0"/>
    <path d="M74 56v18M82 56v18M70 62l8 3M86 62l-8 3" stroke="#FFB3A0" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M60 22c4-6 12-4 12 3 0 6-12 12-12 12" stroke="#FF7A5C" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M60 18c-4-6-12-4-12 3" stroke="#FF7A5C" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M12 82h96" stroke="rgba(255,244,221,.35)" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  water: `<svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M40 30h30l-4 40a8 8 0 0 1-8 7H52a8 8 0 0 1-8-7l-4-40Z" fill="#7CC7FF" fill-opacity=".7" stroke="#FFF4DD" stroke-width="3"/>
    <path d="M42 46h26" stroke="#2A1538" stroke-opacity=".35" stroke-width="3"/>
    <path d="M55 12v10M50 17l5-6 5 6" stroke="#7BE0C3" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="88" cy="28" r="12" fill="#FFD166"/>
    <path d="M82 20l-6-7M96 20l6-7M76 32h-8M100 32h8" stroke="#FFD166" stroke-width="3" stroke-linecap="round"/>
    <path d="M10 82h100" stroke="rgba(255,244,221,.35)" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
};

export function safetyScreen(showAlways: boolean): string {
  return `<div class="screen screen-centered" data-screen="safety">
    <button class="icon-btn" data-action="back" aria-label="Back" style="position:absolute;left:calc(var(--edge) + var(--overscan));top:calc(var(--edge-y) + var(--overscan))">${icons.arrowLeft}</button>
    <div class="panel safety-panel">
      <h1>Before we play</h1>
      <p class="lede">A grown-up should set the room up once. Then the wall is yours! Four little things make play safe and brilliant.</p>
      <div class="safety-grid">
        <div class="safety-item">
          <div class="safety-art">${SAFETY_ART.floor}</div>
          <b>Clear the floor</b>
          <span>Push chairs and toys to the edges. Bare feet or grippy socks.</span>
        </div>
        <div class="safety-item">
          <div class="safety-art">${SAFETY_ART.distance}</div>
          <b>Two big steps back</b>
          <span>Stay an arm's length from the wall and the projector's light.</span>
        </div>
        <div class="safety-item">
          <div class="safety-art">${SAFETY_ART.adult}</div>
          <b>A grown-up nearby</b>
          <span>Someone stays close to pause the game and catch wild jumps.</span>
        </div>
        <div class="safety-item">
          <div class="safety-art">${SAFETY_ART.water}</div>
          <b>Water & breaks</b>
          <span>Sip water, wiggle your toes, and stop when you feel tired.</span>
        </div>
      </div>
      <div class="safety-actions">
        <button class="btn btn-primary btn-big" data-action="safety-accept">All clear — let's play ${icons.play}</button>
        <label class="safety-check"><input type="checkbox" data-action="safety-always" ${showAlways ? 'checked' : ''}> Show this every time</label>
      </div>
    </div>
  </div>`;
}

const DEMO_ART = `<svg viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="34" y="72" width="150" height="54" rx="10" fill="rgba(255,244,221,.09)" stroke="rgba(255,244,221,.4)" stroke-width="3"/>
  <g fill="rgba(255,244,221,.28)">
    <rect x="44" y="82" width="18" height="12" rx="3"/><rect x="66" y="82" width="18" height="12" rx="3"/><rect x="88" y="82" width="18" height="12" rx="3"/><rect x="110" y="82" width="18" height="12" rx="3"/><rect x="132" y="82" width="18" height="12" rx="3"/><rect x="154" y="82" width="18" height="12" rx="3"/>
    <rect x="52" y="100" width="18" height="12" rx="3"/><rect x="74" y="100" width="18" height="12" rx="3"/><rect x="96" y="100" width="18" height="12" rx="3"/><rect x="118" y="100" width="18" height="12" rx="3"/><rect x="140" y="100" width="18" height="12" rx="3"/>
    <rect x="82" y="112" width="52" height="8" rx="4"/>
  </g>
  <rect x="196" y="86" width="26" height="38" rx="13" fill="#7BE0C3" stroke="#2A1538" stroke-width="3"/>
  <path d="M209 94v12" stroke="#2A1538" stroke-width="4" stroke-linecap="round"/>
  <path d="M148 44l5.5 11.6 12.8 1.8-9.3 9 2.2 12.8-11.2-5.9-11.2 5.9 2.2-12.8-9.3-9 12.8-1.8L148 44Z" fill="#FFD166"/>
  <circle cx="54" cy="42" r="5" fill="#FF7A5C"/>
  <path d="M42 50l4 10M70 48l-6 12" stroke="rgba(255,244,221,.25)" stroke-width="2" stroke-linecap="round"/>
</svg>`;

const SETUP_ART = `<svg viewBox="0 0 240 150" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="124" y="12" width="98" height="62" rx="8" stroke="rgba(255,244,221,.35)" stroke-width="2.5" stroke-dasharray="5 7"/>
  <rect x="134" y="22" width="78" height="42" rx="5" fill="rgba(255,209,102,.12)" stroke="rgba(255,209,102,.4)" stroke-width="2"/>
  <path d="M173 32l3.4 7.2 7.9 1.1-5.7 5.6 1.4 7.9-7-3.7-7 3.7 1.4-7.9-5.7-5.6 7.9-1.1 3.4-7.2Z" fill="#FFD166"/>
  <circle cx="72" cy="34" r="12" stroke="#FFF4DD" stroke-width="2.6" fill="rgba(255,244,221,.08)"/>
  <path d="M72 48v34M72 56l-18 14M72 56l18 14M72 82l-14 26M72 82l14 26" stroke="#FFF4DD" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M52 116h40" stroke="rgba(255,244,221,.3)" stroke-width="2" stroke-linecap="round"/>
  <path d="M44 126c14-10 44-10 58 0" stroke="rgba(123,224,195,.55)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="4 6"/>
  <rect x="24" y="100" width="38" height="22" rx="6" fill="#FFB35C"/>
  <circle cx="43" cy="111" r="7" fill="#2A1538"/>
  <circle cx="45.5" cy="108.5" r="2" fill="#FFF4DD"/>
  <path d="M43 61l-5 9h10l-5-9Z" fill="#7BE0C3"/>
  <circle cx="148" cy="117" r="4" fill="#7BE0C3"/>
  <circle cx="205" cy="48" r="3" fill="#FF7A5C"/>
  <path d="M16 72l5-5M16 84l5 5" stroke="rgba(255,244,221,.25)" stroke-width="2" stroke-linecap="round"/>
</svg>`;

export interface SetupState {
  gameTitle: string;
  gameId: string;
  mode: 'choose' | 'loading' | 'live' | 'demo' | 'error';
  loadingText: string;
  loadingPct: number;
  error: string;
  source: 'camera' | 'demo' | null;
  calibProgress: number;
  calibReady: boolean;
  calibStatus: string;
  checks: { jump: boolean; duck: boolean; lean: boolean; arms: boolean };
  chips: { body: boolean; light: boolean; distance: boolean; center: boolean };
  lightWarn: boolean;
  distanceHint: string;
  startEnabled: boolean;
  model: 'lite' | 'full';
  demoOnly: boolean;
  lazy: boolean;
}

export function setupScreen(s: SetupState): string {
  const chips = [
    { on: s.chips.body, text: s.chips.body ? 'I can see you' : 'Looking for you…' },
    { on: s.chips.light, text: s.lightWarn ? 'A little dark' : 'Light looks good' },
    { on: s.chips.distance, text: s.chips.distance ? 'Nice distance' : s.distanceHint },
    { on: s.chips.center, text: s.chips.center ? 'Centred' : 'Move to centre' },
  ]
    .map((c) => `<span class="chip ${c.on ? 'ok' : 'warn'}"><span class="dot"></span>${c.text}</span>`)
    .join('');
  const check = (key: keyof SetupState['checks'], label: string, ico: string) =>
    `<div class="move-check ${s.checks[key] ? 'on' : ''}" data-check="${key}">
      ${moveIcon(ico as MoveIcon)}
      <span>${label}</span>
      <span class="tick">${icons.check}</span>
    </div>`;
  const demoHelp =
    s.mode === 'demo'
      ? `<div class="privacy-note">${icons.info}<span><b>Demo controls</b><br>This is a keyboard + mouse stand-in, not camera tracking. Testers and camera-less families can still play: <b>A / D</b> move · <b>Space</b> jump · <b>S</b> crouch · <b>W</b> arms up · <b>E</b> arms wide · <b>Q / R</b> reach · mouse paints & pops.</span></div>`
      : '';
  return `<div class="screen screen-setup" data-screen="setup">
    <header class="setup-head">
      <div style="display:flex;align-items:center;gap:.8em;min-width:0">
        <button class="icon-btn" data-action="back" aria-label="Back">${icons.arrowLeft}</button>
        <div style="min-width:0">
          <h1>Let's get you seen</h1>
          <p class="sub">${s.gameTitle} is ready when you are</p>
        </div>
      </div>
      <div class="top-actions">
        <button class="icon-btn parent" data-action="parents" aria-label="Parents' corner">${icons.gear}</button>
      </div>
    </header>
    <div class="setup-body">
      <div class="camera-panel ${s.mode === 'live' ? 'live' : ''}" id="camera-panel">
        <canvas id="camera-preview" width="960" height="720"></canvas>
        <div class="cam-placeholder">
          <div class="cam-art">${s.mode === 'demo' ? DEMO_ART : SETUP_ART}</div>
          <div>${s.mode === 'demo' ? 'Demo mode — no camera' : s.mode === 'error' ? 'Camera needs a hand' : 'Your camera stays on this device'}</div>
          <div style="font-size:.8em;opacity:.6;max-width:34ch">${s.mode === 'demo' ? 'You are using keyboard + mouse controls. Nothing is being filmed.' : 'Position yourself so your head and feet are inside the dotted frame.'}</div>
        </div>
        <div class="safe-zone"></div>
        ${s.mode === 'live' ? `<div class="cam-chips" id="setup-chips">${chips}</div>` : ''}
        <div class="camera-note">${icons.lock} No video ever leaves this device</div>
      </div>
      <div class="setup-side">
        <div class="panel setup-card" style="display:${s.mode === 'live' ? 'none' : 'block'}">
          <div class="setup-step"><span class="step-num">${s.mode === 'demo' ? '✓' : s.mode === 'loading' ? '…' : '1'}</span> ${s.mode === 'demo' ? 'Demo mode' : s.mode === 'loading' ? 'Waking up the camera' : s.mode === 'error' ? 'Camera needs a hand' : 'Choose how to play'}</div>
          <div class="cam-choice" data-group="choice" style="display:${s.mode === 'choose' ? 'grid' : 'none'}">
            <button class="choice ${s.source === 'camera' ? 'on' : ''}" data-action="use-camera">
              ${icons.camera}
              <b>Use camera</b>
              <span>Move your whole body.</span>
            </button>
            <button class="choice ${s.source === 'demo' ? 'on' : ''}" data-action="use-demo">
              ${icons.sparkle}
              <b>Try demo</b>
              <span>Keyboard + mouse.</span>
            </button>
          </div>
          <div data-group="loading" style="display:${s.mode === 'loading' ? 'block' : 'none'};margin-top:1em">
            <div id="setup-loading-text" style="font-family:var(--font-display);font-weight:700;font-size:clamp(15px,2vmin,19px)">${s.loadingText || 'Waking up the camera…'}</div>
            <div class="hud-progress" style="margin-top:.7em;height:12px"><i id="setup-loading-bar" style="width:${Math.round(s.loadingPct * 100)}%"></i></div>
            <p class="setup-desc">The tracking model lives on this device. First time can take a few seconds.</p>
          </div>
          <div class="setup-error" data-group="error" style="display:${s.mode === 'error' ? 'block' : 'none'};margin-top:1em">${s.error || 'The camera could not start.'}
            <div class="sheet-actions">
              <button class="btn btn-sm btn-coral" data-action="retry-camera">${icons.refresh} Try again</button>
              <button class="btn btn-sm btn-ghost" data-action="use-demo">Use demo instead</button>
            </div>
          </div>
          ${demoHelp}
          <div class="demo-keys" style="display:${s.mode === 'demo' ? 'grid' : 'none'}">
            <span><b class="kbd">A</b><b class="kbd">D</b> move</span><span><b class="kbd">SPACE</b> jump</span>
            <span><b class="kbd">S</b> crouch</span><span><b class="kbd">W</b> arms up</span>
            <span><b class="kbd">E</b> arms wide</span><span><b class="kbd">Q</b> / <b class="kbd">R</b> reach</span>
            <span style="grid-column:1/-1">Mouse paints, pops bubbles and reaches for lanterns.</span>
          </div>
          <div class="sheet-actions" style="display:${s.mode === 'demo' ? 'flex' : 'none'}">
            <button class="btn btn-sm btn-ghost" data-action="use-camera">${icons.camera} Use the camera instead</button>
          </div>
          <p class="setup-desc" style="display:${s.mode === 'choose' ? 'block' : 'none'}">Camera processing happens in your browser. No accounts, no uploads, no recordings — ever.</p>
        </div>
        <div class="panel setup-card setup-tips" data-group="tips" style="display:${s.mode === 'choose' ? 'block' : 'none'}">
          <div class="setup-step">A good camera spot</div>
          <ul class="tips-list">
            <li><b>Chest height</b><span>Camera level with the child's tummy, tilted slightly down.</span></li>
            <li><b>Head to feet</b><span>Leave room above the head and below the toes.</span></li>
            <li><b>Soft, even light</b><span>Face a window or lamp; avoid a bright screen behind.</span></li>
          </ul>
        </div>
        <div class="panel setup-card setup-live" data-group="live" style="display:${s.mode === 'live' ? 'flex' : 'none'};flex-direction:column">
          <div class="setup-step"><span class="step-num">✓</span> Camera check</div>
          <div class="calib-ring-wrap">
            <div class="calib-ring">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle class="ring-bg" cx="50" cy="50" r="42"></circle>
                <circle class="ring-fg" id="calib-ring" cx="50" cy="50" r="42" stroke-dasharray="263.9" stroke-dashoffset="${263.9 * (1 - s.calibProgress)}"></circle>
              </svg>
              <span class="avatar-mini">${icons.user}</span>
            </div>
            <div class="calib-status" id="calib-status">${s.calibStatus}<small>${s.lazy ? 'Sofa mode — hands and upper body are enough' : s.calibReady ? 'You are measured! Now try your moves.' : 'Head to feet inside the frame'}</small></div>
          </div>
          ${s.lazy
            ? `<div class="lazy-setup-note">${icons.moon}<span><b>No standing required.</b> Sit or recline — move a hand, point or pinch. The big camera panel on the left shows what the camera sees.</span></div>`
            : `<div class="move-checks">
            ${check('jump', 'Jump', 'jump')}
            ${check('duck', 'Crouch', 'duck')}
            ${check('lean', 'Lean', 'lean')}
            ${check('arms', 'Arms up', 'reach')}
          </div>
          <p class="setup-desc">These just teach the game your style. Miss one? No problem — you can start now.</p>`}
          <div class="setup-ready">
            <span class="setup-ready-pip" aria-hidden="true">${pip('happy')}</span>
            <div><b>Everything stays on this device</b><span>Move naturally — the worlds are forgiving. A grown-up can hold the pause button at any time.</span></div>
          </div>
        </div>
        <div class="setup-actions">
          <button class="btn btn-ghost btn-sm" data-action="back">${icons.arrowLeft} Worlds</button>
          <span class="spacer"></span>
          ${s.mode === 'live' ? `<button class="link-btn" data-action="use-demo">Use demo instead</button>` : ''}
          ${s.mode === 'live' ? `<button class="link-btn" data-action="skip-calibration">Skip setup</button>` : ''}
          <button class="btn btn-primary" id="setup-start" data-action="start-play" ${s.startEnabled ? '' : 'disabled'}>
            ${icons.play} ${s.mode === 'demo' ? 'Play demo' : s.lazy ? 'Start relaxing' : 'Start playing'}
          </button>
        </div>
        <p class="privacy" style="text-align:left;margin:0">${s.model === 'full' ? 'Full tracking' : 'Lightweight tracking'} · local only · MIT/Apache-2.0</p>
      </div>
    </div>
  </div>`;
}

export function hudHTML(meta: GameMeta, demo: boolean): string {
  const pause = `<button class="pause-hold" data-action="hold-pause" aria-label="Pause game (hold)">
    <span class="hold-ring" id="pause-ring"></span>
    ${icons.pause}
  </button>`;
  if (meta.openEnded) {
    return `<div class="hud-layer open ${demo ? 'demo' : ''}">
      <div class="hud-top">
        <div class="hud-open-title"><span>${icons.sparkle}</span>${meta.title}</div>
        <div class="hud-right">${pause}</div>
      </div>
      <div class="hud-hint hide" id="hud-hint">${icons.sparkle}<span id="hud-hint-text"></span></div>
      <div class="hud-prompt" id="hud-prompt" style="display:none"></div>
      ${demo ? `<div class="demo-badge">${icons.info} Demo mode · not camera tracking</div>
        <div class="demo-help"><span><b class="kbd">A</b><b class="kbd">D</b> move</span><span><b class="kbd">SPACE</b> jump</span><span><b class="kbd">S</b> crouch</span><span><b class="kbd">W</b> arms up</span><span><b class="kbd">E</b> arms wide</span><span><b class="kbd">Q</b><b class="kbd">R</b> reach</span><span>+ mouse</span></div>` : ''}
    </div>`;
  }
  return `<div class="hud-layer ${demo ? 'demo' : ''}">
    <div class="hud-top">
      <div class="hud-score" id="hud-score">${icons[meta.scoreIcon]}<span id="hud-score-num">0</span></div>
      <div class="hud-center">
        <div class="hud-progress"><i id="hud-progress-bar" style="width:0%"></i></div>
        <div class="hud-goal" id="hud-goal"></div>
      </div>
      <div class="hud-right">
        <div class="hud-combo" id="hud-combo">x0</div>
        ${pause}
      </div>
    </div>
    <div class="hud-hint hide" id="hud-hint">${icons.sparkle}<span id="hud-hint-text"></span></div>
    <div class="hud-prompt" id="hud-prompt" style="display:none"></div>
    ${demo ? `<div class="demo-badge">${icons.info} Demo mode · not camera tracking</div>
      <div class="demo-help"><span><b class="kbd">A</b><b class="kbd">D</b> move</span><span><b class="kbd">SPACE</b> jump</span><span><b class="kbd">S</b> crouch</span><span><b class="kbd">W</b> arms up</span><span><b class="kbd">E</b> arms wide</span><span><b class="kbd">Q</b><b class="kbd">R</b> reach</span><span>+ mouse</span></div>` : ''}
  </div>`;
}

export function countdownHTML(meta: GameMeta): string {
  const lazy = meta.category === 'lazy';
  const hints = lazy
    ? [['arms', 'Point'], ['reach', 'Pinch'], ['dance', 'Open palm']] as const
    : meta.movement.slice(0, 3).map((m) => [m, m === 'arms' ? 'Arms wide' : m === 'reach' ? 'Reach up' : m === 'duck' ? 'Crouch' : m === 'run' ? 'Run' : m === 'lean' ? 'Lean' : m === 'dance' ? 'Dance' : 'Jump'] as const);
  return `<div class="countdown" id="countdown">
    <div class="count-title">${meta.title}</div>
    <div class="count-num" id="count-num">3</div>
    <div class="count-hints">
      ${hints.map(([m, label]) => `<span class="count-hint">${moveIcon(m)}${label}</span>`).join('')}
    </div>
    <div class="count-sub">${lazy ? 'Get comfy…' : 'Get ready…'}</div>
  </div>`;
}

export function pauseHTML(): string {
  return `<div class="screen screen-centered" style="background:rgba(10,5,20,.62);backdrop-filter:blur(7px)">
    <div class="panel pause-panel">
      <h2>Paused</h2>
      <p>The world is holding its breath. Time for a grown-up check-in.</p>
      <div class="pause-actions">
        <button class="btn btn-primary btn-big" data-action="resume">${icons.play} Keep playing</button>
        <div class="row">
          <button class="btn btn-ghost btn-sm" data-action="restart">${icons.restart} Restart</button>
          <button class="btn btn-ghost btn-sm" data-action="parents">${icons.gear} Parents</button>
        </div>
        <button class="btn btn-ghost btn-sm" data-action="record-start">${icons.camera} Record a 20s moment</button>
        <p style="margin:0.2em 0 0;font-size:clamp(10px,1.3vmin,12px);font-weight:700;color:rgba(255,244,221,.45)">Local only · includes the camera image and sound</p>
        <button class="btn btn-coral btn-sm" data-action="stop-game">${icons.home} Stop & go home</button>
      </div>
    </div>
  </div>`;
}

export function recordingHTML(url: string, seconds: number): string {
  return `<div class="screen screen-centered" style="background:rgba(10,5,20,.72);backdrop-filter:blur(7px)">
    <div class="panel record-panel">
      <div class="results-kicker">A little moment</div>
      <h2>Your ${Math.round(seconds)}-second clip</h2>
      <p>Recorded locally. It includes the camera image and the sound mix — nothing was uploaded. Download it only if you want to keep it.</p>
      <video src="${url}" controls autoplay playsinline aria-label="Recorded WALLPLAY clip"></video>
      <div class="result-actions">
        <button class="btn btn-primary" data-action="record-download">${icons.download} Download clip</button>
        <button class="btn btn-ghost" data-action="record-close">${icons.play} Keep playing</button>
      </div>
      <p style="margin:0.8em 0 0;font-size:clamp(10px,1.3vmin,12px);font-weight:700;color:rgba(255,244,221,.4)">The clip disappears when this panel closes unless you download it.</p>
    </div>
  </div>`;
}

export function lostHTML(demoSupported = true): string {
  return `<div class="screen screen-centered" id="lost-overlay" style="background:rgba(10,5,20,.5);backdrop-filter:blur(2px);pointer-events:none">
    <div style="display:flex;flex-direction:column;align-items:center;gap:1em;text-align:center;max-width:560px">
      <span style="width:clamp(80px,12vmin,130px)" aria-hidden="true">${pip('wow')}</span>
      <h1 style="margin:0;font-family:var(--font-display);font-size:clamp(26px,4.6vmin,46px);line-height:1">Where'd you go?</h1>
      <p style="margin:0;font-weight:800;color:rgba(255,244,221,.7);font-size:clamp(14px,1.9vmin,18px)">Step back into the light — the game will wait for you.</p>
      ${demoSupported ? `<button class="btn btn-ghost btn-sm" data-action="use-demo-midgame" style="pointer-events:auto;margin-top:.6em">Camera trouble? Use demo controls</button>` : ''}
    </div>
  </div>`;
}

export interface ResultView {
  title: string;
  kicker: string;
  stars: number;
  score: number;
  scoreLabel: string;
  bestText: string;
  gameId: string;
  canSaveArt: boolean;
  timeUp: boolean;
  openEnded?: boolean;
  durationText?: string;
}

export function resultsHTML(r: ResultView): string {
  return `<div class="screen screen-centered" style="background:radial-gradient(70% 80% at 50% 42%, rgba(23,16,41,.58), rgba(10,5,20,.88));backdrop-filter:blur(5px)">
    <div class="panel results-panel">
      <div class="results-kicker">${r.kicker}</div>
      <h1>${r.title}</h1>
      ${r.openEnded
        ? `<div class="result-open"><span class="result-open-orb">${icons.sparkle}</span><div>${r.durationText ?? 'A moment made together'}<small>No score — just play, sound and light.</small></div></div>`
        : `<div class="result-stars">
        ${[0, 1, 2].map((i) => `<span style="display:inline-flex;width:clamp(38px,7vmin,74px);height:auto;color:${i < r.stars ? 'var(--gold)' : 'rgba(255,244,221,.14)'}${i < r.stars ? ';filter:drop-shadow(0 6px 18px rgba(255,209,102,.45))' : ''};animation:${i < r.stars ? `star-in .6s var(--ease-snap) ${i * 0.15}s both` : 'none'}">${icons.star}</span>`).join('')}
      </div>
      <div class="result-score">${Math.round(r.score).toLocaleString('en-US')} <small>${r.scoreLabel}</small></div>
      <div class="result-best">${r.bestText}</div>`}
      <div class="result-actions">
        <button class="btn btn-primary btn-big" data-action="play-again" data-game="${r.gameId}">${icons.restart} Play again</button>
        <button class="btn btn-ghost" data-action="worlds">${icons.globe} Another world</button>
        ${r.canSaveArt ? `<button class="btn btn-mint" data-action="save-art">${icons.download} Save artwork</button>` : ''}
      </div>
      <div class="result-actions" style="margin-top:.6em">
        <button class="link-btn" data-action="parents">Parents' corner</button>
        <button class="link-btn" data-action="home">Back to the garden</button>
      </div>
      ${r.timeUp ? `<p style="margin:1em 0 0;font-weight:800;color:var(--gold);font-size:clamp(12px,1.5vmin,14px)">That was a lovely long play. A stretch break is waiting.</p>` : ''}
    </div>
  </div>`;
}

export function breakHTML(minutes: number): string {
  return `<div class="screen screen-centered" style="background:radial-gradient(70% 80% at 50% 42%, rgba(23,16,41,.55), rgba(10,5,20,.9));backdrop-filter:blur(6px)">
    <div class="panel break-panel">
      <div style="width:clamp(70px,10vmin,110px);margin:0 auto">${pip('happy')}</div>
      <div class="results-kicker" style="margin-top:.6em">A gentle pause</div>
      <h1>Time for a stretch</h1>
      <p style="margin:.5em auto 0;max-width:44ch;font-weight:700;color:rgba(255,244,221,.65);font-size:clamp(13px,1.7vmin,16px)">You have been playing for about ${minutes} minute${minutes === 1 ? '' : 's'}. Your body did something amazing. Give it a little thank-you.</p>
      <div class="break-stretches">
        <div class="break-stretch">${icons.sun}<b>Reach the sky</b><span>10 slow breaths</span></div>
        <div class="break-stretch">${icons.leaf}<b>Wiggle & shake</b><span>loose arms, loose legs</span></div>
        <div class="break-stretch">${icons.heart}<b>Sip water</b><span>slow and steady</span></div>
      </div>
      <div class="result-actions">
        <button class="btn btn-primary btn-big" data-action="home">${icons.home} Back to the garden</button>
        <button class="btn btn-ghost btn-sm" data-action="break-continue">Grown-up: keep playing</button>
      </div>
    </div>
  </div>`;
}

export interface SheetState {
  settings: Settings;
  cameraLive: boolean;
  cameraError: string;
  hasArtwork: boolean;
  modelBusy: boolean;
}

export function parentSheet(s: SheetState): string {
  const diffs: Array<[string, string]> = [['auto', 'Auto'], ['gentle', 'Gentle'], ['normal', 'Normal'], ['brave', 'Brave']];
  const lengths: Array<[string, string]> = PLAY_LENGTHS.map((l) => [l.id, l.label]);
  const energies: Array<[string, string]> = [['active', 'Active'], ['relaxed', 'Relaxed'], ['lazy', 'Lazy']];
  const postures: Array<[string, string]> = [['auto', 'Auto'], ['standing', 'Standing'], ['seated', 'Sitting'], ['reclining', 'Reclining']];
  const corners: Array<[string, string]> = [['tr', 'Top R'], ['tl', 'Top L'], ['br', 'Bottom R'], ['bl', 'Bottom L']];
  const sessions: Array<[number, string]> = [[0, 'Off'], [10, '10m'], [15, '15m'], [20, '20m'], [30, '30m']];
  const qualities: Array<[string, string]> = [['auto', 'Auto'], ['high', 'High'], ['balanced', 'Balanced'], ['lite', 'Lite']];
  const models: Array<[string, string]> = [['lite', 'Light'], ['full', 'Full']];
  const reminder: Array<[string, string]> = [['always', 'Always'], ['once', 'Once'], ['never', 'Never']];
  const seg = (name: string, items: Array<[string | number, string]>, current: string | number) =>
    `<div class="seg" data-seg="${name}">${items
      .map(([v, label]) => `<button class="${String(v) === String(current) ? 'on' : ''}" data-action="set-${name}" data-value="${v}">${label}</button>`)
      .join('')}</div>`;
  return `<div class="sheet-wrap" id="parent-sheet">
    <div class="backdrop" data-action="close-parent"></div>
    <aside class="panel sheet" role="dialog" aria-modal="true" aria-label="Parents' corner">
      <div class="sheet-head">
        <div>
          <h2>Parents' corner</h2>
          <p>Everything local. Nothing leaves this device.</p>
        </div>
        <button class="icon-btn" data-action="close-parent" aria-label="Close">${icons.close}</button>
      </div>
      <div class="sheet-body">
        <div class="sheet-section">
          <h3>Sound</h3>
          <div class="setting-row">
            <div class="label">Mute everything <small>Silence the whole playground</small></div>
            <button class="switch ${s.settings.muted ? 'on' : ''}" data-action="toggle-mute" aria-label="Mute" aria-pressed="${s.settings.muted}"></button>
          </div>
          <div class="setting-row">
            <div class="label">Master</div>
            <input type="range" min="0" max="1" step="0.01" value="${s.settings.master}" data-setting="master" aria-label="Master volume">
            <span class="value" data-value="master">${Math.round(s.settings.master * 100)}%</span>
          </div>
          <div class="setting-row">
            <div class="label">Music</div>
            <input type="range" min="0" max="1" step="0.01" value="${s.settings.music}" data-setting="music" aria-label="Music volume">
            <span class="value" data-value="music">${Math.round(s.settings.music * 100)}%</span>
          </div>
          <div class="setting-row">
            <div class="label">Effects</div>
            <input type="range" min="0" max="1" step="0.01" value="${s.settings.sfx}" data-setting="sfx" aria-label="Effects volume">
            <span class="value" data-value="sfx">${Math.round(s.settings.sfx * 100)}%</span>
          </div>
        </div>
        <div class="sheet-section">
          <h3>Play</h3>
          <div class="setting-row">
            <div class="label">Energy mode <small>Active, gentle or sofa-friendly</small></div>
            ${seg('energy', energies, s.settings.energyMode)}
          </div>
          <div class="setting-row">
            <div class="label">Difficulty <small>Games also adapt by themselves</small></div>
            ${seg('difficulty', diffs, s.settings.difficulty)}
          </div>
          <div class="setting-row">
            <div class="label">World length <small>Quick challenge, long play or endless rounds</small></div>
            ${seg('length', lengths, s.settings.playLength)}
          </div>
          <div class="setting-row">
            <div class="label">Play session <small>Then a stretch break appears</small></div>
            ${seg('session', sessions, s.settings.sessionMinutes)}
          </div>
          <div class="setting-row">
            <div class="label">Calm mode <small>Fewer flashes, softer motion</small></div>
            <button class="switch ${s.settings.reducedMotion ? 'on' : ''}" data-action="toggle-calm" aria-label="Calm mode" aria-pressed="${s.settings.reducedMotion}"></button>
          </div>
        </div>
        <div class="sheet-section">
          <h3>Display</h3>
          <div class="setting-row">
            <div class="label">Fullscreen</div>
            <button class="btn btn-sm btn-ghost" data-action="fullscreen">${icons.fullscreen} Toggle</button>
          </div>
          <div class="setting-row">
            <div class="label">Projector safe edge <small>Keeps UI away from overscan</small></div>
            <input type="range" min="0" max="0.06" step="0.005" value="${s.settings.overscan}" data-setting="overscan" aria-label="Overscan padding">
            <span class="value" data-value="overscan">${Math.round(s.settings.overscan * 100)}%</span>
          </div>
          <div class="setting-row">
            <div class="label">Quality <small>Auto adapts to the device</small></div>
            ${seg('quality', qualities, s.settings.quality)}
          </div>
        </div>
        <div class="sheet-section">
          <h3>Camera & tracking</h3>
          <div class="setting-row">
            <div class="label">Camera <small>${s.cameraLive ? 'Tracking locally' : s.cameraError || 'Off'}</small></div>
            <button class="btn btn-sm btn-ghost" data-action="camera-setup">${icons.camera} Setup</button>
          </div>
          <div class="setting-row">
            <div class="label">Live player <small>Project the camera into the worlds</small></div>
            <button class="switch ${s.settings.liveCamera ? 'on' : ''}" data-action="toggle-live-camera" aria-label="Live camera visuals" aria-pressed="${s.settings.liveCamera}"></button>
          </div>
          <div class="setting-row">
            <div class="label">Camera preview <small>Always-visible trust preview</small></div>
            <button class="switch ${s.settings.showPreview ? 'on' : ''}" data-action="toggle-preview" aria-label="Show camera preview" aria-pressed="${s.settings.showPreview}"></button>
          </div>
          <div class="setting-row">
            <div class="label">Preview corner</div>
            ${seg('corner', corners, s.settings.previewCorner)}
          </div>
          <div class="setting-row">
            <div class="label">Preview size</div>
            <input type="range" min="0.11" max="0.3" step="0.01" value="${s.settings.previewSize}" data-setting="previewSize" aria-label="Preview size">
            <span class="value" data-value="previewSize">${Math.round(s.settings.previewSize * 100)}%</span>
          </div>
          <div class="setting-row">
            <div class="label">Body position <small>Auto is best; override if needed</small></div>
            ${seg('posture', postures, s.settings.postureMode)}
          </div>
          <div class="setting-row">
            <div class="label">Tracking model <small>Light is faster; Full is sharper</small></div>
            ${seg('model', models, s.settings.visionModel)}
          </div>
          <div class="privacy-note" style="margin-top:.6em">${icons.lock}<span>Camera frames are processed in this browser tab. They are never uploaded, recorded or stored. No account, no analytics, no chat.</span></div>
        </div>
        <div class="sheet-section">
          <h3>Art & safety</h3>
          <div class="setting-row">
            <div class="label">Allow artwork download <small>Magic Paint can save a PNG</small></div>
            <button class="switch ${s.settings.allowArtworkDownload ? 'on' : ''}" data-action="toggle-artwork" aria-label="Allow artwork download" aria-pressed="${s.settings.allowArtworkDownload}"></button>
          </div>
          ${s.hasArtwork ? `<div class="sheet-actions"><button class="btn btn-sm btn-mint" data-action="save-art">${icons.download} Save latest artwork</button></div>` : ''}
          <div class="setting-row">
            <div class="label">Safety reminder</div>
            ${seg('reminder', reminder, s.settings.safetyReminder)}
          </div>
          <div class="setting-row">
            <div class="label">Local data <small>Settings, stars and artwork settings only</small></div>
            <button class="btn btn-sm btn-coral" data-action="reset-data">${icons.refresh} Reset</button>
          </div>
        </div>
        <div class="sheet-section">
          <h3>About</h3>
          <p style="margin:0;font-weight:700;font-size:clamp(12px,1.5vmin,14px);line-height:1.5;color:rgba(255,244,221,.6)">
            WALLPLAY is free, open source and made for living rooms. Coded with TypeScript and Canvas, tracked with MediaPipe (Apache-2.0), scored with original procedural audio. No ads, no accounts, no data collection, no in-app purchases.
          </p>
          <div class="sheet-actions">
            <a class="btn btn-sm btn-ghost" href="/licenses.html" target="_blank" rel="noopener">${icons.info} Licences</a>
            <a class="btn btn-sm btn-ghost" href="/docs.html" target="_blank" rel="noopener">${icons.globe} How it works</a>
            <a class="btn btn-sm btn-ghost" href="https://github.com/blamelas/wallplay" target="_blank" rel="noopener">Source</a>
          </div>
        </div>
      </div>
    </aside>
  </div>`;
}

export function demoHelpSheet(): string {
  return `<div class="privacy-note" style="margin:1em 0">${icons.info}<span><b>Demo mode</b> is a keyboard and mouse stand-in. It is clearly labelled in-game and is never presented as webcam tracking. Use it to test, or when no camera is available.</span></div>`;
}
