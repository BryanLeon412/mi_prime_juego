/**
 * Controlador unificado de entrada (teclado, puntero/táctil en canvas y botones).
 */
(function (global) {
  'use strict';

  const NB = (global.NeonBreakout = global.NeonBreakout || {});
  const { LOGICAL_WIDTH } = NB.config;

  /**
   * Crea un gestor de entradas para controlar la pala y atajos de pausa.
   *
   * @param {object} options
   * @param {HTMLCanvasElement} options.canvas
   * @param {HTMLElement} options.btnLeft
   * @param {HTMLElement} options.btnRight
   * @param {Function} options.onTogglePause
   * @returns {object}
   */
  function createInputController({ canvas, btnLeft, btnRight, onTogglePause }) {
    const state = {
      left: false,
      right: false,
      pointerX: null
    };

    let activeTouchPointerId = null;

    function mapClientXToLogical(clientX) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) {
        return null;
      }
      const relativeX = (clientX - rect.left) / rect.width;
      return Math.max(0, Math.min(LOGICAL_WIDTH, relativeX * LOGICAL_WIDTH));
    }

    function handleKeyDown(event) {
      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
        state.left = true;
        state.pointerX = null;
      } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
        state.right = true;
        state.pointerX = null;
      } else if (
        (event.key === ' ' || event.key === 'p' || event.key === 'P') &&
        !(event.target instanceof HTMLButtonElement)
      ) {
        if (event.key === ' ') {
          event.preventDefault();
        }
        if (typeof onTogglePause === 'function') {
          onTogglePause();
        }
      }
    }

    function handleKeyUp(event) {
      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
        state.left = false;
      } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
        state.right = false;
      }
    }

    function handleCanvasPointerDown(event) {
      if (event.pointerType !== 'mouse') {
        activeTouchPointerId = event.pointerId;
        if (typeof canvas.setPointerCapture === 'function') {
          try {
            canvas.setPointerCapture(event.pointerId);
          } catch (_err) {
            // Ignora si el navegador no permite capturar este puntero
          }
        }
      }
      state.pointerX = mapClientXToLogical(event.clientX);
    }

    function handleCanvasPointerMove(event) {
      if (event.pointerType === 'mouse' || event.pointerId === activeTouchPointerId) {
        state.pointerX = mapClientXToLogical(event.clientX);
      }
    }

    function handleCanvasPointerUp(event) {
      if (event.pointerId === activeTouchPointerId) {
        activeTouchPointerId = null;
        state.pointerX = null;
      }
    }

    function bindHoldButton(button, directionKey) {
      if (!button) {
        return;
      }

      const press = (event) => {
        event.preventDefault();
        state[directionKey] = true;
        state.pointerX = null;
      };

      const release = () => {
        state[directionKey] = false;
      };

      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('pointerleave', release);
    }

    global.addEventListener('keydown', handleKeyDown);
    global.addEventListener('keyup', handleKeyUp);

    canvas.addEventListener('pointerdown', handleCanvasPointerDown);
    canvas.addEventListener('pointermove', handleCanvasPointerMove);
    canvas.addEventListener('pointerup', handleCanvasPointerUp);
    canvas.addEventListener('pointercancel', handleCanvasPointerUp);

    bindHoldButton(btnLeft, 'left');
    bindHoldButton(btnRight, 'right');

    function reset() {
      state.left = false;
      state.right = false;
      state.pointerX = null;
      activeTouchPointerId = null;
    }

    function getInputState() {
      return state;
    }

    return {
      getInputState,
      reset
    };
  }

  NB.input = { createInputController };
})(window);
