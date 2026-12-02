/**
 * Persistencia local del Top 5 de récords para Neon Breakout.
 */
(function (global) {
  'use strict';

  const NB = (global.NeonBreakout = global.NeonBreakout || {});
  const STORAGE_KEY = 'neonBreakout.records.v1';
  const MAX_RECORDS = 5;

  let memoryFallback = [];

  function readRawRecords() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return memoryFallback;
    }
  }

  function writeRawRecords(records) {
    memoryFallback = records;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (_err) {
      // Mantiene el respaldo en memoria si localStorage está bloqueado
    }
  }

  function normalizeAndSort(list) {
    return list
      .filter(
        (item) =>
          item &&
          typeof item.score === 'number' &&
          Number.isFinite(item.score) &&
          item.score > 0
      )
      .map((item) => ({
        score: Math.floor(item.score),
        level: typeof item.level === 'number' && item.level >= 1 ? Math.floor(item.level) : 1,
        timestamp: typeof item.timestamp === 'number' ? item.timestamp : Date.now()
      }))
      .sort((a, b) => b.score - a.score || b.level - a.level || a.timestamp - b.timestamp)
      .slice(0, MAX_RECORDS);
  }

  /**
   * Devuelve la lista ordenada de los mejores 5 récords guardados.
   *
   * @returns {Array<object>}
   */
  function getRecords() {
    return normalizeAndSort(readRawRecords());
  }

  /**
   * Devuelve la mejor puntuación registrada (0 si aún no hay récords).
   *
   * @returns {number}
   */
  function getBestScore() {
    const records = getRecords();
    return records.length > 0 ? records[0].score : 0;
  }

  /**
   * Registra una puntuación al finalizar partida y devuelve el nuevo Top 5.
   *
   * @param {number} score
   * @param {number} level
   * @returns {object}
   */
  function saveRecord(score, level) {
    const current = getRecords();
    const previousBest = current.length > 0 ? current[0].score : 0;
    const cleanScore = Math.max(0, Math.floor(score || 0));
    const cleanLevel = Math.max(1, Math.floor(level || 1));

    if (cleanScore <= 0) {
      return {
        records: current,
        bestScore: previousBest,
        isNewRecord: false,
        rank: null
      };
    }

    const entry = {
      score: cleanScore,
      level: cleanLevel,
      timestamp: Date.now()
    };

    const updated = normalizeAndSort([...current, entry]);
    writeRawRecords(updated);

    const rankIndex = updated.findIndex(
      (item) =>
        item.score === entry.score &&
        item.level === entry.level &&
        item.timestamp === entry.timestamp
    );

    return {
      records: updated,
      bestScore: updated.length > 0 ? updated[0].score : previousBest,
      isNewRecord: cleanScore > previousBest,
      rank: rankIndex >= 0 ? rankIndex + 1 : null
    };
  }

  NB.records = {
    getRecords,
    getBestScore,
    saveRecord
  };
})(window);
