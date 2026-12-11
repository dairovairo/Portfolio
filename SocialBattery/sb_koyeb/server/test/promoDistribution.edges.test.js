// Tests unitarios COMPLEMENTARIOS de server/lib/promoDistribution.js —
// extienden la suite de promoDistribution.test.js con bordes que aquella
// no cubría. Correr con:
//
//   node --test server/test/promoDistribution.edges.test.js
//
// Se separan en un fichero aparte para no engordar el original y para
// que quede visible por qué existen: son casos frontera reales (grupos
// vacíos, un solo elemento, empates de ratio, chunk_size=1, mutación de
// metas, determinismo, etc.). Cazan bugs sutiles que sí ocurren cuando
// se retoca la función y los tests "felices" siguen pasando.

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  assignCandidatesBidirectional,
  makeInterestClassifier,
} = require('../lib/promoDistribution');

// ─── Helpers (copiados del fichero original) ──────────────────────────
function makeMeta({ id, remaining = 50, excluded = [], categories = [] }) {
  return {
    id, remaining,
    excludeSet: new Set(excluded),
    eventCategories: new Set(categories),
    chosen: [],
  };
}

const makeCandidate = (userId) => ({ userId });

// ─── assignCandidatesBidirectional — bordes duros ─────────────────────

test('assign: MUTA metas — chosen crece y remaining decrementa (contrato del caller)', () => {
  // El comentario del código lo dice: la función muta las metas. El
  // caller depende de eso para conocer el estado tras varias rondas.
  // Este test lo amarra: si alguien lo refactoriza a inmutable sin
  // avisar al caller, cae aquí.
  const metas = [makeMeta({ id: 'e1', remaining: 10 })];
  const candidates = [makeCandidate('u1'), makeCandidate('u2'), makeCandidate('u3')];
  assignCandidatesBidirectional({
    candidates,
    eventMetas: metas,
    interestsByUser: new Map(),
  });
  assert.equal(metas[0].remaining, 7);
  assert.equal(metas[0].chosen.length, 3);
});

test('assign: no muta el array de candidates ni el interestsByUser', () => {
  const metas = [makeMeta({ id: 'e1', remaining: 5, categories: ['deporte'] })];
  const candidates = [makeCandidate('u1'), makeCandidate('u2')];
  const interests = new Map([['u1', new Set(['deporte'])]]);
  const snapshotCandidates = JSON.stringify(candidates);
  const snapshotInterestsKeys = [...interests.keys()];

  assignCandidatesBidirectional({ candidates, eventMetas: metas, interestsByUser: interests });

  assert.equal(JSON.stringify(candidates), snapshotCandidates, 'candidates no debe mutar');
  assert.deepEqual([...interests.keys()], snapshotInterestsKeys, 'interestsByUser no debe mutar');
});

test('assign: reparto en cascada — evento lleno pasa candidatos al siguiente', () => {
  // Regresión de la Ronda 2: si el primer evento agota su remaining, los
  // candidatos restantes deben ir al segundo. Sin este comportamiento,
  // se quedarían sin asignar y el pool desperdicia hueco disponible.
  const metas = [
    makeMeta({ id: 'lleno', remaining: 1, categories: ['deporte'] }),
    makeMeta({ id: 'hueco', remaining: 5, categories: ['deporte'] }),
  ];
  const candidates = [makeCandidate('u1'), makeCandidate('u2'), makeCandidate('u3')];
  const interests = new Map([
    ['u1', new Set(['deporte'])],
    ['u2', new Set(['deporte'])],
    ['u3', new Set(['deporte'])],
  ]);
  const still = assignCandidatesBidirectional({ candidates, eventMetas: metas, interestsByUser: interests });
  assert.equal(still.length, 0, 'nadie debe quedar sin asignar');
  assert.equal(metas[0].remaining, 0);
  assert.equal(metas[0].chosen.length, 1);
  assert.equal(metas[1].chosen.length, 2);
});

test('assign: determinismo — mismo input → misma asignación', () => {
  // Sin aleatoriedad interna, la función debe repartir igual cada vez.
  const build = () => ({
    metas: [
      makeMeta({ id: 'e1', remaining: 5, categories: ['cine'] }),
      makeMeta({ id: 'e2', remaining: 5, categories: ['deporte'] }),
    ],
    candidates: [makeCandidate('u1'), makeCandidate('u2'), makeCandidate('u3')],
    interests: new Map([
      ['u1', new Set(['cine'])],
      ['u2', new Set(['deporte'])],
      ['u3', new Set(['viajes'])],
    ]),
  });
  const first = build();
  assignCandidatesBidirectional({ candidates: first.candidates, eventMetas: first.metas, interestsByUser: first.interests });
  const firstDist = first.metas.map(m => m.chosen.map(c => c.userId).sort());

  const second = build();
  assignCandidatesBidirectional({ candidates: second.candidates, eventMetas: second.metas, interestsByUser: second.interests });
  const secondDist = second.metas.map(m => m.chosen.map(c => c.userId).sort());

  assert.deepEqual(firstDist, secondDist);
});

test('assign: usuario en excludeSet de TODOS los eventos → cae en stillAvailable', () => {
  // Ronda 2 recursiva: si un candidato no cabe en ningún evento por
  // exclusión, se preserva en stillAvailable para reintentar más tarde.
  const metas = [
    makeMeta({ id: 'e1', remaining: 5, excluded: ['u1'] }),
    makeMeta({ id: 'e2', remaining: 5, excluded: ['u1'] }),
  ];
  const candidates = [makeCandidate('u1')];
  const still = assignCandidatesBidirectional({ candidates, eventMetas: metas, interestsByUser: new Map() });
  assert.deepEqual(still.map(c => c.userId), ['u1']);
  assert.equal(metas[0].chosen.length, 0);
  assert.equal(metas[1].chosen.length, 0);
});

test('assign: interestsByUser sin entrada para el candidato → fallback (no crash)', () => {
  // La carga paginada de intereses puede fallar; el candidato llega sin
  // entry en el Map. No debe romper, debe caer al fallback de peor ratio.
  const metas = [
    makeMeta({ id: 'e1', remaining: 5, categories: ['deporte'] }),
  ];
  const candidates = [makeCandidate('u1')];
  const still = assignCandidatesBidirectional({
    candidates,
    eventMetas: metas,
    interestsByUser: new Map(), // vacío, u1 no aparece
  });
  assert.equal(still.length, 0);
  assert.equal(metas[0].chosen.length, 1);
});

test('assign: remaining=0 en todos los eventos → nadie se asigna, todos a stillAvailable', () => {
  const metas = [
    makeMeta({ id: 'e1', remaining: 0 }),
    makeMeta({ id: 'e2', remaining: 0 }),
  ];
  const candidates = [makeCandidate('u1'), makeCandidate('u2')];
  const still = assignCandidatesBidirectional({ candidates, eventMetas: metas, interestsByUser: new Map() });
  assert.equal(still.length, 2);
  assert.equal(metas[0].chosen.length, 0);
  assert.equal(metas[1].chosen.length, 0);
});

// ─── makeInterestClassifier — bordes duros ────────────────────────────

test('classifier: null se devuelve UNA vez, no llama a función', () => {
  // Contrato explícito: si el evento no es clasificable, se devuelve
  // null (no una función que siempre devuelva null). Esto permite al
  // caller decidir "no clasifico este evento" sin pagar el coste.
  const classifier = makeInterestClassifier(new Set(), new Map());
  assert.equal(classifier, null);
  assert.equal(typeof classifier, 'object'); // null es 'object' en JS
});

test('classifier: eventCategories undefined → null (defensa, no crash)', () => {
  assert.equal(makeInterestClassifier(undefined, new Map()), null);
  assert.equal(makeInterestClassifier(null, new Map()), null);
});

test('classifier: null (no cargado) NUNCA se confunde con false', () => {
  // Fase 111: distinguir "no lo sé" de "no coincide" es lo que separa
  // un CTR realista de uno viciado. Este test se asegura de que las dos
  // situaciones vuelven valores DIFERENTES.
  const classifier = makeInterestClassifier(new Set(['deporte']), new Map([
    ['sin_intereses_cargados', undefined], // ausente en Map se comporta igual
    ['con_intereses_vacios', new Set()],
    ['con_intereses_que_matchean', new Set(['deporte'])],
    ['con_intereses_que_no_matchean', new Set(['cine'])],
  ]));
  assert.equal(classifier('sin_intereses_cargados'), null,
    'usuario no cargado → null, "no lo sé"');
  assert.equal(classifier('con_intereses_vacios'), false,
    'usuario cargado sin intereses → false, "no coincide"');
  assert.equal(classifier('con_intereses_que_matchean'), true);
  assert.equal(classifier('con_intereses_que_no_matchean'), false);
});

test('classifier: usuario totalmente ausente del Map (no era userId conocido) → null', () => {
  const classifier = makeInterestClassifier(new Set(['deporte']), new Map());
  assert.equal(classifier('desconocido'), null);
});
