/**
 * Maps a MindAR target image index (its position in targets.mind) to the
 * instrument it represents and which AR experience to show.
 *
 * AR modes:
 *   'instrument' → Mode 1: full instrument overview (3D model / image) + hotspots
 *   'concept'    → Mode 2: sound/wave concept + audio
 *   'video'      → Mode 3: performance video
 *
 * CURRENT SETUP: three markers, all for the SAME instrument
 * (Bambu Sorume Baasi — Kolaka, Sulawesi Tenggara). Each marker opens a
 * different experience, so scanning a different picture shows different
 * content:
 *
 *   index 0 → public/assets/ar/marker-seruling-kartu.png  → model 3D
 *   index 1 → public/assets/ar/marker-gelombang-kartu.png → konsep gelombang
 *   index 2 → public/assets/ar/marker-video.png           → video memainkan
 *
 * Markers 0 and 1 are "cards": the user's own photo inside a frame, with a
 * title, caption and graphics around it. The bare photos tracked badly —
 * a smooth object on a near-blank background gives MindAR very few feature
 * points (the gelombang photo matched in 1 of 7 framings, and failed at a
 * 5° tilt). The text and hard edges on the cards fix that. The original
 * photos stay in this folder as the source images for the cards.
 *
 * Cards are portrait (1000x1400) on purpose: the 3D model is fitted to the
 * marker WIDTH, so a marker taller than it is wide keeps the model inside
 * the printed area.
 *
 * The index order MUST match the image order used when compiling
 * targets.mind (see public/compile.html — the built-in button compiles
 * exactly these three files in this order).
 */

export const AR_MODES = {
  INSTRUMENT: 'instrument',
  CONCEPT: 'concept',
  VIDEO: 'video',
};

export const MODE_META = {
  instrument: {
    label: 'Bentuk Alat Musik',
    icon: '🎸',
    hint: 'Model 3D alat musik yang bisa diputar & diperbesar.',
  },
  concept: {
    label: 'Konsep Bunyi',
    icon: '🌊',
    hint: 'Infografis resonansi bambu yang bergerak: tiupan, gelombang stasioner, dan bunyi keluar dari ujung terbuka.',
  },
  video: {
    label: 'Video Memainkan',
    icon: '🎬',
    hint: 'Video orang memainkan alat musik.',
  },
};

/** Compiled multi-target file (relative to the site root; see media.assetUrl). */
export const TARGETS_MIND_PATH = '/assets/ar/targets.mind';

const INSTRUMENT_ID = 'bambu-sorume-baasi';

export const targetRegistry = {
  0: {
    instrumentId: INSTRUMENT_ID,
    mode: AR_MODES.INSTRUMENT,
    markerImage: '/assets/ar/marker-seruling-kartu.png',
  },
  1: {
    instrumentId: INSTRUMENT_ID,
    mode: AR_MODES.CONCEPT,
    markerImage: '/assets/ar/marker-gelombang-kartu.png',
  },
  2: {
    instrumentId: INSTRUMENT_ID,
    mode: AR_MODES.VIDEO,
    markerImage: '/assets/ar/marker-video.png',
  },
};

export function getTargetConfig(index) {
  return targetRegistry[index] || null;
}

export function getTargetCount() {
  return Object.keys(targetRegistry).length;
}

/** All target indices, ascending — used to render one entity per target. */
export function getTargetIndices() {
  return Object.keys(targetRegistry)
    .map(Number)
    .sort((a, b) => a - b);
}

/**
 * Marker list for UI (panduan): index, image and what that marker shows.
 * Single source of truth, so the guide can never list a marker the AR
 * scene does not actually have.
 */
export function getMarkerList() {
  return getTargetIndices().map((index) => ({
    index,
    ...targetRegistry[index],
    meta: MODE_META[targetRegistry[index].mode],
  }));
}
