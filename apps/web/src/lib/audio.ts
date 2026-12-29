import { Howl, Howler } from 'howler';

type SoundEffect = 'dice' | 'hop' | 'capture' | 'card' | 'win' | 'lose' | 'click';

/**
 * Generates a small base64 WAV data URI from a simple synthesized waveform
 * so Howler.js works 100% offline with zero external asset failures.
 */
function createToneWav(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: 'sine' | 'triangle' | 'noise' = 'sine',
  volume = 0.35,
): string {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let phase = 0;
  for (let i = 0; i < numSamples; i++) {
    const t = i / numSamples;
    const freq = freqStart + (freqEnd - freqStart) * t;
    const env = Math.sin(Math.PI * t) * (1 - t * 0.3);
    phase += (2 * Math.PI * freq) / sampleRate;

    let sample = 0;
    if (type === 'sine') {
      sample = Math.sin(phase);
    } else if (type === 'triangle') {
      sample = 2 * Math.abs(2 * ((phase / (2 * Math.PI)) % 1) - 1) - 1;
    } else {
      sample = Math.random() * 2 - 1;
    }

    const int16 = Math.max(-1, Math.min(1, sample * env * volume)) * 32767;
    view.setInt16(44 + i * 2, int16, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

class SoundManager {
  private unlocked = false;
  private sfxMuted = false;
  private musicMuted = false;
  private sounds: Partial<Record<SoundEffect, Howl>> = {};
  private bgm: Howl | null = null;

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;

    this.sounds = {
      click: new Howl({ src: [createToneWav(520, 680, 0.06, 'sine', 0.25)] }),
      dice: new Howl({ src: [createToneWav(240, 420, 0.14, 'noise', 0.22)] }),
      hop: new Howl({ src: [createToneWav(440, 660, 0.09, 'triangle', 0.25)] }),
      capture: new Howl({ src: [createToneWav(620, 180, 0.28, 'triangle', 0.35)] }),
      card: new Howl({ src: [createToneWav(523, 880, 0.24, 'sine', 0.3)] }),
      win: new Howl({ src: [createToneWav(523, 1046, 0.45, 'triangle', 0.35)] }),
      lose: new Howl({ src: [createToneWav(360, 160, 0.4, 'sine', 0.3)] }),
    };

    // Gentle ambient background loop
    this.bgm = new Howl({
      src: [createToneWav(220, 220, 2.0, 'sine', 0.05)],
      loop: true,
      volume: 0.25,
    });

    if (!this.musicMuted) {
      this.bgm.play();
    }
  }

  play(effect: SoundEffect) {
    if (!this.unlocked) this.unlock();
    if (this.sfxMuted) return;
    this.sounds[effect]?.play();
  }

  setSfxMuted(muted: boolean) {
    this.sfxMuted = muted;
  }

  setMusicMuted(muted: boolean) {
    this.musicMuted = muted;
    if (!this.bgm) return;
    if (muted) {
      this.bgm.pause();
    } else if (this.unlocked) {
      this.bgm.play();
    }
  }

  muteAll(muted: boolean) {
    Howler.mute(muted);
  }
}

export const soundManager = new SoundManager();
