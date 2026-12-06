import './style.css';
import { App } from './app';

function fatal(message: string) {
  const ui = document.getElementById('ui');
  if (!ui) return;
  ui.innerHTML = `<div class="screen screen-centered"><div class="panel safety-panel" style="max-width:640px">
    <h1>The wall needs a moment</h1>
    <p class="lede">${message}</p>
    <button class="btn btn-primary" onclick="location.reload()">Try again</button>
  </div></div>`;
}

try {
  const app = new App();
  // A small public surface for QA and curious grown-ups. No data leaves the page.
  (window as unknown as { __wallplay: unknown }).__wallplay = {
    version: '1.0.0',
    state: () => app.debugState(),
    startDemo: (id: string) => app.debugStartDemo(id as never),
    startCameraGame: (id: string) => app.debugStartCameraGame(id as never),
    skipIntro: () => app.debugSkipIntro(),
    endGame: () => app.debugEndGame(),
    body: () => app.debugBody(),
    home: () => {
      const a = app as unknown as { goHome: () => void };
      a.goHome();
    },
    startCamera: () => {
      const a = app as unknown as { showSetup: (id: string) => void; startCamera: () => void };
      a.showSetup('lava');
      a.startCamera();
    },
    visionCheck: (dataUrl: string) => app.debugVisionCheck(dataUrl),
    setSetting: (key: string, value: string | number | boolean) => app.debugSetSetting(key as never, value),
    stopCamera: () => app.debugStopCamera(),
  };
} catch (err) {
  console.error(err);
  fatal('Something unexpected happened while starting the playground. Reloading usually fixes it. Your camera was not accessed.');
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Offline cache registration failed', err);
    });
  });
}
