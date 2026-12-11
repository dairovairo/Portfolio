/**
 * adaptiveBoost.js — Tamaño del grupo compartido de reparto publicitario.
 *
 * BOOST_GROUP_SIZE es la única cosa que sobrevive de la fase adaptativa
 * (antes tamaño variable calculado con computeAdaptiveBoostCount, ya
 * retirada). Vale 3 y lo usa eventPromoPacing.js: reparto de notificaciones Premium/Ultra por
 *     ticks. Cada tick sirve los 3 eventos con peor ratio; si ese grupo
 *     no consume pool, se pasa al siguiente grupo de 3.
 */

const BOOST_GROUP_SIZE = 3;

module.exports = { BOOST_GROUP_SIZE };
