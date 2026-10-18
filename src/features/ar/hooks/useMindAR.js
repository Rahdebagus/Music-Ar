import { useCallback, useEffect, useRef, useState } from 'react';
import { ensureMindAR } from '../services/scriptLoader.js';
import { registerARComponents } from '../services/arComponents.js';
import {
  TARGETS_MIND_PATH,
  getTargetConfig,
  getTargetCount,
} from '../services/targetRegistry.js';
import { assetUrl } from '@/utils/media.js';
import { canRunAR, isSecureContextForCamera } from '@/utils/device.js';

/**
 * Orchestrates the MindAR + A-Frame lifecycle for the AR page.
 *
 * Responsibilities:
 *  - lazy-load A-Frame + MindAR (only on user gesture)
 *  - verify targets.mind exists before touching the camera
 *  - start the MindAR system and wire camera + target events
 *  - expose the active target (index + instrument + mode)
 *  - fully clean up on exit/unmount: stop the system, stop the camera
 *    stream, and let callers pause their own media
 *
 * The <a-scene> is only rendered once `sceneMounted` is true, so the camera
 * is never initialized before the user asks for it.
 */
/**
 * How many targets a compiled .mind holds, read from its msgpack header
 * ("dataList" followed by the array marker). Returns null if the shape is
 * unexpected — the caller then just skips the check.
 */
function countMindTargets(bytes) {
  const needle = [0x64, 0x61, 0x74, 0x61, 0x4c, 0x69, 0x73, 0x74]; // "dataList"
  const limit = Math.min(bytes.length - needle.length - 3, 128);
  for (let i = 0; i < limit; i++) {
    let hit = true;
    for (let j = 0; j < needle.length; j++) {
      if (bytes[i + j] !== needle[j]) {
        hit = false;
        break;
      }
    }
    if (!hit) continue;
    const marker = bytes[i + needle.length];
    if (marker >= 0x90 && marker <= 0x9f) return marker - 0x90; // fixarray
    if (marker === 0xdc) return (bytes[i + needle.length + 1] << 8) | bytes[i + needle.length + 2];
    return null;
  }
  return null;
}

export function useMindAR({ onTargetFound, onTargetLost, onCameraReady } = {}) {
  const sceneRef = useRef(null);
  const startedRef = useRef(false);
  const listenersRef = useRef([]);

  const [status, setStatus] = useState('idle'); // idle|checking|starting|scanning|error|stopped
  const [errorType, setErrorType] = useState(null); // unsupported|no-mind|stale-mind|camera|load
  const [mindTargetCount, setMindTargetCount] = useState(null);
  const [sceneMounted, setSceneMounted] = useState(false);
  const [activeTargetIndex, setActiveTargetIndex] = useState(null);

  // Keep latest callbacks without retriggering the start effect.
  const cbRef = useRef({});
  cbRef.current = { onTargetFound, onTargetLost, onCameraReady };

  const getSystem = useCallback(() => {
    const scene = sceneRef.current;
    return scene?.systems?.['mindar-image-system'] || null;
  }, []);

  /** Stop everything MindAR/camera-related. Safe to call multiple times. */
  const teardown = useCallback(() => {
    const scene = sceneRef.current;
    const system = getSystem();
    try {
      system?.stop?.();
    } catch {
      /* ignore */
    }
    // Belt-and-suspenders: stop any camera track MindAR may still hold.
    try {
      const stream = system?.video?.srcObject;
      stream?.getTracks?.().forEach((t) => t.stop());
    } catch {
      /* ignore */
    }
    // Remove target listeners.
    listenersRef.current.forEach(({ el, type, fn }) =>
      el.removeEventListener(type, fn)
    );
    listenersRef.current = [];
    if (scene) {
      scene.removeEventListener('arReady', scene.__arReady);
      scene.removeEventListener('arError', scene.__arError);
    }
    startedRef.current = false;
  }, [getSystem]);

  /** User gesture entry point: check support, verify .mind, mount scene. */
  const requestStart = useCallback(async () => {
    setErrorType(null);

    if (!canRunAR() || !isSecureContextForCamera()) {
      setErrorType('unsupported');
      setStatus('error');
      return;
    }

    setStatus('checking');
    // Verify the compiled target file is present, binary, and holds every
    // marker this build expects. A server still serving an older
    // targets.mind detects nothing at all, which is impossible to tell apart
    // from "bad lighting" on the device — so say it out loud instead.
    try {
      const res = await fetch(assetUrl(TARGETS_MIND_PATH), { cache: 'no-store' });
      const type = res.headers.get('content-type') || '';
      if (!res.ok || type.includes('text/html')) {
        setErrorType('no-mind');
        setStatus('error');
        return;
      }
      if (res.body?.getReader) {
        // Only the first chunk is needed for the header; drop the rest so
        // the file isn't downloaded twice (MindAR fetches it itself).
        const reader = res.body.getReader();
        const { value } = await reader.read();
        reader.cancel().catch(() => {});
        const count = value ? countMindTargets(value) : null;
        if (count != null && count < getTargetCount()) {
          setMindTargetCount(count);
          setErrorType('stale-mind');
          setStatus('error');
          return;
        }
      }
    } catch {
      setErrorType('no-mind');
      setStatus('error');
      return;
    }

    try {
      await ensureMindAR();
      registerARComponents(); // custom components must exist before the scene mounts
    } catch {
      setErrorType('load');
      setStatus('error');
      return;
    }

    setStatus('starting');
    setSceneMounted(true); // triggers the start effect below once <a-scene> mounts
  }, []);

  const stop = useCallback(() => {
    teardown();
    setSceneMounted(false);
    setActiveTargetIndex(null);
    setStatus('idle');
  }, [teardown]);

  const reset = useCallback(() => {
    setActiveTargetIndex(null);
    cbRef.current.onTargetLost?.();
  }, []);

  // Start the MindAR system once the scene element is in the DOM & loaded.
  useEffect(() => {
    if (!sceneMounted || startedRef.current) return;
    const scene = sceneRef.current;
    if (!scene) return;

    let cancelled = false;

    const wireAndStart = () => {
      if (cancelled || startedRef.current) return;
      startedRef.current = true;

      // Camera ready / error events from MindAR.
      const onReady = () => {
        if (cancelled) return;
        setStatus('scanning');
        cbRef.current.onCameraReady?.();
      };
      const onErr = () => {
        if (cancelled) return;
        setErrorType('camera');
        setStatus('error');
      };
      scene.__arReady = onReady;
      scene.__arError = onErr;
      scene.addEventListener('arReady', onReady);
      scene.addEventListener('arError', onErr);

      // Per-target found/lost listeners.
      const targetEls = scene.querySelectorAll('[data-target-index]');
      targetEls.forEach((el) => {
        const index = Number(el.getAttribute('data-target-index'));
        const foundFn = () => {
          setActiveTargetIndex(index);
          cbRef.current.onTargetFound?.(index, getTargetConfig(index));
        };
        const lostFn = () => {
          setActiveTargetIndex((cur) => (cur === index ? null : cur));
          cbRef.current.onTargetLost?.(index, getTargetConfig(index));
        };
        el.addEventListener('targetFound', foundFn);
        el.addEventListener('targetLost', lostFn);
        listenersRef.current.push(
          { el, type: 'targetFound', fn: foundFn },
          { el, type: 'targetLost', fn: lostFn }
        );
      });

      // Kick off the MindAR engine (opens the camera).
      try {
        const system = scene.systems?.['mindar-image-system'];
        const maybe = system?.start?.();
        if (maybe && typeof maybe.catch === 'function') {
          maybe.catch(() => onErr());
        }
      } catch {
        onErr();
      }
    };

    if (scene.hasLoaded) {
      wireAndStart();
    } else {
      scene.addEventListener('loaded', wireAndStart, { once: true });
    }

    return () => {
      cancelled = true;
      scene.removeEventListener('loaded', wireAndStart);
    };
  }, [sceneMounted]);

  // Final safety net: tear down on unmount.
  useEffect(() => teardown, [teardown]);

  return {
    sceneRef,
    status,
    errorType,
    mindTargetCount,
    sceneMounted,
    activeTargetIndex,
    activeTarget: activeTargetIndex == null
      ? null
      : { index: activeTargetIndex, ...getTargetConfig(activeTargetIndex) },
    requestStart,
    stop,
    reset,
  };
}
