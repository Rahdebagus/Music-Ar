import { drawResonance } from '../wave/resonanceAnimation.js';

/**
 * Registers custom A-Frame components used by the AR scene.
 * Call once, after A-Frame + MindAR are loaded (see useMindAR).
 *
 * `ar-model-control` on an <a-gltf-model>:
 *   - On load: replaces materials with a solid, reliably-rendered color
 *     (some PBR textures render as magenta in this three build).
 *   - Centers the model on the marker and scales it so its longest side is
 *     `fit` marker-widths (the marker is 1 unit wide). Without this the GLB
 *     sits wherever its author left the origin — this one is centred at
 *     x ≈ -1.9 in model space and ends up almost entirely off the marker,
 *     which looks like "the 3D model never showed up".
 *   - Touch: one finger rotates, two fingers pinch to scale (`gestures: false`
 *     for a decorative copy that should not fight the main model).
 *   - Mouse (desktop): drag to rotate, wheel to scale.
 *   - resetTransform(): back to the default pose.
 *
 * The measurement is done in the entity's own space by chaining the local
 * matrices from each mesh up to the model root, so the marker's tracking
 * matrix can never leak into it — not even when the GLB loads before the
 * marker has been seen (then that matrix is no real pose, and measuring
 * through it left the model small and off-centre on phones).
 */
export function registerARComponents() {
  const AFRAME = typeof window !== 'undefined' ? window.AFRAME : null;
  if (!AFRAME) return;
  if (!AFRAME.components['resonance-infographic']) registerResonanceInfographic(AFRAME);
  if (!AFRAME.components['ar-part-label']) registerPartLabel(AFRAME);
  if (!AFRAME.components['ar-face-camera']) registerFaceCamera(AFRAME);
  if (!AFRAME.components['ar-camera-tint']) registerCameraTint(AFRAME);
  if (AFRAME.components['ar-model-control']) return;
  const THREE = AFRAME.THREE;

  AFRAME.registerComponent('ar-model-control', {
    schema: {
      // Longest side of the model, in marker widths (marker width = 1).
      fit: { default: 1 },
      // Extra multiplier on top of the fitted scale.
      scale: { default: 1 },
      // Used only if the bounding box cannot be measured; keeps an
      // unmeasurable model small and on-marker instead of 5 units wide.
      fallbackScale: { default: 0.22 },
      // `solid: false` keeps the GLB's own PBR textures. They rendered as
      // magenta on the test device, hence the solid-colour default.
      solid: { default: true },
      color: { type: 'color', default: '#bf9350' },
      orient: { type: 'vec3', default: { x: 0, y: 0, z: 0 } },
      offset: { type: 'vec3', default: { x: 0, y: 0, z: 0.1 } },
      gestures: { default: true },
      placeholderDelay: { default: 6000 },
      minScale: { default: 0.15 },
      maxScale: { default: 6 },
    },

    init() {
      this.base = this.data.fallbackScale * this.data.scale;
      this.factor = 1;
      this.rotX = 0;
      this.rotY = 0;
      this.lastX = 0;
      this.lastY = 0;
      this.startDist = 0;
      this.startFactor = 1;
      this.dragging = false;
      this._retries = 0;

      this._onLoaded = () => this._onModel();
      this._onModelError = () => this._showPlaceholder();
      this.el.addEventListener('model-loaded', this._onLoaded);
      this.el.addEventListener('model-error', this._onModelError);
      if (this.data.gestures) this._bind();
      if (this.el.getObject3D('mesh')) this._onModel();

      // If the GLB never arrives (404, blocked MIME type, dead connection),
      // put a simple bamboo tube on the marker instead of leaving it empty.
      this._placeholderTimer = setTimeout(() => {
        if (!this.el.getObject3D('mesh')) this._showPlaceholder();
      }, this.data.placeholderDelay);
    },

    /** Primitive stand-in so the marker is never blank. Removed if the real
     *  model turns up later. */
    _showPlaceholder() {
      if (this.el.getObject3D('placeholder') || this.el.getObject3D('mesh')) return;
      const fit = this.data.fit;
      const color = new THREE.Color(this.data.color);
      const group = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(fit * 0.1, fit * 0.1, fit, 24),
        new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
      );
      group.add(body);
      const bandMat = new THREE.MeshStandardMaterial({
        color: color.clone().multiplyScalar(0.8),
        roughness: 0.9,
      });
      [-0.3, 0.12].forEach((y) => {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(fit * 0.107, fit * 0.107, fit * 0.03, 24),
          bandMat
        );
        band.position.y = fit * y;
        group.add(band);
      });
      const hole = new THREE.Mesh(
        new THREE.CircleGeometry(fit * 0.035, 20),
        new THREE.MeshBasicMaterial({ color: 0x3a2a16 })
      );
      hole.position.set(0, -fit * 0.12, fit * 0.1);
      group.add(hole);

      this.el.setObject3D('placeholder', group);
      this.base = 1 * this.data.scale; // the group is already in fit units
      this._apply();
      this.el.emit('ar-model-placeholder', null, true);
    },

    _onModel() {
      const mesh = this.el.getObject3D('mesh');
      if (!mesh) {
        if (this._retries++ < 15) setTimeout(() => this._onModel(), 150);
        return;
      }
      clearTimeout(this._placeholderTimer);
      if (this.el.getObject3D('placeholder')) this.el.removeObject3D('placeholder');
      // Solid material avoids magenta PBR texture issues in this three build.
      if (this.data.solid) {
        const solid = new THREE.MeshStandardMaterial({
          color: new THREE.Color(this.data.color),
          roughness: 0.85,
          metalness: 0.0,
        });
        mesh.traverse((o) => {
          if (o.isMesh) o.material = solid;
        });
      }
      this._centerAndFit(mesh);
      this._apply();
    },

    /** Move the model's bounding-box centre onto the marker origin and work
     *  out the scale that makes its longest side `fit` marker-widths. */
    _centerAndFit(mesh) {
      mesh.position.set(0, 0, 0);

      // Each geometry box, expressed in the entity's own space by chaining
      // the LOCAL matrices from the mesh up to (and including) the model
      // root. World matrices are deliberately not used: when the GLB
      // finishes loading before the marker has been tracked, MindAR's
      // target matrix is not a real pose yet, and going through its
      // inverse gave a garbage box — the model then kept the small fallback
      // scale, off-centre, while the anatomy labels pointed at where the
      // fitted model should be.
      const box = new THREE.Box3();
      const rel = new THREE.Matrix4();
      mesh.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        if (!o.geometry.boundingBox) return;
        rel.identity();
        for (let n = o; n; n = n === mesh ? null : n.parent) {
          n.updateMatrix();
          rel.premultiply(n.matrix);
        }
        box.union(o.geometry.boundingBox.clone().applyMatrix4(rel));
      });
      if (box.isEmpty()) return; // keep the fallback base scale

      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      if (!Number.isFinite(maxDim) || maxDim <= 0) return;

      mesh.position.copy(center).negate();
      this.base = (this.data.fit / maxDim) * this.data.scale;
    },

    _apply() {
      const obj = this.el.object3D;
      const o0 = this.data.offset;
      obj.position.set(o0.x, o0.y, o0.z);
      const s = this.base * this.factor;
      obj.scale.set(s, s, s);

      const d2r = THREE.MathUtils.degToRad;
      const o = this.data.orient;
      const base = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(d2r(o.x), d2r(o.y), d2r(o.z))
      );
      const gesture = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(d2r(this.rotX), d2r(this.rotY), 0)
      );
      obj.quaternion.copy(base).multiply(gesture);
    },

    resetTransform() {
      this.factor = 1;
      this.rotX = 0;
      this.rotY = 0;
      this._apply();
    },

    /** Button-driven zoom — pinch is not reliable on every phone/browser. */
    zoomBy(step) {
      this.factor = this._clampFactor(this.factor * step);
      this._apply();
    },

    /** Button-driven turn, in degrees around the model's vertical axis. */
    rotateBy(deg) {
      this.rotY += deg;
      this._apply();
    },

    _clampFactor(f) {
      return Math.max(this.data.minScale, Math.min(this.data.maxScale, f));
    },

    _dist(touches) {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    },

    _bind() {
      const scene = this.el.sceneEl;
      const canvas = scene.canvas || scene.renderer?.domElement;
      if (!canvas) {
        // The canvas may not exist yet when this entity initialises; without
        // this retry the drag/pinch listeners would never be attached at all.
        if (!this._waitingForCanvas) {
          this._waitingForCanvas = true;
          const retry = () => {
            this._waitingForCanvas = false;
            this._bind();
          };
          scene.addEventListener('render-target-loaded', retry, { once: true });
          scene.addEventListener('loaded', retry, { once: true });
        }
        return;
      }
      this.canvas = canvas;

      this.onTouchStart = (e) => {
        if (e.touches.length === 1) {
          this.lastX = e.touches[0].clientX;
          this.lastY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
          this.startDist = this._dist(e.touches);
          this.startFactor = this.factor;
        }
      };
      this.onTouchMove = (e) => {
        if (e.touches.length === 1) {
          const t = e.touches[0];
          this.rotY += (t.clientX - this.lastX) * 0.5;
          this.rotX += (t.clientY - this.lastY) * 0.5;
          this.rotX = Math.max(-90, Math.min(90, this.rotX));
          this.lastX = t.clientX;
          this.lastY = t.clientY;
          this._apply();
        } else if (e.touches.length === 2 && this.startDist) {
          const d = this._dist(e.touches);
          this.factor = this._clampFactor(this.startFactor * (d / this.startDist));
          this._apply();
        }
      };
      this.onMouseDown = (e) => {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      };
      this.onMouseMove = (e) => {
        if (!this.dragging) return;
        this.rotY += (e.clientX - this.lastX) * 0.5;
        this.rotX += (e.clientY - this.lastY) * 0.5;
        this.rotX = Math.max(-90, Math.min(90, this.rotX));
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this._apply();
      };
      this.onMouseUp = () => {
        this.dragging = false;
      };
      this.onWheel = (e) => {
        e.preventDefault();
        this.factor = this._clampFactor(this.factor * (e.deltaY < 0 ? 1.1 : 0.9));
        this._apply();
      };

      canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
      canvas.addEventListener('touchmove', this.onTouchMove, { passive: true });
      canvas.addEventListener('mousedown', this.onMouseDown);
      window.addEventListener('mousemove', this.onMouseMove);
      window.addEventListener('mouseup', this.onMouseUp);
      canvas.addEventListener('wheel', this.onWheel, { passive: false });
    },

    remove() {
      clearTimeout(this._placeholderTimer);
      this.el.removeEventListener('model-loaded', this._onLoaded);
      this.el.removeEventListener('model-error', this._onModelError);
      const c = this.canvas;
      if (!c) return;
      c.removeEventListener('touchstart', this.onTouchStart);
      c.removeEventListener('touchmove', this.onTouchMove);
      c.removeEventListener('mousedown', this.onMouseDown);
      window.removeEventListener('mousemove', this.onMouseMove);
      window.removeEventListener('mouseup', this.onMouseUp);
      c.removeEventListener('wheel', this.onWheel);
    },
  });
}

/**
 * `resonance-infographic`: the "Prinsip Resonansi pada Bambu" picture as a
 * square plane on the marker, with its moving parts (breath, standing wave,
 * sound arcs — see wave/resonanceAnimation.js) on a transparent canvas
 * texture just in front of it.
 *
 * Only the overlay is redrawn, at `fps`, and only while the marker is being
 * tracked (MindAR hides the target entity when it is lost), so an idle
 * marker costs nothing.
 */
function registerResonanceInfographic(AFRAME) {
  const THREE = AFRAME.THREE;

  const srgb = (tex) => {
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  };

  AFRAME.registerComponent('resonance-infographic', {
    schema: {
      src: { type: 'string' },
      // Plane width in marker widths (the marker is 1 unit wide).
      width: { default: 1 },
      fps: { default: 30 },
      // Overlay canvas resolution; smaller = cheaper texture uploads.
      overlaySize: { default: 1024 },
      speed: { default: 1 },
    },

    init() {
      const { width, overlaySize, src } = this.data;
      this.group = new THREE.Group();
      this.geometry = new THREE.PlaneGeometry(width, width);

      // Transparent PNG: only the drawing covers the marker, no backdrop. Kept
      // invisible until the texture loads so no blank square flashes first.
      this.baseMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const base = new THREE.Mesh(this.geometry, this.baseMaterial);
      this.group.add(base);
      if (src) {
        new THREE.TextureLoader().load(src, (tex) => {
          if (!this.baseMaterial) return; // removed while loading
          this.baseMaterial.map = srgb(tex);
          this.baseMaterial.opacity = 1;
          this.baseMaterial.needsUpdate = true;
        });
      }

      this.canvas = document.createElement('canvas');
      this.canvas.width = this.canvas.height = overlaySize;
      this.ctx = this.canvas.getContext('2d');
      this.overlayTexture = srgb(new THREE.CanvasTexture(this.canvas));
      this.overlayMaterial = new THREE.MeshBasicMaterial({
        map: this.overlayTexture,
        transparent: true,
        depthWrite: false,
      });
      const overlay = new THREE.Mesh(this.geometry, this.overlayMaterial);
      overlay.position.z = 0.003; // just in front of the picture
      overlay.renderOrder = 1;
      this.group.add(overlay);

      this.el.setObject3D('mesh', this.group);
      this.lastDraw = -Infinity;
      this._draw(0);
    },

    _tracked() {
      for (let o = this.el.object3D; o; o = o.parent) if (!o.visible) return false;
      return true;
    },

    _draw(timeMs) {
      drawResonance(this.ctx, timeMs / 1000, this.canvas.width, { speed: this.data.speed });
      this.overlayTexture.needsUpdate = true;
    },

    tick(time) {
      if (time - this.lastDraw < 1000 / this.data.fps) return;
      if (!this._tracked()) return;
      this.lastDraw = time;
      this._draw(time);
    },

    remove() {
      this.el.removeObject3D('mesh');
      this.geometry.dispose();
      this.baseMaterial.map?.dispose();
      this.baseMaterial.dispose();
      this.overlayTexture.dispose();
      this.overlayMaterial.dispose();
      this.baseMaterial = null;
    },
  });
}

/**
 * `ar-part-label`: one anatomy label beside the 3D model, like a textbook
 * diagram. Put it on an entity (positioned where the label should sit,
 * relative to the marker) next to the `ar-model-control` model, with the
 * label's plate + text as children.
 *
 *   - The whole label always turns to face the camera, so the text stays
 *     readable from any angle.
 *   - A leader line runs from the plate's edge to `anchor`, a point on the
 *     model, ending in a dot. The anchor is given in the model's fitted
 *     space (marker widths, before the model is turned), so the line keeps
 *     pointing at the right spot while the user rotates or zooms the model.
 *   - With `normal` set, line and dot fade when that spot faces away from
 *     the camera (e.g. the blow hole once the tube is turned round).
 *   - Hidden until the model (or its placeholder) is there.
 */
function registerPartLabel(AFRAME) {
  const THREE = AFRAME.THREE;
  const UP = new THREE.Vector3(0, 1, 0);

  AFRAME.registerComponent('ar-part-label', {
    schema: {
      anchor: { type: 'vec3' },
      normal: { type: 'vec3', default: { x: 0, y: 0, z: 0 } },
      // Plate width, so the line starts at the plate's edge, not its middle.
      width: { default: 0.4 },
      color: { type: 'color', default: '#1c1917' },
      lineRadius: { default: 0.006 },
      dotRadius: { default: 0.016 },
      // Radius (fitted model units) of a dark disc drawn ON the model at the
      // anchor, facing `normal`; 0 = none. Used for the blow hole, which the
      // solid-colour material otherwise paints the same colour as the wall.
      mark: { default: 0 },
    },

    init() {
      const c = new THREE.Color(this.data.color);
      // Drawn over everything: a line hidden inside the bamboo is no help.
      const mat = (color) =>
        new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false });
      this.lineMat = mat(c);
      this.dotMat = mat(c);
      this.ringMat = mat(new THREE.Color('#ffffff'));

      this.line = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), this.lineMat);
      this.ring = new THREE.Mesh(new THREE.CircleGeometry(this.data.dotRadius * 1.6, 20), this.ringMat);
      this.dot = new THREE.Mesh(new THREE.CircleGeometry(this.data.dotRadius, 20), this.dotMat);
      this.line.renderOrder = 10;
      this.ring.renderOrder = 11;
      this.dot.renderOrder = 12;
      this.leader = new THREE.Group();
      this.leader.add(this.line, this.ring, this.dot);
      this.el.setObject3D('leader', this.leader);

      if (this.data.mark > 0) {
        this.markMat = new THREE.MeshBasicMaterial({ color: '#2a1a0c' });
        this.markMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 24), this.markMat);
      }

      this.v = {
        anchor: new THREE.Vector3(),
        start: new THREE.Vector3(),
        cam: new THREE.Vector3(),
        normal: new THREE.Vector3(),
        dir: new THREE.Vector3(),
        q: new THREE.Quaternion(),
        pq: new THREE.Quaternion(),
      };
      this.el.object3D.visible = false;
    },

    _model() {
      if (!this.modelEl || !this.modelEl.isConnected) {
        this.modelEl = this.el.parentEl?.querySelector('[ar-model-control]') || null;
      }
      return this.modelEl;
    },

    tick() {
      const modelEl = this._model();
      const ctrl = modelEl?.components?.['ar-model-control'];
      const ready =
        ctrl && (modelEl.getObject3D('mesh') || modelEl.getObject3D('placeholder'));
      const obj = this.el.object3D;
      obj.visible = Boolean(ready);
      if (!ready) return;
      if (
        this.markMesh &&
        (this.markMesh.parent !== modelEl.object3D || this._markBase !== ctrl.base)
      ) {
        this._placeMark(modelEl, ctrl);
      }
      const camera = this.el.sceneEl.camera;
      if (!camera) return;
      const { anchor, start, cam, normal, dir, q, pq } = this.v;

      // 1. Face the camera: world rotation = camera's world rotation.
      obj.parent.getWorldQuaternion(pq).invert();
      camera.getWorldQuaternion(q);
      obj.quaternion.copy(pq.multiply(q));
      obj.updateMatrixWorld(true);

      // 2. Anchor: fitted model space -> the model entity's local space
      //    (its scale is base * zoom) -> world -> this label's space.
      const a = this.data.anchor;
      anchor.set(a.x, a.y, a.z).divideScalar(ctrl.base || 1);
      modelEl.object3D.localToWorld(anchor);
      camera.getWorldPosition(cam);
      let facing = 1;
      const n = this.data.normal;
      if (n.x || n.y || n.z) {
        modelEl.object3D.getWorldQuaternion(q);
        normal.set(n.x, n.y, n.z).applyQuaternion(q);
        facing = normal.dot(dir.subVectors(cam, anchor)) >= 0 ? 1 : 0.25;
      }
      obj.worldToLocal(anchor);

      // 3. Line from the plate edge nearest the anchor to the anchor.
      const half = this.data.width / 2;
      start.set(anchor.x < 0 ? -half : half, 0, 0);
      dir.subVectors(anchor, start);
      const len = dir.length();
      this.line.position.copy(start).addScaledVector(dir, 0.5);
      this.line.quaternion.setFromUnitVectors(UP, dir.normalize());
      this.line.scale.set(this.data.lineRadius, len, this.data.lineRadius);
      this.ring.position.copy(anchor);
      this.dot.position.copy(anchor);
      this.lineMat.opacity = this.dotMat.opacity = this.ringMat.opacity = facing;
    },

    /** The dark disc lives in the model's own space, so it turns and zooms
     *  with the model. Re-placed if the fitted scale changes (GLB replacing
     *  the placeholder). */
    _placeMark(modelEl, ctrl) {
      const base = ctrl.base || 1;
      const { anchor: a, normal: n, mark } = this.data;
      const m = this.markMesh;
      const nrm = new THREE.Vector3(n.x, n.y, n.z);
      if (nrm.lengthSq() === 0) nrm.set(0, 0, 1);
      nrm.normalize();
      // Lifted a hair off the curved wall so it is not swallowed by it.
      m.position.set(a.x, a.y, a.z).addScaledVector(nrm, 0.004).divideScalar(base);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
      m.scale.setScalar(mark / base);
      this._markBase = base;
      modelEl.object3D.add(m);
    },

    remove() {
      if (this.markMesh) {
        this.markMesh.parent?.remove(this.markMesh);
        this.markMesh.geometry.dispose();
        this.markMat.dispose();
      }
      this.el.removeObject3D('leader');
      this.line.geometry.dispose();
      this.ring.geometry.dispose();
      this.dot.geometry.dispose();
      this.lineMat.dispose();
      this.dotMat.dispose();
      this.ringMat.dispose();
    },
  });
}

/** `ar-face-camera`: keeps an entity (e.g. a title plate) turned towards the
 *  camera, whatever angle the marker is seen from. */
function registerFaceCamera(AFRAME) {
  const THREE = AFRAME.THREE;
  const pq = new THREE.Quaternion();
  const cq = new THREE.Quaternion();
  AFRAME.registerComponent('ar-face-camera', {
    tick() {
      const camera = this.el.sceneEl.camera;
      const obj = this.el.object3D;
      if (!camera || !obj.parent) return;
      obj.parent.getWorldQuaternion(pq).invert();
      camera.getWorldQuaternion(cq);
      obj.quaternion.copy(pq.multiply(cq));
    },
  });
}

/**
 * `ar-camera-tint`: keeps a plane's colour equal to what the camera shows of
 * the printed card around it, so a patch covering part of the card (the
 * gelombang card's bamboo photo) blends into the paper instead of showing as
 * a bright box. A fixed colour cannot do this: the same paper looks white,
 * grey or yellow depending on the room's light and the phone's exposure.
 *
 * `samples` are points of plain paper on the card, in target-local units
 * (x y pairs, marker = 1 unit wide, origin at the card centre). A few times a
 * second they are projected to the screen, read from the camera video, and
 * averaged; the plane's colour eases toward that average.
 */
function registerCameraTint(AFRAME) {
  const THREE = AFRAME.THREE;

  AFRAME.registerComponent('ar-camera-tint', {
    schema: {
      samples: { type: 'array', default: [] },
      interval: { default: 200 },
    },

    init() {
      this.last = -Infinity;
      this.color = null; // current [r, g, b] 0..255, null until first sample
      this.canvas = document.createElement('canvas');
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      this.v = new THREE.Vector3();
    },

    _points() {
      const n = this.data.samples.map(Number);
      const out = [];
      for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]]);
      return out;
    },

    _video() {
      const sys = this.el.sceneEl.systems['mindar-image-system'];
      const v = sys?.video || this.el.sceneEl.parentElement?.querySelector('video');
      return v && v.readyState >= 2 && v.videoWidth ? v : null;
    },

    tick(time) {
      if (time - this.last < this.data.interval) return;
      this.last = time;
      for (let o = this.el.object3D; o; o = o.parent) if (!o.visible) return;

      const video = this._video();
      const cam = this.el.sceneEl.camera;
      const target = this.el.object3D.parent;
      const mesh = this.el.getObject3D('mesh');
      if (!video || !cam || !target || !mesh) return;

      // Downscaled copy of the current camera frame to read pixels from.
      const W = 480;
      const H = Math.max(1, Math.round((W * video.videoHeight) / video.videoWidth));
      if (this.canvas.width !== W || this.canvas.height !== H) {
        this.canvas.width = W;
        this.canvas.height = H;
      }
      try {
        this.ctx.drawImage(video, 0, 0, W, H);
      } catch {
        return;
      }

      const canvasRect = this.el.sceneEl.canvas.getBoundingClientRect();
      const videoRect = video.getBoundingClientRect();
      if (!videoRect.width || !videoRect.height) return;

      target.updateMatrixWorld();
      const readings = [];
      for (const [x, y] of this._points()) {
        this.v.set(x, y, 0);
        target.localToWorld(this.v);
        this.v.project(cam);
        if (this.v.z > 1 || Math.abs(this.v.x) > 1 || Math.abs(this.v.y) > 1) continue;
        // NDC → page pixels → position in the (cover-fitted) video element.
        const sx = canvasRect.left + ((this.v.x + 1) / 2) * canvasRect.width;
        const sy = canvasRect.top + ((1 - this.v.y) / 2) * canvasRect.height;
        const px = Math.round(((sx - videoRect.left) / videoRect.width) * W);
        const py = Math.round(((sy - videoRect.top) / videoRect.height) * H);
        if (px < 1 || py < 1 || px >= W - 1 || py >= H - 1) continue;
        const d = this.ctx.getImageData(px - 1, py - 1, 3, 3).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) {
          r += d[i];
          g += d[i + 1];
          b += d[i + 2];
        }
        const n = d.length / 4;
        readings.push([r / n, g / n, b / n]);
      }
      if (!readings.length) return;
      // Median by brightness: a spot that lands on print, a shadow or a
      // glare (tracking is never pixel-exact) does not pull the colour off.
      readings.sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
      const next = readings[readings.length >> 1];
      // Ease toward the new reading so the patch does not flicker with noise.
      this.color = this.color
        ? this.color.map((c, i) => c + (next[i] - c) * 0.4)
        : next;
      const [cr, cg, cb] = this.color;
      if (THREE.SRGBColorSpace) mesh.material.color.setRGB(cr / 255, cg / 255, cb / 255, THREE.SRGBColorSpace);
      else mesh.material.color.setRGB(cr / 255, cg / 255, cb / 255);
    },
  });
}
