import type { AudioHooks, Platform } from './Platform';

/**
 * Isolates all Poki SDK calls (https://developers.poki.com/guide/sdk-html5).
 *
 * Only documented SDK v2 functions are used:
 *   init, gameLoadingFinished, gameplayStart, gameplayStop,
 *   commercialBreak(beforeAdCallback), rewardedBreak(beforeAdCallback),
 *   measure(category, what, action) for Game Events (developers.poki.com/guide/game-events).
 *
 * When the SDK script is unavailable (local dev, offline, ad blockers) every
 * call becomes a safe no-op and breaks resolve immediately.
 */

interface PokiSDKApi {
  init(): Promise<void>;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  commercialBreak(beforeAd?: () => void): Promise<void>;
  rewardedBreak(beforeAd?: () => void): Promise<boolean>;
  measure?(category: string, what: string, action: string): void;
}

declare global {
  interface Window {
    PokiSDK?: PokiSDKApi;
  }
}

export class PokiAdapter implements Platform {
  private sdk: PokiSDKApi | null = null;
  /** True once init() resolved; ads are only requested from a ready SDK. */
  private ready = false;
  private gameplayActive = false;
  private adPlaying = false;
  private audio: AudioHooks = { pause: () => {}, resume: () => {}, mute: () => {} };

  /** Saves stay in localStorage on Poki. */
  readonly saveStore = null;

  /** Poki's page provides fullscreen; standalone hosting (e.g. GitHub Pages) does not. */
  get hostFullscreen(): boolean {
    return this.ready;
  }

  /**
   * Rewarded ads only exist with a working SDK. Without it (ad blocker,
   * standalone hosting) no reward may be offered, per Poki's rules. Dev builds
   * simulate it so the revive flow can be tested locally.
   */
  get rewardedAvailable(): boolean {
    return this.ready || import.meta.env.DEV;
  }

  get isAdPlaying(): boolean {
    return this.adPlaying;
  }

  /** Poki allows a commercial break on Retry beside the rewarded Revive. */
  rewardedOffered(): void {}

  /** Register how to mute/unmute game audio around ads (Poki has no mute setting of its own). */
  setAudioHooks(hooks: AudioHooks): void {
    this.audio = hooks;
  }

  async init(): Promise<void> {
    const sdk = window.PokiSDK;
    // In local development the SDK is skipped unless explicitly requested with ?poki
    const wanted = !import.meta.env.DEV || new URLSearchParams(location.search).has('poki');
    if (!sdk || !wanted) {
      console.info('[Poki] SDK not active, running standalone.');
      return;
    }
    try {
      // Never let a slow or blocked SDK keep the game from booting, but if init
      // finishes later (slow connection) still enable ads from then on.
      this.sdk = sdk;
      const initDone = sdk.init().then(() => {
        this.ready = true;
      });
      initDone.catch(() => console.info('[Poki] SDK init failed, continuing without ads.'));
      const timeout = new Promise<'timeout'>((resolve) => window.setTimeout(() => resolve('timeout'), 3000));
      const result = await Promise.race([initDone.then(() => 'ok' as const), timeout]);
      if (result === 'timeout') console.info('[Poki] SDK still initialising, starting the game anyway.');
    } catch {
      // The docs say to load the game anyway (e.g. ad blocker); keep using the SDK object.
      console.info('[Poki] SDK init failed, continuing without ads.');
      this.sdk = sdk;
    }
  }

  gameLoadingFinished(): void {
    this.safe(() => this.sdk?.gameLoadingFinished());
  }

  gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    this.safe(() => this.sdk?.gameplayStart());
  }

  gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    this.safe(() => this.sdk?.gameplayStop());
  }

  /**
   * Game Events for the Poki dashboard. Progress uses the actions 'start',
   * 'complete' and 'fail' (send complete OR fail per attempt, never both).
   * Values must not contain '/' or '^'. Ads are measured by Poki automatically.
   */
  measure(category: string, what: string, action: string): void {
    if (import.meta.env.DEV) console.debug('[Poki] measure', category, what, action);
    this.safe(() => this.sdk?.measure?.(category, what, action));
  }

  /** Natural break (before restarting / starting a new run). Never during combat. */
  async commercialBreak(): Promise<void> {
    if (!this.sdk || !this.ready || this.adPlaying) return;
    this.gameplayStop();
    this.adPlaying = true;
    try {
      await this.sdk.commercialBreak(() => this.audio.pause());
    } catch {
      // ignore
    } finally {
      this.adPlaying = false;
      this.audio.resume();
    }
  }

  /**
   * Rewarded break. Resolves true only if the video was watched. Without a
   * ready SDK no reward is granted (dev builds simulate a successful ad).
   */
  async rewardedBreak(): Promise<boolean> {
    if (!this.sdk || !this.ready) return import.meta.env.DEV;
    if (this.adPlaying) return false;
    this.gameplayStop();
    this.adPlaying = true;
    try {
      return await this.sdk.rewardedBreak(() => this.audio.pause());
    } catch {
      return false;
    } finally {
      this.adPlaying = false;
      this.audio.resume();
    }
  }

  private safe(fn: () => void): void {
    try {
      fn();
    } catch (err) {
      console.warn('[Poki] call failed', err);
    }
  }
}
