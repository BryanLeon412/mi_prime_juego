/**
 * Punto de entrada de Neon Breakout: inicializa HiDPI, entradas, HUD y récords.
 */
(function (global) {
  'use strict';

  const NB = (global.NeonBreakout = global.NeonBreakout || {});
  const { GAME_STATES, LOGICAL_HEIGHT, LOGICAL_WIDTH } = NB.config;
  const { createInputController } = NB.input;
  const { createGameController } = NB.game;

  /**
   * Configura la resolución interna del canvas considerando devicePixelRatio
   * sin alterar su layout responsivo en CSS.
   *
   * @param {HTMLCanvasElement} canvas
   * @param {CanvasRenderingContext2D} ctx
   */
  function configureHiDpiCanvas(canvas, ctx) {
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Renderiza la lista Top 5 de récords dentro del overlay usando nodos DOM seguros.
   *
   * @param {object} elements
   * @param {object} state
   */
  function renderRecordsBoard(elements, state) {
    const { recordsBox, recordsHeading, recordsList } = elements;
    if (!recordsBox || !recordsList || !NB.records) {
      return;
    }

    const isPaused = state.status === GAME_STATES.PAUSED;
    if (isPaused) {
      recordsBox.hidden = true;
      return;
    }

    const records =
      state.lastRecordResult && Array.isArray(state.lastRecordResult.records)
        ? state.lastRecordResult.records
        : NB.records.getRecords();

    if (records.length === 0) {
      recordsBox.hidden = true;
      return;
    }

    recordsBox.hidden = false;
    const isNewRecord = Boolean(state.lastRecordResult && state.lastRecordResult.isNewRecord);
    const highlightRank =
      state.status === GAME_STATES.GAME_OVER && state.lastRecordResult
        ? state.lastRecordResult.rank
        : null;

    recordsHeading.textContent = isNewRecord ? '¡NUEVO RÉCORD!' : 'TOP 5 RÉCORDS';
    recordsHeading.classList.toggle('records-box__heading--new', isNewRecord);

    recordsList.replaceChildren();
    records.forEach((entry, index) => {
      const rank = index + 1;
      const li = document.createElement('li');
      li.className = 'records-list__item';
      if (highlightRank === rank) {
        li.classList.add('records-list__item--highlight');
      }

      const left = document.createElement('span');
      left.textContent = `#${rank} · ${String(entry.score).padStart(4, '0')} pts`;

      const right = document.createElement('span');
      right.className = 'records-list__meta';
      right.textContent = `Nv.${entry.level}`;

      li.append(left, right);
      recordsList.appendChild(li);
    });
  }

  /**
   * Sincroniza HUD, overlay, botones y tabla de récords con el estado actual.
   *
   * @param {object} elements
   * @param {object} state
   */
  function syncUi(elements, state) {
    elements.hudScore.textContent = String(state.score).padStart(4, '0');
    elements.hudBest.textContent = String(state.bestScore || 0).padStart(4, '0');
    elements.hudLives.textContent = String(state.lives);
    elements.hudLevel.textContent = String(state.level);

    const isIdle = state.status === GAME_STATES.IDLE;
    const isPlaying = state.status === GAME_STATES.PLAYING;
    const isPaused = state.status === GAME_STATES.PAUSED;
    const isEnded =
      state.status === GAME_STATES.GAME_OVER || state.status === GAME_STATES.VICTORY;

    elements.btnPause.disabled = isIdle || isEnded;
    elements.btnRestart.disabled = isIdle;
    elements.btnPause.textContent = isPaused ? 'REANUDAR' : 'PAUSA';

    if (isPlaying) {
      elements.overlay.classList.add('overlay--hidden');
      return;
    }

    elements.overlay.classList.remove('overlay--hidden');
    renderRecordsBoard(elements, state);

    if (isPaused) {
      elements.overlayTitle.textContent = 'PAUSA';
      elements.overlaySubtitle.textContent = 'Pulsa Reanudar para seguir jugando';
      elements.btnStart.textContent = 'REANUDAR';
      return;
    }

    if (state.status === GAME_STATES.GAME_OVER) {
      elements.overlayTitle.textContent = 'GAME OVER';
      elements.overlaySubtitle.textContent = `Puntos: ${state.score} · Nivel alcanzado: ${state.level}`;
      elements.btnStart.textContent = 'REINTENTAR';
      return;
    }

    elements.overlayTitle.textContent = 'NEON BREAKOUT';
    elements.overlaySubtitle.textContent = 'Desliza o usa las flechas para mover la pala';
    elements.btnStart.textContent = 'INICIAR PARTIDA';
  }

  function init() {
    const elements = {
      canvas: document.getElementById('game-canvas'),
      overlay: document.getElementById('game-overlay'),
      overlayTitle: document.getElementById('overlay-title'),
      overlaySubtitle: document.getElementById('overlay-subtitle'),
      recordsBox: document.getElementById('records-box'),
      recordsHeading: document.getElementById('records-heading'),
      recordsList: document.getElementById('records-list'),
      btnStart: document.getElementById('btn-start'),
      btnPause: document.getElementById('btn-pause'),
      btnRestart: document.getElementById('btn-restart'),
      btnLeft: document.getElementById('btn-left'),
      btnRight: document.getElementById('btn-right'),
      hudScore: document.getElementById('hud-score'),
      hudBest: document.getElementById('hud-best'),
      hudLives: document.getElementById('hud-lives'),
      hudLevel: document.getElementById('hud-level')
    };

    const { canvas } = elements;
    const ctx = canvas ? canvas.getContext('2d') : null;

    if (!canvas || !ctx) {
      return;
    }

    configureHiDpiCanvas(canvas, ctx);

    let controller = null;
    const inputController = createInputController({
      canvas,
      btnLeft: elements.btnLeft,
      btnRight: elements.btnRight,
      onTogglePause: () => {
        if (controller) {
          controller.togglePause();
        }
      }
    });

    controller = createGameController(ctx, inputController, (state) =>
      syncUi(elements, state)
    );
    syncUi(elements, controller.getState());
    controller.render();

    elements.btnStart.addEventListener('click', () => {
      const { status } = controller.getState();
      if (status === GAME_STATES.PAUSED) {
        controller.togglePause();
      } else {
        controller.start();
      }
    });

    elements.btnPause.addEventListener('click', () => {
      controller.togglePause();
    });

    elements.btnRestart.addEventListener('click', () => {
      controller.restart();
    });

    global.addEventListener('resize', () => {
      configureHiDpiCanvas(canvas, ctx);
      controller.render();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
