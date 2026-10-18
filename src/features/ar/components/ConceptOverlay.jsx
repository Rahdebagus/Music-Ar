/**
 * Mode 2 — sound/wave concept, rendered inside the A-Frame scene.
 * This marker shows the WAVE only (no 3D model — that belongs to the
 * bentuk/3D marker): the vibration source is marked and animated sound-wave
 * rings travel outward from it. Audio + the Web-Audio waveform live in the
 * HTML overlay (ConceptHud) so text stays sharp and controls stay reliable.
 *
 * `lowPerf` reduces the number of animated rings on weaker devices.
 */
export function ConceptOverlay({ instrument, lowPerf = false }) {
  const wc = instrument.waveConcept || {};
  // The rings are this marker's whole visual, so run a continuous train of
  // them (evenly spaced in time) rather than a couple of lonely pulses.
  const ringCount = lowPerf ? 2 : 4;
  const ringDur = 2000;
  const rings = Array.from({ length: ringCount });

  return (
    <a-entity>
      {/* Vibration-source marker + emanating wave rings */}
      <a-entity position="0 0 0.12">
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
            radius-inner="0.052"
            radius-outer="0.075"
            opacity="0"
            material="shader: flat; transparent: true"
            animation={`property: scale; from: 0.4 0.4 0.4; to: 5 5 5; dur: ${ringDur}; loop: true; easing: easeOutQuad; delay: ${
              (i * ringDur) / ringCount
            }`}
            animation__fade={`property: material.opacity; from: 0.85; to: 0; dur: ${ringDur}; loop: true; easing: easeOutQuad; delay: ${
              (i * ringDur) / ringCount
            }`}
          ></a-ring>
        ))}
      </a-entity>

      {/* Concept labels — just outside the marker edges so the printed card
          underneath stays readable. The wave type is already in the HTML
          HUD, so it is not repeated here. */}
      <ConceptLabel text={`Sumber: ${wc.sourceOfVibration || '—'}`} position="0 0.6 0.14" color="#ef4444" />
      <ConceptLabel text={`Resonator: ${wc.resonator || '—'}`} position="0 -0.6 0.14" color="#0f766e" />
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
