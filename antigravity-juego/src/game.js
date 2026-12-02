/**
 * Estado del juego, niveles infinitos densos con multi-durabilidad y bucle principal.
 */
(function (global) {
  'use strict';

  const NB = (global.NeonBreakout = global.NeonBreakout || {});
  const {
    BALL_CONFIG,
    BRICK_LAYOUT,
    BRICK_ROWS,
    GAME_STATES,
    LOGICAL_HEIGHT,
    LOGICAL_WIDTH,
    MAX_DELTA_SECONDS,
    PADDLE_CONFIG
  } = NB.config;
  const { renderGame } = NB.renderer;
  const { createBall, resetBallOnPaddle, stepPhysics } = NB.physics;

  const CURATED_LEVELS = [
    { rows: 6, pattern: 'solid' },
    { rows: 7, pattern: 'checker' },
    { rows: 7, pattern: 'fortress' }
  ];

  const PROCEDURAL_PATTERNS = ['diamond', 'columns', 'tunnel', 'waves'];

  const EXTRA_ROW_STYLE = {
    color: '#9d4edd',
    glow: 'rgba(157, 78, 221, 0.85)',
    points: 50
  };

  /**
   * Calcula la velocidad de la pelota para el nivel actual con tope jugable.
   *
   * @param {number} levelNumber
   * @returns {number}
   */
  function getBallSpeedForLevel(levelNumber) {
    return Math.min(BALL_CONFIG.speed + (levelNumber - 1) * 24, 650);
  }

  /**
   * Evalúa si una celda (row, col) contiene ladrillo según el patrón simétrico.
   *
   * @param {string} pattern
   * @param {number} row
   * @param {number} col
   * @param {number} rows
   * @param {number} cols
   * @param {number} levelNumber
   * @returns {boolean}
   */
  function shouldPlaceBrick(pattern, row, col, rows, cols, levelNumber) {
    const midCol = Math.floor(cols / 2);
    const mirrorCol = Math.min(col, cols - 1 - col);

    switch (pattern) {
      case 'solid':
        return true;
      case 'checker':
        return row < 3 || (row + col) % 2 === 0;
      case 'fortress':
        return !(row >= 3 && row <= 4 && (mirrorCol === 1 || mirrorCol === 3));
      case 'diamond': {
        const dist = Math.abs(col - midCol) + Math.abs(row - Math.floor(rows / 2));
        return dist <= 5 || row === 0 || row === rows - 1;
      }
      case 'columns':
        return col % 2 === 0 || row <= 1 || row === rows - 1;
      case 'tunnel':
        return !(row >= 3 && mirrorCol === 2);
      case 'waves':
        return (row + mirrorCol + levelNumber) % 4 !== 0 || row <= 1;
      default:
        return true;
    }
  }

  /**
   * Determina la durabilidad (1 a 4 golpes) de un ladrillo según su fila y nivel.
   *
   * @param {number} levelNumber
   * @param {number} rowIndex
   * @param {number} col
   * @param {number} cols
   * @returns {number}
   */
  function getBrickHits(levelNumber, rowIndex, col, cols) {
    const mirrorCol = Math.min(col, cols - 1 - col);
    const hash = ((levelNumber * 17 + rowIndex * 11 + mirrorCol * 7) % 100) / 100;

    if (levelNumber === 1) {
      return rowIndex === 0 && col % 2 === 0 ? 2 : 1;
    }

    if (levelNumber === 2) {
      if (rowIndex === 0) {
        return mirrorCol === 4 ? 3 : 2;
      }
      return rowIndex === 1 && col % 2 === 0 ? 2 : 1;
    }

    if (levelNumber === 3) {
      if (rowIndex === 0) {
        return 3;
      }
      if (rowIndex === 1 || (rowIndex === 2 && col % 2 === 0)) {
        return 2;
      }
      return 1;
    }

    // Niveles infinitos 4+: introducción gradual de bloques de 3 y 4 golpes
    if (levelNumber >= 5 && rowIndex === 0 && (mirrorCol % 2 === 0 || levelNumber >= 8)) {
      return 4;
    }
    if (rowIndex === 0 || (levelNumber >= 4 && rowIndex === 1 && hash < 0.45)) {
      return 3;
    }
    if (rowIndex <= 2 || hash < Math.min(0.45, 0.15 + (levelNumber - 3) * 0.05)) {
      return 2;
    }
    return 1;
  }

  /**
   * Genera la cuadrícula densa de ladrillos para cualquier nivel (1..infinito).
   *
   * @param {number} levelNumber
   * @returns {Array<object>}
   */
  function createBricks(levelNumber = 1) {
    const { cols, paddingX, gap, height, startY } = BRICK_LAYOUT;
    const width = (LOGICAL_WIDTH - paddingX * 2 - gap * (cols - 1)) / cols;
    const palette = [EXTRA_ROW_STYLE, ...BRICK_ROWS];

    let rows;
    let pattern;

    if (levelNumber <= CURATED_LEVELS.length) {
      rows = CURATED_LEVELS[levelNumber - 1].rows;
      pattern = CURATED_LEVELS[levelNumber - 1].pattern;
    } else {
      rows = levelNumber >= 6 ? 8 : 7;
      pattern = PROCEDURAL_PATTERNS[(levelNumber - 4) % PROCEDURAL_PATTERNS.length];
    }

    const bricks = [];

    for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
      const styleOffset = rows <= 6 ? rowIndex + 1 : rowIndex;
      const rowStyle = palette[(styleOffset + Math.floor((levelNumber - 1) / 2)) % palette.length];
      const y = startY + rowIndex * (height + gap);

      for (let col = 0; col < cols; col += 1) {
        if (!shouldPlaceBrick(pattern, rowIndex, col, rows, cols, levelNumber)) {
          continue;
        }

        const hits = getBrickHits(levelNumber, rowIndex, col, cols);

        bricks.push({
          x: paddingX + col * (width + gap),
          y,
          width,
          height,
          color: rowStyle.color,
          glow: rowStyle.glow,
          points: rowStyle.points + (hits - 1) * 20 + (levelNumber - 1) * 5,
          hits,
          maxHits: hits,
          alive: true
        });
      }
    }

    return bricks;
  }

  /**
   * Crea el estado inicial de la partida.
   *
   * @returns {object}
   */
  function createInitialState() {
    const paddleY = LOGICAL_HEIGHT - PADDLE_CONFIG.bottomOffset;
    const paddleX = (LOGICAL_WIDTH - PADDLE_CONFIG.width) / 2;
    const savedBest = NB.records ? NB.records.getBestScore() : 0;

    return {
      status: GAME_STATES.IDLE,
      score: 0,
      bestScore: savedBest,
      lastRecordResult: null,
      lives: 3,
      level: 1,
      serveTimer: 0,
      bannerText: '',
      bannerTimer: 0,
      particles: [],
      shockwaves: [],
      powerUps: [],
      effects: {
        explosiveTimer: 0,
        megaTimer: 0,
        turboTimer: 0
      },
      paddle: {
        x: paddleX,
        y: paddleY,
        width: PADDLE_CONFIG.width,
        height: PADDLE_CONFIG.height,
        speed: PADDLE_CONFIG.speed
      },
      balls: [
        createBall(
          LOGICAL_WIDTH / 2,
          paddleY - BALL_CONFIG.radius - 4,
          getBallSpeedForLevel(1),
          -Math.PI / 3
        )
      ],
      bricks: createBricks(1)
    };
  }

  /**
   * Avanza al siguiente nivel de forma infinita.
   *
   * @param {object} state
   * @returns {boolean}
   */
  function advanceToNextLevel(state) {
    state.level += 1;
    state.bricks = createBricks(state.level);
    state.particles = [];
    state.shockwaves = [];
    state.powerUps = [];
    state.effects.explosiveTimer = 0;
    state.effects.megaTimer = 0;
    state.effects.turboTimer = 0;
    state.bannerText = `NIVEL ${state.level}`;
    state.bannerTimer = 1.4;
    resetBallOnPaddle(state, 0.9, getBallSpeedForLevel(state.level));
    return true;
  }

  /**
   * Conecta el botón de silencio si está presente en el DOM.
   *
   * @param {object} audioController
   */
  function bindSoundToggle(audioController) {
    const btnSound = document.getElementById('btn-sound');
    if (!btnSound || !audioController) {
      return;
    }

    const syncLabel = () => {
      const muted = audioController.isMuted();
      btnSound.textContent = muted ? 'SONIDO: OFF' : 'SONIDO: ON';
      btnSound.setAttribute('aria-pressed', String(muted));
    };

    syncLabel();
    btnSound.addEventListener('click', () => {
      audioController.toggleMute();
      syncLabel();
    });
  }

  /**
   * Crea el controlador del bucle de juego desacoplado del DOM.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} inputController
   * @param {Function} onStateChange Callback ejecutado al cambiar el estado o HUD.
   * @returns {object}
   */
  function createGameController(ctx, inputController, onStateChange) {
    let state = createInitialState();
    let rafId = null;
    let lastTimestamp = 0;

    const audioController = NB.audio ? NB.audio.createAudioController() : null;
    bindSoundToggle(audioController);

    function notify() {
      if (typeof onStateChange === 'function') {
        onStateChange(state);
      }
    }

    function render() {
      renderGame(ctx, state);
    }

    function tick(timestamp) {
      if (!lastTimestamp) {
        lastTimestamp = timestamp;
      }

      const rawDelta = (timestamp - lastTimestamp) / 1000;
      const dt = Math.min(Math.max(rawDelta, 0), MAX_DELTA_SECONDS);
      lastTimestamp = timestamp;

      if (state.status !== GAME_STATES.PLAYING) {
        rafId = null;
        return;
      }

      const input = inputController.getInputState();
      const hudChanged = stepPhysics(state, input, dt, {
        onEvent: (eventName) => {
          if (audioController) {
            audioController.playEvent(eventName);
          }
        },
        onLevelCleared: advanceToNextLevel
      });

      if (state.score > state.bestScore) {
        state.bestScore = state.score;
      }

      if (state.status === GAME_STATES.GAME_OVER && NB.records) {
        state.lastRecordResult = NB.records.saveRecord(state.score, state.level);
        state.bestScore = state.lastRecordResult.bestScore;
      }

      if (hudChanged) {
        notify();
      }

      render();

      if (state.status === GAME_STATES.PLAYING) {
        rafId = global.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    }

    function startLoop() {
      if (rafId !== null) {
        return;
      }
      lastTimestamp = 0;
      rafId = global.requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (rafId !== null) {
        global.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function start() {
      if (audioController) {
        audioController.unlock();
      }
      if (state.status === GAME_STATES.GAME_OVER || state.status === GAME_STATES.VICTORY) {
        state = createInitialState();
        inputController.reset();
      }
      state.status = GAME_STATES.PLAYING;
      state.bannerText = `NIVEL ${state.level}`;
      state.bannerTimer = 1.2;
      notify();
      render();
      startLoop();
    }

    function togglePause() {
      if (state.status === GAME_STATES.PLAYING) {
        state.status = GAME_STATES.PAUSED;
        stopLoop();
        notify();
        render();
        return;
      }

      if (state.status === GAME_STATES.PAUSED) {
        state.status = GAME_STATES.PLAYING;
        notify();
        startLoop();
      }
    }

    function restart() {
      stopLoop();
      if (audioController) {
        audioController.unlock();
      }
      inputController.reset();
      state = createInitialState();
      state.status = GAME_STATES.PLAYING;
      state.bannerText = 'NIVEL 1';
      state.bannerTimer = 1.2;
      notify();
      render();
      startLoop();
    }

    function getState() {
      return state;
    }

    return {
      start,
      togglePause,
      restart,
      render,
      getState
    };
  }

  NB.game = {
    createBricks,
    createInitialState,
    createGameController
  };
})(window);
