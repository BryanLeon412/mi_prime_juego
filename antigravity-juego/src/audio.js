/**
 * Sintetizador retro con Web Audio API para efectos de sonido neón arcade.
 */
(function (global) {
  'use strict';

  const NB = (global.NeonBreakout = global.NeonBreakout || {});

  /**
   * Crea un controlador de audio procedural sin archivos externos.
   *
   * @returns {object}
   */
  function createAudioController() {
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    let ctx = null;
    let muted = false;

    function ensureContext() {
      if (muted || !AudioCtx) {
        return null;
      }
      if (!ctx) {
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function playTone({
      type = 'square',
      startFreq = 440,
      endFreq = 220,
      duration = 0.08,
      gain = 0.14,
      delay = 0
    }) {
      const audioCtx = ensureContext();
      if (!audioCtx) {
        return;
      }

      const now = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const amp = audioCtx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(amp);
      amp.connect(audioCtx.destination);

      osc.start(now);
      osc.stop(now + duration);
    }

    function playEvent(eventName) {
      if (muted) {
        return;
      }

      switch (eventName) {
        case 'wall':
          playTone({ type: 'triangle', startFreq: 260, endFreq: 190, duration: 0.05, gain: 0.09 });
          break;
        case 'paddle':
          playTone({ type: 'square', startFreq: 360, endFreq: 540, duration: 0.07, gain: 0.12 });
          break;
        case 'brickHit':
          playTone({ type: 'sawtooth', startFreq: 520, endFreq: 320, duration: 0.06, gain: 0.11 });
          break;
        case 'brickBreak':
          playTone({ type: 'square', startFreq: 680, endFreq: 240, duration: 0.09, gain: 0.13 });
          break;
        case 'powerup':
          playTone({ type: 'triangle', startFreq: 520, endFreq: 780, duration: 0.08, gain: 0.14, delay: 0 });
          playTone({ type: 'triangle', startFreq: 780, endFreq: 1040, duration: 0.11, gain: 0.15, delay: 0.06 });
          break;
        case 'turbo':
          playTone({ type: 'sawtooth', startFreq: 360, endFreq: 1120, duration: 0.14, gain: 0.13 });
          break;
        case 'extraLife':
          playTone({ type: 'triangle', startFreq: 523, endFreq: 659, duration: 0.08, gain: 0.14, delay: 0 });
          playTone({ type: 'triangle', startFreq: 659, endFreq: 784, duration: 0.08, gain: 0.14, delay: 0.07 });
          playTone({ type: 'triangle', startFreq: 784, endFreq: 1046, duration: 0.14, gain: 0.16, delay: 0.14 });
          break;
        case 'explosion':
          playTone({ type: 'sawtooth', startFreq: 190, endFreq: 48, duration: 0.22, gain: 0.18, delay: 0 });
          playTone({ type: 'square', startFreq: 310, endFreq: 70, duration: 0.14, gain: 0.11, delay: 0.02 });
          break;
        case 'loseLife':
          playTone({ type: 'sawtooth', startFreq: 280, endFreq: 95, duration: 0.24, gain: 0.16 });
          break;
        case 'levelClear':
          playTone({ type: 'triangle', startFreq: 440, endFreq: 554, duration: 0.1, gain: 0.14, delay: 0 });
          playTone({ type: 'triangle', startFreq: 554, endFreq: 659, duration: 0.1, gain: 0.14, delay: 0.09 });
          playTone({ type: 'triangle', startFreq: 659, endFreq: 880, duration: 0.16, gain: 0.16, delay: 0.18 });
          break;
        case 'victory':
          playTone({ type: 'square', startFreq: 523, endFreq: 659, duration: 0.11, gain: 0.13, delay: 0 });
          playTone({ type: 'square', startFreq: 659, endFreq: 784, duration: 0.11, gain: 0.13, delay: 0.1 });
          playTone({ type: 'square', startFreq: 784, endFreq: 1046, duration: 0.22, gain: 0.15, delay: 0.2 });
          break;
        case 'gameOver':
          playTone({ type: 'sawtooth', startFreq: 240, endFreq: 140, duration: 0.15, gain: 0.15, delay: 0 });
          playTone({ type: 'sawtooth', startFreq: 140, endFreq: 75, duration: 0.28, gain: 0.15, delay: 0.14 });
          break;
        default:
          break;
      }
    }

    function toggleMute() {
      muted = !muted;
      return muted;
    }

    function isMuted() {
      return muted;
    }

    function unlock() {
      ensureContext();
    }

    return {
      playEvent,
      toggleMute,
      isMuted,
      unlock
    };
  }

  NB.audio = { createAudioController };
})(window);
