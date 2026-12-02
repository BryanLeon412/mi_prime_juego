/**
 * Motor de físicas, partículas, cápsulas de poder y colisiones para Neon Breakout.
 */
(function (global) {
  'use strict';

  const NB = (global.NeonBreakout = global.NeonBreakout || {});
  const {
    BALL_CONFIG,
    GAME_STATES,
    LOGICAL_HEIGHT,
    LOGICAL_WIDTH,
    POWERUP_CONFIG
  } = NB.config;

  const POWERUP_LIST = Object.values(POWERUP_CONFIG.types);

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /**
   * Crea una nueva instancia de pelota con ángulo inicial dado.
   *
   * @param {number} x
   * @param {number} y
   * @param {number} speed
   * @param {number} angle
   * @returns {object}
   */
  function createBall(x, y, speed, angle = -Math.PI / 3) {
    return {
      x,
      y,
      radius: BALL_CONFIG.radius,
      speed,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      trail: []
    };
  }

  /**
   * Devuelve el radio efectivo de la pelota considerando Mega Bola.
   *
   * @param {object} state
   * @param {object} ball
   * @returns {number}
   */
  function getEffectiveBallRadius(state, ball) {
    return state.effects.megaTimer > 0
      ? ball.radius * POWERUP_CONFIG.megaRadiusScale
      : ball.radius;
  }

  /**
   * Genera partículas neón en el punto indicado.
   *
   * @param {object} state
   * @param {number} x
   * @param {number} y
   * @param {string} color
   * @param {number} count
   */
  function spawnParticles(state, x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 195;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 2.5,
        color,
        alpha: 1,
        decay: 1.4 + Math.random() * 1.1
      });
    }
  }

  /**
   * Actualiza partículas y ondas expansivas activas.
   *
   * @param {object} state
   * @param {number} dt
   */
  function updateVisualEffects(state, dt) {
    const { particles, shockwaves } = state;

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= p.decay * dt;
      if (p.alpha <= 0) {
        particles.splice(i, 1);
      }
    }

    for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
      const wave = shockwaves[i];
      wave.radius += 260 * dt;
      wave.alpha -= 2.4 * dt;
      if (wave.alpha <= 0 || wave.radius >= wave.maxRadius) {
        shockwaves.splice(i, 1);
      }
    }
  }

  /**
   * Intenta generar una cápsula de poder al destruir un ladrillo.
   *
   * @param {object} state
   * @param {number} cx
   * @param {number} cy
   */
  function maybeSpawnPowerUp(state, cx, cy) {
    if (state.powerUps.length >= POWERUP_CONFIG.maxCapsules) {
      return;
    }
    if (Math.random() > POWERUP_CONFIG.dropChance) {
      return;
    }

    const type = POWERUP_LIST[Math.floor(Math.random() * POWERUP_LIST.length)];
    state.powerUps.push({
      x: clamp(cx - POWERUP_CONFIG.width / 2, 8, LOGICAL_WIDTH - POWERUP_CONFIG.width - 8),
      y: cy - POWERUP_CONFIG.height / 2,
      width: POWERUP_CONFIG.width,
      height: POWERUP_CONFIG.height,
      type
    });
  }

  /**
   * Activa el poder recogido por la pala y devuelve el evento de audio correspondiente.
   *
   * @param {object} state
   * @param {object} type
   * @returns {string}
   */
  function applyPowerUp(state, type) {
    const { MULTIBALL, EXPLOSIVE, MEGA, TURBO, EXTRA_LIFE } = POWERUP_CONFIG.types;

    state.bannerText = type.banner;
    state.bannerTimer = 1.05;

    if (type.id === MULTIBALL.id) {
      state.serveTimer = 0;
      const source = state.balls[0];
      if (!source) {
        return 'powerup';
      }

      if (state.balls.length >= POWERUP_CONFIG.maxBalls) {
        state.score += 50;
        return 'powerup';
      }

      const baseAngle = Math.atan2(source.vy, source.vx);
      const offsets = [-0.45, 0.45];

      for (const deltaAngle of offsets) {
        if (state.balls.length >= POWERUP_CONFIG.maxBalls) {
          break;
        }
        let angle = baseAngle + deltaAngle;
        if (Math.abs(Math.sin(angle)) < 0.25) {
          angle = angle < 0 ? -Math.PI / 3 : Math.PI / 3;
        }
        state.balls.push(createBall(source.x, source.y, source.speed, angle));
      }
      return 'powerup';
    }

    if (type.id === EXPLOSIVE.id) {
      state.effects.explosiveTimer = POWERUP_CONFIG.explosiveDuration;
      return 'powerup';
    }

    if (type.id === MEGA.id) {
      state.effects.megaTimer = POWERUP_CONFIG.megaDuration;
      return 'powerup';
    }

    if (type.id === TURBO.id) {
      state.effects.turboTimer = POWERUP_CONFIG.turboDuration;
      return 'turbo';
    }

    if (type.id === EXTRA_LIFE.id) {
      if (state.lives < POWERUP_CONFIG.maxLives) {
        state.lives += 1;
      } else {
        state.score += 100;
        state.bannerText = '¡BONUS +100!';
      }
      return 'extraLife';
    }

    return 'powerup';
  }

  /**
   * Actualiza la caída de cápsulas y detecta su recogida con la pala.
   *
   * @param {object} state
   * @param {number} dt
   * @param {Function} onEvent
   * @returns {boolean} True si cambió el HUD.
   */
  function updatePowerUps(state, dt, onEvent) {
    let hudDirty = false;
    const { paddle, powerUps } = state;

    for (let i = powerUps.length - 1; i >= 0; i -= 1) {
      const cap = powerUps[i];
      cap.y += POWERUP_CONFIG.fallSpeed * dt;

      const overlapsPaddle =
        cap.x < paddle.x + paddle.width &&
        cap.x + cap.width > paddle.x &&
        cap.y < paddle.y + paddle.height &&
        cap.y + cap.height > paddle.y;

      if (overlapsPaddle) {
        const audioEvent = applyPowerUp(state, cap.type);
        spawnParticles(state, cap.x + cap.width / 2, cap.y + cap.height / 2, cap.type.color, 12);
        if (onEvent) {
          onEvent(audioEvent);
        }
        powerUps.splice(i, 1);
        hudDirty = true;
        continue;
      }

      if (cap.y > LOGICAL_HEIGHT) {
        powerUps.splice(i, 1);
      }
    }

    return hudDirty;
  }

  /**
   * Aplica una onda expansiva radial destruyendo bloques cercanos.
   *
   * @param {object} state
   * @param {number} originX
   * @param {number} originY
   * @param {Function} onEvent
   * @returns {boolean}
   */
  function triggerExplosion(state, originX, originY, onEvent) {
    const radius = POWERUP_CONFIG.explosionRadius;
    let damaged = false;

    state.shockwaves.push({
      x: originX,
      y: originY,
      radius: 10,
      maxRadius: radius,
      alpha: 0.95,
      color: POWERUP_CONFIG.types.EXPLOSIVE.color
    });
    spawnParticles(state, originX, originY, POWERUP_CONFIG.types.EXPLOSIVE.color, 16);

    for (const brick of state.bricks) {
      if (!brick.alive) {
        continue;
      }

      const bx = brick.x + brick.width / 2;
      const by = brick.y + brick.height / 2;
      if (Math.hypot(bx - originX, by - originY) <= radius) {
        brick.hits = 0;
        brick.alive = false;
        state.score += brick.points;
        spawnParticles(state, bx, by, brick.color, 10);
        maybeSpawnPowerUp(state, bx, by);
        damaged = true;
      }
    }

    if (onEvent) {
      onEvent('explosion');
    }

    return damaged;
  }

  /**
   * Actualiza la posición de la pala según entrada direccional o puntero.
   *
   * @param {object} paddle
   * @param {object} input
   * @param {number} dt
   */
  function updatePaddle(paddle, input, dt) {
    if (input.pointerX !== null) {
      paddle.x = clamp(input.pointerX - paddle.width / 2, 0, LOGICAL_WIDTH - paddle.width);
      return;
    }

    let direction = 0;
    if (input.left) {
      direction -= 1;
    }
    if (input.right) {
      direction += 1;
    }

    if (direction !== 0) {
      paddle.x = clamp(
        paddle.x + direction * paddle.speed * dt,
        0,
        LOGICAL_WIDTH - paddle.width
      );
    }
  }

  function detectCircleRectHit(ball, radius, rect) {
    const closestX = clamp(ball.x, rect.x, rect.x + rect.width);
    const closestY = clamp(ball.y, rect.y, rect.y + rect.height);
    const distX = ball.x - closestX;
    const distY = ball.y - closestY;
    const distSq = distX * distX + distY * distY;

    if (distSq >= radius * radius) {
      return null;
    }

    return {
      distX,
      distY,
      distance: Math.sqrt(distSq)
    };
  }

  function reflectBallFromHit(ball, radius, hit) {
    if (hit.distance === 0) {
      ball.vy = -ball.vy;
      return;
    }

    const nx = hit.distX / hit.distance;
    const ny = hit.distY / hit.distance;
    const overlap = radius - hit.distance;

    ball.x += nx * overlap;
    ball.y += ny * overlap;

    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx -= 2 * dot * nx;
      ball.vy -= 2 * dot * ny;
    }

    const minVerticalSpeed = ball.speed * 0.22;
    if (Math.abs(ball.vy) < minVerticalSpeed) {
      const signY = ball.vy >= 0 ? 1 : -1;
      const signX = ball.vx >= 0 ? 1 : -1;
      ball.vy = signY * minVerticalSpeed;
      ball.vx = signX * Math.sqrt(Math.max(0, ball.speed * ball.speed - ball.vy * ball.vy));
    }
  }

  /**
   * Resuelve el rebote angular de la pelota sobre la pala.
   *
   * @param {object} ball
   * @param {number} radius
   * @param {object} paddle
   * @returns {boolean}
   */
  function resolvePaddleCollision(ball, radius, paddle) {
    if (ball.vy <= 0) {
      return false;
    }

    const closestX = clamp(ball.x, paddle.x, paddle.x + paddle.width);
    const closestY = clamp(ball.y, paddle.y, paddle.y + paddle.height);
    const distX = ball.x - closestX;
    const distY = ball.y - closestY;

    if (distX * distX + distY * distY > radius * radius) {
      return false;
    }

    const hitOffset = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
    const clampedOffset = clamp(hitOffset, -1, 1);
    const maxBounceAngle = Math.PI / 3;
    const bounceAngle = clampedOffset * maxBounceAngle;

    ball.vx = ball.speed * Math.sin(bounceAngle);
    ball.vy = -ball.speed * Math.cos(bounceAngle);
    ball.y = paddle.y - radius - 0.5;

    return true;
  }

  /**
   * Reinicia una única pelota sobre la pala tras perder una vida o cambiar de nivel.
   *
   * @param {object} state
   * @param {number} delaySeconds
   * @param {number} speedOverride
   */
  function resetBallOnPaddle(state, delaySeconds = 0.75, speedOverride = null) {
    const { paddle } = state;
    const currentSpeed =
      speedOverride ||
      (state.balls[0] ? state.balls[0].speed : BALL_CONFIG.speed);

    paddle.x = (LOGICAL_WIDTH - paddle.width) / 2;
    const ball = createBall(
      paddle.x + paddle.width / 2,
      paddle.y - BALL_CONFIG.radius - 4,
      currentSpeed,
      -Math.PI / 3
    );

    state.balls = [ball];
    state.serveTimer = delaySeconds;
  }

  /**
   * Ejecuta un paso de simulación física para todas las pelotas y poderes activos.
   *
   * @param {object} state
   * @param {object} input
   * @param {number} dt
   * @param {object} callbacks
   * @returns {boolean} True si cambió algún valor del HUD o estado de partida.
   */
  function stepPhysics(state, input, dt, callbacks = {}) {
    const { onEvent, onLevelCleared } = callbacks;
    let hudDirty = false;
    const { paddle, bricks, effects } = state;

    if (state.bannerTimer > 0) {
      state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    }

    if (effects.explosiveTimer > 0) {
      effects.explosiveTimer = Math.max(0, effects.explosiveTimer - dt);
    }
    if (effects.megaTimer > 0) {
      effects.megaTimer = Math.max(0, effects.megaTimer - dt);
    }
    if (effects.turboTimer > 0) {
      effects.turboTimer = Math.max(0, effects.turboTimer - dt);
    }

    updateVisualEffects(state, dt);
    updatePaddle(paddle, input, dt);

    if (updatePowerUps(state, dt, onEvent)) {
      hudDirty = true;
    }

    if (state.serveTimer > 0) {
      state.serveTimer = Math.max(0, state.serveTimer - dt);
      const primaryBall = state.balls[0];
      if (primaryBall) {
        primaryBall.x = paddle.x + paddle.width / 2;
        primaryBall.y = paddle.y - primaryBall.radius - 4;
      }
      return hudDirty;
    }

    const isMega = effects.megaTimer > 0;
    const isExplosive = effects.explosiveTimer > 0;
    const speedMultiplier = effects.turboTimer > 0 ? POWERUP_CONFIG.turboSpeedScale : 1;
    const ballStepDt = dt * speedMultiplier;

    for (let bIndex = state.balls.length - 1; bIndex >= 0; bIndex -= 1) {
      const ball = state.balls[bIndex];
      const radius = getEffectiveBallRadius(state, ball);

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > BALL_CONFIG.trailLength) {
        ball.trail.shift();
      }

      const travel = Math.hypot(ball.vx * ballStepDt, ball.vy * ballStepDt);
      const subSteps = Math.max(1, Math.ceil(travel / (radius * 0.75)));
      const subDt = ballStepDt / subSteps;

      let ballLost = false;

      for (let step = 0; step < subSteps; step += 1) {
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;

        if (ball.x - radius <= 0) {
          ball.x = radius;
          ball.vx = Math.abs(ball.vx);
          if (onEvent) onEvent('wall');
        } else if (ball.x + radius >= LOGICAL_WIDTH) {
          ball.x = LOGICAL_WIDTH - radius;
          ball.vx = -Math.abs(ball.vx);
          if (onEvent) onEvent('wall');
        }

        if (ball.y - radius <= 0) {
          ball.y = radius;
          ball.vy = Math.abs(ball.vy);
          if (onEvent) onEvent('wall');
        }

        if (resolvePaddleCollision(ball, radius, paddle) && onEvent) {
          onEvent('paddle');
        }

        for (const brick of bricks) {
          if (!brick.alive) {
            continue;
          }

          const hit = detectCircleRectHit(ball, radius, brick);
          if (!hit) {
            continue;
          }

          const damage = isMega ? 2 : 1;
          brick.hits -= damage;
          const cx = brick.x + brick.width / 2;
          const cy = brick.y + brick.height / 2;

          if (brick.hits <= 0) {
            brick.hits = 0;
            brick.alive = false;
            state.score += brick.points;
            spawnParticles(state, cx, cy, brick.color, 14);
            maybeSpawnPowerUp(state, cx, cy);
            hudDirty = true;

            if (isExplosive) {
              triggerExplosion(state, cx, cy, onEvent);
            } else if (onEvent) {
              onEvent('brickBreak');
            }

            if (!isMega) {
              reflectBallFromHit(ball, radius, hit);
            }
          } else {
            spawnParticles(state, cx, cy, '#ffffff', 6);
            if (isExplosive) {
              triggerExplosion(state, cx, cy, onEvent);
              hudDirty = true;
            } else if (onEvent) {
              onEvent('brickHit');
            }
            reflectBallFromHit(ball, radius, hit);
          }

          break;
        }

        if (bricks.every((brick) => !brick.alive)) {
          if (typeof onLevelCleared === 'function' && onLevelCleared(state)) {
            if (onEvent) onEvent('levelClear');
            return true;
          }
          state.status = GAME_STATES.VICTORY;
          if (onEvent) onEvent('victory');
          return true;
        }

        if (ball.y - radius > LOGICAL_HEIGHT) {
          ballLost = true;
          break;
        }
      }

      if (ballLost) {
        state.balls.splice(bIndex, 1);
      }
    }

    if (state.balls.length === 0) {
      state.lives -= 1;
      hudDirty = true;
      effects.explosiveTimer = 0;
      effects.megaTimer = 0;
      effects.turboTimer = 0;
      state.powerUps = [];

      if (state.lives <= 0) {
        state.lives = 0;
        state.status = GAME_STATES.GAME_OVER;
        if (onEvent) onEvent('gameOver');
        return true;
      }

      if (onEvent) onEvent('loseLife');
      resetBallOnPaddle(state, 0.75);
    }

    return hudDirty;
  }

  NB.physics = {
    createBall,
    stepPhysics,
    resetBallOnPaddle
  };
})(window);
