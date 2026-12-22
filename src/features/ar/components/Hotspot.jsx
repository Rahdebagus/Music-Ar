import { assetUrl } from '@/utils/media.js';

/**
 * A single interactive hotspot rendered inside the A-Frame scene (Mode 1).
 * A pulsing dot marks an instrument part; the clickable dot carries data-*
 * attributes so ARScene can open the matching part popup on tap.
 *
 * NB: this returns A-Frame custom elements (not DOM). It is rendered once and
 * never re-rendered reactively, so React never fights A-Frame over the scene.
 */
export function Hotspot({ instrumentId, part }) {
  const { x = 0, y = 0, z = 0.02 } = part.position || {};
  return (
    <a-entity position={`${x} ${y} ${z}`}>
      {/* Pulsing outer ring (visual only) */}
      <a-ring
        color="#f59e0b"
        radius-inner="0.028"
        radius-outer="0.042"
        opacity="0.85"
        material="shader: flat; transparent: true"
        animation="property: scale; from: 1 1 1; to: 1.8 1.8 1.8; dir: alternate; dur: 900; loop: true; easing: easeInOutSine"
      ></a-ring>
      {/* Clickable dot */}
      <a-circle
        class="ar-hotspot"
        data-part-id={part.id}
        data-instrument-id={instrumentId}
        color="#f59e0b"
        radius="0.022"
        material="shader: flat"
      ></a-circle>
      {/* Small label */}
      <a-entity position="0 0.07 0">
        <a-plane
          width={Math.min(0.5, 0.06 + part.name.length * 0.028)}
          height="0.06"
          color="#1c1917"
          opacity="0.72"
          material="shader: flat; transparent: true"
        ></a-plane>
        <a-text
          value={part.name}
          align="center"
          width={Math.min(0.5, 0.06 + part.name.length * 0.028)}
          wrap-count={part.name.length + 2}
          color="#ffffff"
          position="0 0 0.001"
        ></a-text>
      </a-entity>
    </a-entity>
  );
}

/** Mode 1 — full instrument overview.
 *  If a 3D model (GLB) is available it is shown and slowly rotates; otherwise
 *  a transparent image plane with tappable part hotspots is used.
 *  NB: scale/position for the GLB are sensible defaults — adjust to your
 *  model's real size if it appears too big/small on the target. */
export function InstrumentOverlay({ instrument }) {
  const hasModel = Boolean(instrument.model);
  return (
    <a-entity>
      {hasModel ? (
        // `ar-model-control` centers the model on the marker and fits it to
        // the marker's width on load; the user then rotates (drag) and
        // scales (pinch/wheel/buttons). Model's own long axis is vertical,
        // so it stands upright on the marker; it is turned -90° about that
        // axis so the blow hole (on the model's +x side) faces the viewer,
        // as in the anatomy diagram the labels follow.
        // position/scale are also set as plain attributes: if the component
        // ever fails to initialise, the raw GLB (≈4.8 units, origin far off
        // to one side) would otherwise land completely off the marker.
        <>
          <a-gltf-model
            src={assetUrl(instrument.model)}
            position="0 0 0.1"
            scale="0.3 0.3 0.3"
            ar-model-control="fit: 1.6; orient: 0 -90 0"
          ></a-gltf-model>
          {(instrument.modelLabels?.labels || []).map((l) => (
            <PartLabel key={l.text} label={l} />
          ))}
        </>
      ) : (
        <>
          <a-image
            src={assetUrl(instrument.image)}
            position="0 0 0"
            width="1"
            height="1"
            material="transparent: true; shader: flat"
            animation="property: position; from: 0 0.02 0; to: 0 -0.02 0; dir: alternate; dur: 2200; loop: true; easing: easeInOutSine"
          ></a-image>
          {(instrument.parts || []).map((p) => (
            <Hotspot key={p.id} instrumentId={instrument.id} part={p} />
          ))}
        </>
      )}

      {/* Title banner above the target — clear of the (now marker-sized)
          model and in front of it in z, so it never ends up hidden behind
          the bamboo. Shows the anatomy diagram title when the 3D model has
          labels, with the instrument name under it. Width follows the
          text so it stays on one line and inside the plate behind it. */}
      <TitleBanner
        title={hasModel && instrument.modelLabels?.title ? instrument.modelLabels.title : instrument.name}
        subtitle={hasModel && instrument.modelLabels?.title ? instrument.name : ''}
      />
    </a-entity>
  );
}

function TitleBanner({ title, subtitle }) {
  const width = Math.max(0.7, 0.12 + title.length * 0.05);
  return (
    <a-entity position={`0 ${subtitle ? 1.08 : 0.88} 0.3`} ar-face-camera="">
      <a-plane
        width={width}
        height={subtitle ? 0.22 : 0.16}
        color="#0f766e"
        opacity="0.92"
        material="shader: flat"
      ></a-plane>
      <a-text
        value={title}
        align="center"
        width={width}
        wrap-count={title.length + 2}
        color="#ffffff"
        position={`0 ${subtitle ? 0.035 : 0} 0.01`}
      ></a-text>
      {subtitle && (
        <a-text
          value={subtitle}
          align="center"
          width={width * 0.6}
          wrap-count={title.length + 2}
          color="#ccfbf1"
          position="0 -0.06 0.01"
        ></a-text>
      )}
    </a-entity>
  );
}

/** Size of one character of a-text at the label size, in marker widths. */
const LABEL_CHAR = 0.03;
const LABEL_LINE = 0.068;

/**
 * Anatomy label for the 3D model: a white plate with dark text that always
 * faces the camera, plus a leader line to its point on the model (both done
 * by the `ar-part-label` component). `label` comes from
 * instrument.modelLabels.labels in instruments.json.
 */
function PartLabel({ label }) {
  const lines = String(label.text).split('\n');
  const longest = Math.max(...lines.map((t) => t.length));
  const width = (longest + 2) * LABEL_CHAR;
  const height = lines.length * LABEL_LINE + 0.035;
  const [x, y] = label.at;
  const [ax, ay, az] = label.anchor;
  const [nx, ny, nz] = label.normal || [0, 0, 0];
  return (
    <a-entity
      position={`${x} ${y} 0.3`}
      ar-part-label={`anchor: ${ax} ${ay} ${az}; normal: ${nx} ${ny} ${nz}; width: ${width}; mark: ${label.mark || 0}`}
    >
      <a-plane
        width={width}
        height={height}
        color="#ffffff"
        opacity="0.92"
        material="shader: flat; transparent: true"
      ></a-plane>
      <a-text
        value={label.text}
        align="center"
        anchor="center"
        baseline="center"
        width={width}
        wrap-count={longest + 2}
        color="#1c1917"
        position="0 0 0.002"
      ></a-text>
    </a-entity>
  );
}
