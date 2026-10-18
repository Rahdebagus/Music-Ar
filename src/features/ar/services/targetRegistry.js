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
 *   index 0 → public/assets/ar/marker-seruling.png   → model 3D
 *   index 1 → public/assets/ar/marker-gelombang.jpeg → konsep gelombang bunyi
 *   index 2 → public/assets/ar/marker-video.png      → video memainkan
 *
 * These are the three marker pictures as supplied. Note that the gelombang
 * photo is a smooth object on a near-blank background, which gives MindAR
 * few feature points: it is matched reliably only when the printed picture
 * nearly fills the camera frame and is held square-on (measured: 1 of 5
 * framings). Scan it from closer and parallel to the paper.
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
    hint: 'Animasi gelombang, sumber getaran, dan suara instrumen.',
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
    markerImage: '/assets/ar/marker-seruling.png',
  },
  1: {
    instrumentId: INSTRUMENT_ID,
    mode: AR_MODES.CONCEPT,
    markerImage: '/assets/ar/marker-gelombang.jpeg',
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
