import { assetUrl } from '@/utils/media.js';

/**
 * Mode 2 — sound/wave concept, rendered inside the A-Frame scene.
 * Shows the same 3D instrument as mode 1 (smaller, not draggable so it
 * cannot fight the main model's gestures), marks the vibration source and
 * sends animated "sound wave" rings outward from it. Audio + the Web-Audio
 * waveform live in the HTML overlay (ConceptHud) so text stays sharp and
 * controls stay reliable.
 *
 * `lowPerf` reduces the number of animated rings on weaker devices.
 */
export function ConceptOverlay({ instrument, lowPerf = false }) {
  const wc = instrument.waveConcept || {};
  const ringCount = lowPerf ? 2 : 3;
  const rings = Array.from({ length: ringCount });

  return (
    <a-entity>
      {instrument.model && (
        <a-gltf-model
          src={assetUrl(instrument.model)}
          ar-model-control="fit: 0.62; gestures: false; offset: 0 0.07 0.08"
        ></a-gltf-model>
      )}

      {/* Vibration-source marker + emanating wave rings */}
      <a-entity position="0 -0.08 0.12">
        <a-circle
          color="#ef4444"
          radius="0.03"
          material="shader: flat"
          animation="property: scale; from: 1 1 1; to: 1.5 1.5 1.5; dir: alternate; dur: 700; loop: true; easing: easeInOutSine"
        ></a-circle>
        {rings.map((_, i) => (
          <a-ring
            key={i}
            color="#2dd4bf"
            radius-inner="0.05"
            radius-outer="0.07"
            opacity="0"
            material="shader: flat; transparent: true"
            animation={`property: scale; from: 0.3 0.3 0.3; to: 3.2 3.2 3.2; dur: 1800; loop: true; easing: easeOutQuad; delay: ${i * 600}`}
            animation__fade={`property: material.opacity; from: 0.6; to: 0; dur: 1800; loop: true; easing: easeOutQuad; delay: ${i * 600}`}
          ></a-ring>
        ))}
      </a-entity>

      {/* Concept labels — kept inside the marker so they stay in frame.
          The wave type is already in the HTML HUD, so it is not repeated. */}
      <ConceptLabel text={`Sumber: ${wc.sourceOfVibration || '—'}`} position="0 0.42 0.14" color="#ef4444" />
      <ConceptLabel text={`Resonator: ${wc.resonator || '—'}`} position="0 -0.42 0.14" color="#0f766e" />
    </a-entity>
  );
}

function ConceptLabel({ text, position, color = '#0f766e' }) {
  const label = String(text);
  const width = Math.min(1.3, 0.14 + label.length * 0.024);
  return (
    <a-entity position={position}>
      <a-plane width={width} height="0.13" color={color} opacity="0.9" material="shader: flat"></a-plane>
      {/* wrap-count follows the text length so long labels stay on one line
          and never spill outside the plane behind them. */}
      <a-text
        value={label}
        align="center"
        width={width}
        wrap-count={label.length + 2}
        color="#ffffff"
        position="0 0 0.01"
      ></a-text>
    </a-entity>
  );
}
