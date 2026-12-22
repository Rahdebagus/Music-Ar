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
    <>
      {/* The infographic has no background of its own, so without this the
          card's printed bamboo photo shows through as a second bamboo. The
          patch is the card's own colour and covers card px x 30–970,
          y 188–1190 (photo frame down to the subtitle), leaving the card's
          border, header and name line visible around the picture. Its colour
          is read live from the camera at plain-paper spots of the card (above
          the photo frame, and between the name and SCAN) by ar-camera-tint,
          so it matches the paper under the room's light instead of showing
          as a white box; #fdfaf5 is only the starting colour. */}
      <a-plane
        position="0 0.011 0.005"
        width="0.94"
        height="1.002"
        material="shader: flat; color: #fdfaf5"
        ar-camera-tint="samples: -0.35, 0.535, -0.15, 0.535, 0.05, 0.535, 0.2, 0.535, 0.14, -0.545, 0.2, -0.545"
      ></a-plane>
      <a-entity
        position="0 0 0.01"
        resonance-infographic={`src: ${assetUrl(INFOGRAPHIC_SRC)}; width: 1; fps: ${
          lowPerf ? 20 : 30
        }; overlaySize: ${lowPerf ? 512 : 1024}`}
      ></a-entity>
    </>
  );
}
