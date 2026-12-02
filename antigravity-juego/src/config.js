/**
 * Configuración global y constantes del mundo lógico para Neon Breakout.
 */
(function (global) {
  'use strict';

  const NB = (global.NeonBreakout = global.NeonBreakout || {});

  NB.config = {
    LOGICAL_WIDTH: 480,
    LOGICAL_HEIGHT: 600,
    MAX_DELTA_SECONDS: 0.05,
    GAME_STATES: Object.freeze({
      IDLE: 'idle',
      PLAYING: 'playing',
      PAUSED: 'paused',
      GAME_OVER: 'game_over',
      VICTORY: 'victory'
    }),
    NEON_PALETTE: Object.freeze({
      background: '#070b1a',
      gridLine: 'rgba(0, 245, 255, 0.06)',
      paddle: '#00f5ff',
      paddleCore: '#d9fdff',
      paddleGlow: 'rgba(0, 245, 255, 0.9)',
      ballCore: '#ffffff',
      ballGlow: '#00f5ff',
      trail: '0, 245, 255'
    }),
    BRICK_ROWS: Object.freeze([
      { color: '#ff2a85', glow: 'rgba(255, 42, 133, 0.85)', points: 40 },
      { color: '#ffd300', glow: 'rgba(255, 211, 0, 0.85)', points: 30 },
      { color: '#39ff14', glow: 'rgba(57, 255, 20, 0.85)', points: 20 },
      { color: '#00f5ff', glow: 'rgba(0, 245, 255, 0.85)', points: 10 }
    ]),
    BRICK_LAYOUT: Object.freeze({
      cols: 9,
      paddingX: 18,
      gap: 6,
      height: 16,
      startY: 54,
      radius: 4
    }),
    PADDLE_CONFIG: Object.freeze({
      width: 96,
      height: 14,
      bottomOffset: 44,
      speed: 480
    }),
    BALL_CONFIG: Object.freeze({
      radius: 8,
      speed: 420,
      trailLength: 10
    }),
    POWERUP_CONFIG: Object.freeze({
      dropChance: 0.12,
      fallSpeed: 135,
      width: 60,
      height: 20,
      maxCapsules: 3,
      maxBalls: 9,
      maxLives: 6,
      explosiveDuration: 9,
      explosionRadius: 74,
      megaDuration: 9,
      megaRadiusScale: 1.65,
      turboDuration: 8,
      turboSpeedScale: 1.35,
      types: Object.freeze({
        MULTIBALL: {
          id: 'multiball',
          label: '3X',
          banner: '¡MULTIBOLA X3!',
          color: '#00f5ff',
          glow: 'rgba(0, 245, 255, 0.9)'
        },
        EXPLOSIVE: {
          id: 'explosive',
          label: 'BOOM',
          banner: '¡BOLA EXPLOSIVA!',
          color: '#ff2a85',
          glow: 'rgba(255, 42, 133, 0.9)'
        },
        MEGA: {
          id: 'mega',
          label: 'MEGA',
          banner: '¡MEGA BOLA!',
          color: '#ffd300',
          glow: 'rgba(255, 211, 0, 0.95)'
        },
        TURBO: {
          id: 'turbo',
          label: 'TURBO',
          banner: '¡VELOCIDAD TURBO!',
          color: '#39ff14',
          glow: 'rgba(57, 255, 20, 0.95)'
        },
        EXTRA_LIFE: {
          id: 'extra_life',
          label: '+1 VIDA',
          banner: '¡VIDA EXTRA!',
          color: '#c77dff',
          glow: 'rgba(199, 125, 255, 0.95)'
        }
      })
    })
  };
})(window);
