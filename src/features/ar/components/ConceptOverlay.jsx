import { assetUrl } from '@/utils/media.js';

/** The infographic shown on the gelombang marker (static arcs removed —
 *  they are drawn animated instead; see wave/resonanceAnimation.js). */
const INFOGRAPHIC_SRC = '/assets/ar/resonansi-bambu.png';

/**
 * Mode 2 — sound/wave concept, rendered inside the A-Frame scene.
 * Shows the "Prinsip Resonansi pada Bambu" infographic on the marker, with
 * the path of the sound animated: breath into the blow hole, the standing
 * wave inside the tube, and sound waves leaving the open end. Audio + the
 * Web-Audio waveform live in the HTML overlay (ConceptHud).
 *
 * The picture is square and 1 marker-width wide, so it sits inside the
 * portrait (1000x1400) gelombang card. `lowPerf` halves the redraw cost.
 */
export function ConceptOverlay({ lowPerf = false }) {
  return (
    <a-entity
      position="0 0 0.01"
      resonance-infographic={`src: ${assetUrl(INFOGRAPHIC_SRC)}; width: 1; fps: ${
        lowPerf ? 20 : 30
      }; overlaySize: ${lowPerf ? 512 : 1024}`}
    ></a-entity>
  );
}
