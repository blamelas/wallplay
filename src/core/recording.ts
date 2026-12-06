import type { AudioEngine } from '../audio/audio';

/**
 * Short, parent-initiated local recordings. Video is the already-composited
 * stage canvas; audio is the live WebAudio mix. Nothing is uploaded.
 */
export class Recorder {
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private stream: MediaStream | null = null;
  private startedAt = 0;
  active = false;
  mimeType = '';

  static supported(): boolean {
    return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
  }

  start(canvas: HTMLCanvasElement, audio: AudioEngine): boolean {
    if (!Recorder.supported() || this.active) return false;
    try {
      const video = canvas.captureStream(30);
      const audioStream = audio.getRecordingAudio();
      const tracks = [...video.getVideoTracks(), ...(audioStream?.getAudioTracks() ?? [])];
      this.stream = new MediaStream(tracks);
      const candidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mime = candidates.find((c) => MediaRecorder.isTypeSupported(c));
      this.recorder = new MediaRecorder(this.stream, mime ? { mimeType: mime, videoBitsPerSecond: 5_000_000 } : undefined);
      this.mimeType = this.recorder.mimeType || mime || 'video/webm';
      this.chunks = [];
      this.recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.chunks.push(e.data);
      };
      this.recorder.start(250);
      this.startedAt = performance.now();
      this.active = true;
      return true;
    } catch (err) {
      console.warn('Recording failed to start', err);
      this.cleanup();
      return false;
    }
  }

  get elapsed() {
    return this.active ? (performance.now() - this.startedAt) / 1000 : 0;
  }

  stop(): Promise<Blob | null> {
    return new Promise((resolve) => {
      const rec = this.recorder;
      if (!rec || !this.active) {
        this.cleanup();
        resolve(null);
        return;
      }
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: this.mimeType || 'video/webm' });
        this.chunks = [];
        this.active = false;
        this.cleanup();
        resolve(blob.size > 0 ? blob : null);
      };
      try {
        rec.stop();
      } catch {
        this.cleanup();
        resolve(null);
      }
    });
  }

  private cleanup() {
    this.active = false;
    this.stream?.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        /* ignore */
      }
    });
    this.stream = null;
    this.recorder = null;
  }
}
