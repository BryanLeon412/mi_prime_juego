/**
 * Renderizador neón 2D para Neon Breakout (durabilidad multi-golpe, poderes y ondas).
 */
(function (global) {
  'use strict';

  const NB = (global.NeonBreakout = global.NeonBreakout || {});
  const {
    LOGICAL_HEIGHT,
    LOGICAL_WIDTH,
    NEON_PALETTE,
    POWERUP_CONFIG
  } = NB.config;

  /**
   * Dibuja un rectángulo con esquinas redondeadas.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x
   * @param {number} y
   * @param {number} width
   * @param {number} height
   * @param {number} radius
   */
  function traceRoundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  /**
   * Dibuja el fondo oscuro y la cuadrícula neón sutil.
   *
   * @param {CanvasRenderingContext2D} ctx
   */
  function drawBackground(ctx) {
    ctx.fillStyle = NEON_PALETTE.background;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    ctx.save();
    ctx.strokeStyle = NEON_PALETTE.gridLine;
    ctx.lineWidth = 1;

    const step = 30;
    for (let x = step; x < LOGICAL_WIDTH; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_HEIGHT);
      ctx.stroke();
    }

    for (let y = step; y < LOGICAL_HEIGHT; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_WIDTH, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Dibuja los ladrillos activos con resplandor y puntos indicadores
   * cuando tienen 2, 3 o 4 golpes de durabilidad.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array<object>} bricks
   */
  function drawBricks(ctx, bricks) {
    for (const brick of bricks) {
      if (!brick.alive) {
        continue;
      }

      ctx.save();
      traceRoundedRect(ctx, brick.x, brick.y, brick.width, brick.height, 4);
      ctx.fillStyle = brick.color;
      ctx.shadowColor = brick.glow;
      ctx.shadowBlur = brick.hits > 1 ? 15 : 10;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(brick.x + 3, brick.y + 2, brick.width - 6, 2.5);

      if (brick.hits > 1) {
        const borderColors = {
          2: '#ffffff',
          3: '#ffd300',
          4: '#ff2a85'
        };
        const borderColor = borderColors[brick.hits] || '#ffffff';

        ctx.strokeStyle = borderColor;
        ctx.lineWidth = brick.hits >= 3 ? 2 : 1.5;
        traceRoundedRect(ctx, brick.x + 1, brick.y + 1, brick.width - 2, brick.height - 2, 3);
        ctx.stroke();

        // Puntos de resistencia restantes centrados en el ladrillo
        const pipCount = Math.min(4, brick.hits);
        const pipRadius = 1.8;
        const pipGap = 6.5;
        const totalWidth = (pipCount - 1) * pipGap;
        const startX = brick.x + brick.width / 2 - totalWidth / 2;
        const cy = brick.y + brick.height / 2 + 1;

        ctx.fillStyle = '#070b1a';
        for (let i = 0; i < pipCount; i += 1) {
          ctx.beginPath();
          ctx.arc(startX + i * pipGap, cy, pipRadius + 0.9, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < pipCount; i += 1) {
          ctx.beginPath();
          ctx.arc(startX + i * pipGap, cy, pipRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  /**
   * Dibuja cápsulas descendentes de poderes neón.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array<object>} powerUps
   */
  function drawPowerUps(ctx, powerUps) {
    if (!powerUps || powerUps.length === 0) {
      return;
    }

    for (const cap of powerUps) {
      const { type } = cap;
      ctx.save();
      traceRoundedRect(ctx, cap.x, cap.y, cap.width, cap.height, cap.height / 2);
      ctx.fillStyle = 'rgba(7, 11, 26, 0.92)';
      ctx.shadowColor = type.glow;
      ctx.shadowBlur = 12;
      ctx.fill();

      ctx.lineWidth = 1.8;
      ctx.strokeStyle = type.color;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = type.color;
      ctx.font = '800 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(type.label, cap.x + cap.width / 2, cap.y + cap.height / 2 + 0.5);
      ctx.restore();
    }
  }

  /**
   * Dibuja ondas de choque expansivas de la bola explosiva.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array<object>} shockwaves
   */
  function drawShockwaves(ctx, shockwaves) {
    if (!shockwaves || shockwaves.length === 0) {
      return;
    }

    for (const wave of shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, wave.alpha);
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
      ctx.strokeStyle = wave.color;
      ctx.shadowColor = wave.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Dibuja partículas neón emitidas al golpear o destruir ladrillos.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array<object>} particles
   */
  function drawParticles(ctx, particles) {
    if (!particles || particles.length === 0) {
      return;
    }

    for (const particle of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, particle.alpha);
      ctx.fillStyle = particle.color;
      ctx.shadowColor = particle.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
      ctx.restore();
    }
  }

  /**
   * Dibuja la pala con aura cian y núcleo brillante.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} paddle
   */
  function drawPaddle(ctx, paddle) {
    ctx.save();
    traceRoundedRect(ctx, paddle.x, paddle.y, paddle.width, paddle.height, 7);
    ctx.fillStyle = NEON_PALETTE.paddle;
    ctx.shadowColor = NEON_PALETTE.paddleGlow;
    ctx.shadowBlur = 16;
    ctx.fill();

    ctx.shadowBlur = 0;
    traceRoundedRect(ctx, paddle.x + 4, paddle.y + 3, paddle.width - 8, paddle.height - 6, 4);
    ctx.fillStyle = NEON_PALETTE.paddleCore;
    ctx.fill();
    ctx.restore();
  }

  /**
   * Dibuja todas las pelotas activas y sus estelas según los poderes activos.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} state
   */
  function drawBalls(ctx, state) {
    const isMega = state.effects.megaTimer > 0;
    const isExplosive = state.effects.explosiveTimer > 0;
    const isTurbo = state.effects.turboTimer > 0;

    let glowColor = NEON_PALETTE.ballGlow;
    let trailRgb = NEON_PALETTE.trail;
    let coreColor = NEON_PALETTE.ballCore;

    if (isExplosive && isMega) {
      glowColor = '#ff6b00';
      trailRgb = '255, 107, 0';
      coreColor = '#fff3d1';
    } else if (isExplosive) {
      glowColor = '#ff2a85';
      trailRgb = '255, 42, 133';
      coreColor = '#ffe4f0';
    } else if (isMega) {
      glowColor = '#ffd300';
      trailRgb = '255, 211, 0';
      coreColor = '#fff9d6';
    } else if (isTurbo) {
      glowColor = '#39ff14';
      trailRgb = '57, 255, 20';
      coreColor = '#e6ffe0';
    }

    for (const ball of state.balls) {
      const effectiveRadius = isMega
        ? ball.radius * POWERUP_CONFIG.megaRadiusScale
        : ball.radius;
      const { trail } = ball;

      for (let i = 0; i < trail.length; i += 1) {
        const point = trail[i];
        const progress = (i + 1) / (trail.length + 1);
        const radius = effectiveRadius * (0.35 + progress * 0.55);

        ctx.save();
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${trailRgb}, ${(progress * 0.4).toFixed(3)})`;
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, effectiveRadius, 0, Math.PI * 2);
      ctx.fillStyle = coreColor;
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = isMega || isExplosive || isTurbo ? 22 : 18;
      ctx.fill();

      if (isTurbo) {
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#39ff14';
        ctx.strokeStyle = '#39ff14';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, effectiveRadius + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /**
   * Dibuja indicadores discretos de poderes activos en la parte superior del tablero.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} state
   */
  function drawActiveEffectsHud(ctx, state) {
    const badges = [];

    if (state.balls.length > 1) {
      badges.push({
        text: `BOLAS x${state.balls.length}`,
        color: POWERUP_CONFIG.types.MULTIBALL.color
      });
    }
    if (state.effects.explosiveTimer > 0) {
      badges.push({
        text: `BOOM ${Math.ceil(state.effects.explosiveTimer)}s`,
        color: POWERUP_CONFIG.types.EXPLOSIVE.color
      });
    }
    if (state.effects.megaTimer > 0) {
      badges.push({
        text: `MEGA ${Math.ceil(state.effects.megaTimer)}s`,
        color: POWERUP_CONFIG.types.MEGA.color
      });
    }
    if (state.effects.turboTimer > 0) {
      badges.push({
        text: `TURBO ${Math.ceil(state.effects.turboTimer)}s`,
        color: POWERUP_CONFIG.types.TURBO.color
      });
    }

    if (badges.length === 0) {
      return;
    }

    let cursorX = 16;
    let y = 14;

    ctx.save();
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    for (const badge of badges) {
      const textWidth = ctx.measureText(badge.text).width;
      const boxWidth = textWidth + 14;

      if (cursorX + boxWidth > LOGICAL_WIDTH - 16) {
        cursorX = 16;
        y += 23;
      }

      traceRoundedRect(ctx, cursorX, y, boxWidth, 19, 6);
      ctx.fillStyle = 'rgba(7, 11, 26, 0.88)';
      ctx.fill();
      ctx.strokeStyle = badge.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = badge.color;
      ctx.fillText(badge.text, cursorX + 7, y + 9.5);
      cursorX += boxWidth + 7;
    }

    ctx.restore();
  }

  /**
   * Muestra un aviso breve en pantalla durante cambios de nivel o poderes.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} state
   */
  function drawBanner(ctx, state) {
    if (!state.bannerText || state.bannerTimer <= 0) {
      return;
    }

    const alpha = Math.min(1, state.bannerTimer * 1.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00f5ff';
    ctx.shadowColor = 'rgba(0, 245, 255, 0.9)';
    ctx.shadowBlur = 14;
    ctx.fillText(state.bannerText, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.58);
    ctx.restore();
  }

  /**
   * Renderiza un cuadro completo del estado del juego.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} state
   */
  function renderGame(ctx, state) {
    drawBackground(ctx);
    drawBricks(ctx, state.bricks);
    drawShockwaves(ctx, state.shockwaves);
    drawPowerUps(ctx, state.powerUps);
    drawParticles(ctx, state.particles);
    drawPaddle(ctx, state.paddle);
    drawBalls(ctx, state);
    drawActiveEffectsHud(ctx, state);
    drawBanner(ctx, state);
  }

  NB.renderer = { renderGame };
})(window);
