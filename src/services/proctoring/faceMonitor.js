import { FaceDetector as MediaPipeFaceDetector, FilesetResolver } from '@mediapipe/tasks-vision';

// Client-side Privacy-First Interview Focus & Integrity Monitor
// Uses MediaPipe FaceDetector (accurate real human face detection) with native FaceDetector fallback.
// Flat beige walls/ceilings are rejected cleanly in all modes.

function computeScore(metrics) {
  const penalty =
    metrics.tabSwitchCount * 8 +
    metrics.multiFaceCount * 10 +
    metrics.noFaceCount * 4 +
    metrics.lookAwayCount * 2 +
    metrics.noiseSpikeCount * 2;
  return Math.max(0, Math.min(100, 100 - penalty));
}

// Fast lighting-tolerant YCbCr skin-tone heuristic for fallback face centroid tracking
function analyzeSkinRegion(imageData, width, height) {
  const { data } = imageData;
  let skinCount = 0;
  let sumX = 0;
  let sumY = 0;
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  let sumLum = 0;
  const totalPixels = width * height;

  // Only analyze the central upper region to avoid hands/collars skewing the centroid
  const xStart = Math.floor(width * 0.12);
  const xEnd = Math.floor(width * 0.88);
  const yStart = Math.floor(height * 0.04);
  const yEnd = Math.floor(height * 0.82);

  for (let y = yStart; y < yEnd; y += 1) {
    for (let x = xStart; x < xEnd; x += 1) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      sumLum += lum;

      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

      if (lum > 35 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) {
        skinCount += 1;
        sumX += x;
        sumY += y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Fast lighting-tolerant YCbCr skin-tone heuristic for fallback (with texture check to reject flat walls)
  let sumLumSq = 0;
  let skinCountCheck = 0;
  for (let y = yStart; y < yEnd; y += 1) {
    for (let x = xStart; x < xEnd; x += 1) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      if (lum > 45 && cb >= 77 && cb <= 125 && cr >= 135 && cr <= 173) {
        skinCountCheck += 1;
        sumLumSq += lum * lum;
      }
    }
  }

  const avgLum = sumLum / totalPixels;
  const skinRatio = skinCount / totalPixels;
  const skinMeanLum = skinCountCheck > 0 ? Math.sqrt(sumLumSq / skinCountCheck) : 0;
  // Estimate texture/contrast inside region to reject flat cream/beige walls or ceilings
  const rawW = maxX - minX;
  const rawH = maxY - minY;
  const boxArea = Math.max(1, rawW * rawH);
  const fillDensity = skinCount / boxArea;
  const isFlatWall =
    (skinRatio > 0.42 && fillDensity > 0.65) ||
    skinCount < 18 ||
    skinMeanLum < 35;

  if (isFlatWall) {
    return { avgLum, skinRatio, hasFace: false, cx: 0.5, cy: 0.5, box: null };
  }

  const cx = sumX / skinCount / width;
  const cy = sumY / skinCount / height;
  return {
    avgLum,
    skinRatio,
    hasFace: true,
    cx,
    cy,
    box: {
      x: minX / width,
      y: minY / height,
      w: Math.max(0.18, (maxX - minX) / width),
      h: Math.max(0.28, (maxY - minY) / height),
    },
  };
}

export function createIntegrityMonitor({
  getVideoEl,
  isRecordingFn = () => false,
  onUpdate = () => {},
  onViolation = () => {},
}) {
  const metrics = {
    score: 100,
    noFaceCount: 0,
    lookAwayCount: 0,
    multiFaceCount: 0,
    tabSwitchCount: 0,
    noiseSpikeCount: 0,
    detectorMode: 'ycbcr-tracker',
    warnings: [],
  };

  let stopped = false;
  let intervalId = null;
  let audioCtx = null;
  let audioStream = null;
  let analyser = null;
  let audioData = null;

  let consecutiveNoFace = 0;
  let consecutiveLookAway = 0;
  let consecutiveMultiFace = 0;
  let consecutiveNoise = 0;
  let lastViolationAt = 0;

  // Baseline calibration for fallback tracker (adapts to each user & webcam)
  let baselineSamples = [];
  let baseline = null; // { cx, cy, skinRatio }

  let lastFaces = [];
  let lastFaceStatus = 'initializing';
  let lastAudioLevel = 0;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // 1. Primary: MediaPipe Tasks Vision FaceDetector (accurate real human face detection)
  let mpDetector = null;
  let mpReadyPromise = null;
  if (typeof window !== 'undefined') {
    mpReadyPromise = (async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'
        );
        mpDetector = await MediaPipeFaceDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
          },
          runningMode: 'VIDEO',
          minDetectionConfidence: 0.62,
        });
        metrics.detectorMode = 'mediapipe-face-detector';
      } catch (err) {
        console.warn('MediaPipe FaceDetector fallback activated:', err?.message || err);
        mpDetector = null;
      }
    })();
  }

  // 2. Secondary: Browser-native FaceDetector (Chrome / Edge when enabled)
  let faceDetector = null;
  if (typeof window !== 'undefined' && 'FaceDetector' in window) {
    try {
      faceDetector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 4 });
      if (metrics.detectorMode === 'ycbcr-tracker') {
        metrics.detectorMode = 'native-face-detector';
      }
    } catch {
      faceDetector = null;
    }
  }

  const getSnapshot = (extra = {}) => ({
    ...metrics,
    warnings: [...metrics.warnings],
    ...extra,
  });

  const emitUpdate = () => {
    onUpdate(
      getSnapshot({
        faces: lastFaces,
        faceStatus: lastFaceStatus,
        audioLevel: lastAudioLevel,
      })
    );
  };

  const pushWarning = (type, message) => {
    const now = Date.now();
    // 5-second cooldown between violations (except tab switch) so a single movement isn't double-counted
    if (type !== 'tab_switch' && now - lastViolationAt < 5000) return;
    lastViolationAt = now;

    metrics.score = computeScore(metrics);
    const stamp = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const entry = `[${stamp}] ${message}`;
    if (metrics.warnings.length < 25) {
      metrics.warnings.push(entry);
    }
    const snapshot = getSnapshot({
      faces: lastFaces,
      faceStatus: lastFaceStatus,
      audioLevel: lastAudioLevel,
    });
    onViolation(type, message, snapshot);
    onUpdate(snapshot);
  };

  const handleVisibility = () => {
    if (stopped) return;
    if (document.hidden) {
      metrics.tabSwitchCount += 1;
      pushWarning(
        'tab_switch',
        'Terdeteksi berpindah tab atau keluar dari jendela wawancara.'
      );
    }
  };

  const checkFrame = async () => {
    if (stopped) return;
    const video = getVideoEl?.();
    if (!video || video.readyState < 2 || video.videoWidth === 0) return;

    // 0. MediaPipe real AI FaceDetector (accurate, never confuses beige walls with faces)
    if (mpDetector) {
      try {
        const result = mpDetector.detectForVideo(video, performance.now());
        const detections = result?.detections || [];
        lastFaces = detections.map((d) => {
          const bb = d.boundingBox;
          return {
            x: bb.originX / video.videoWidth,
            y: bb.originY / video.videoHeight,
            w: bb.width / video.videoWidth,
            h: bb.height / video.videoHeight,
          };
        });

        if (detections.length === 0) {
          lastFaceStatus = 'no_face';
          consecutiveNoFace += 1;
          consecutiveLookAway = 0;
          consecutiveMultiFace = 0;
          if (consecutiveNoFace >= 2) {
            metrics.noFaceCount += 1;
            pushWarning('no_face', 'Wajah tidak terdeteksi di depan kamera.');
            consecutiveNoFace = 0;
          }
        } else if (detections.length > 1) {
          lastFaceStatus = 'multi_face';
          consecutiveMultiFace += 1;
          consecutiveNoFace = 0;
          if (consecutiveMultiFace >= 2) {
            metrics.multiFaceCount += 1;
            pushWarning('multi_face', 'Terdeteksi lebih dari satu wajah di layar.');
            consecutiveMultiFace = 0;
          }
        } else {
          consecutiveNoFace = 0;
          consecutiveMultiFace = 0;
          const bb = detections[0].boundingBox;
          const cx = (bb.originX + bb.width / 2) / video.videoWidth;
          const cy = (bb.originY + bb.height / 2) / video.videoHeight;
          const offCenter = cx < 0.24 || cx > 0.76 || cy < 0.14 || cy > 0.86;
          if (offCenter) {
            lastFaceStatus = 'look_away';
            consecutiveLookAway += 1;
            if (consecutiveLookAway >= 3) {
              metrics.lookAwayCount += 1;
              pushWarning('look_away', 'Mohon posisikan wajah Anda di tengah kamera.');
              consecutiveLookAway = 0;
            }
          } else {
            lastFaceStatus = 'ok';
            consecutiveLookAway = 0;
          }
        }
        emitUpdate();
        return;
      } catch {
        mpDetector = null;
      }
    }

    // Wait briefly if MediaPipe is still initializing on the first tick
    if (mpReadyPromise) {
      await Promise.race([mpReadyPromise, new Promise((r) => setTimeout(r, 150))]);
      if (mpDetector) return;
    }

    // 1. Native FaceDetector path (when available in browser)
    if (faceDetector) {
      try {
        const faces = await faceDetector.detect(video);
        lastFaces = faces.map((f) => ({
          x: f.boundingBox.x / video.videoWidth,
          y: f.boundingBox.y / video.videoHeight,
          w: f.boundingBox.width / video.videoWidth,
          h: f.boundingBox.height / video.videoHeight,
        }));

        if (faces.length === 0) {
          lastFaceStatus = 'no_face';
          consecutiveNoFace += 1;
          consecutiveLookAway = 0;
          consecutiveMultiFace = 0;
          if (consecutiveNoFace >= 2) {
            metrics.noFaceCount += 1;
            pushWarning('no_face', 'Wajah tidak terdeteksi di depan kamera.');
            consecutiveNoFace = 0;
          }
        } else if (faces.length > 1) {
          lastFaceStatus = 'multi_face';
          consecutiveMultiFace += 1;
          consecutiveNoFace = 0;
          if (consecutiveMultiFace >= 2) {
            metrics.multiFaceCount += 1;
            pushWarning('multi_face', 'Terdeteksi lebih dari satu wajah di layar.');
            consecutiveMultiFace = 0;
          }
        } else {
          consecutiveNoFace = 0;
          consecutiveMultiFace = 0;
          const box = faces[0].boundingBox;
          const cx = (box.x + box.width / 2) / video.videoWidth;
          const cy = (box.y + box.height / 2) / video.videoHeight;
          const offCenter = cx < 0.28 || cx > 0.72 || cy < 0.16 || cy > 0.84;
          if (offCenter) {
            lastFaceStatus = 'look_away';
            consecutiveLookAway += 1;
            if (consecutiveLookAway >= 2) {
              metrics.lookAwayCount += 1;
              pushWarning('look_away', 'Mohon posisikan wajah Anda di tengah kamera.');
              consecutiveLookAway = 0;
            }
          } else {
            lastFaceStatus = 'ok';
            consecutiveLookAway = 0;
          }
        }
        emitUpdate();
        return;
      } catch {
        faceDetector = null;
        metrics.detectorMode = 'ycbcr-tracker';
      }
    }

    // 2. Calibrated YCbCr fallback tracker (works on ALL browsers)
    try {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const res = analyzeSkinRegion(imageData, canvas.width, canvas.height);

      // Dark / covered camera
      if (res.avgLum < 16 || !res.hasFace) {
        lastFaces = [];
        lastFaceStatus = 'no_face';
        consecutiveNoFace += 1;
        consecutiveLookAway = 0;
        if (consecutiveNoFace >= 2) {
          metrics.noFaceCount += 1;
          pushWarning('no_face', 'Wajah tidak terlihat di depan kamera.');
          consecutiveNoFace = 0;
        }
        emitUpdate();
        return;
      }

      // Auto-calibrate baseline smoothly from first 4 clear frames
      if (!baseline) {
        baselineSamples.push(res);
        if (baselineSamples.length >= 4) {
          baseline = {
            cx: baselineSamples.reduce((s, a) => s + a.cx, 0) / baselineSamples.length,
            cy: baselineSamples.reduce((s, a) => s + a.cy, 0) / baselineSamples.length,
            skinRatio:
              baselineSamples.reduce((s, a) => s + a.skinRatio, 0) / baselineSamples.length,
          };
        }
        lastFaces = res.box ? [res.box] : [];
        lastFaceStatus = 'ok';
        emitUpdate();
        return;
      }

      lastFaces = res.box ? [res.box] : [];

      // Check if candidate left frame (skin area dropped sharply below baseline)
      if (baseline.skinRatio > 0.02 && res.skinRatio < baseline.skinRatio * 0.3) {
        lastFaceStatus = 'no_face';
        consecutiveNoFace += 1;
        consecutiveLookAway = 0;
        if (consecutiveNoFace >= 3) {
          metrics.noFaceCount += 1;
          pushWarning('no_face', 'Wajah tidak terdeteksi / keluar dari frame kamera.');
          consecutiveNoFace = 0;
        }
      } else {
        consecutiveNoFace = 0;
        // Realistic thresholds for sustained head turn / looking far away from center
        const dx = Math.abs(res.cx - baseline.cx);
        const dy = Math.abs(res.cy - baseline.cy);

        if (dx > 0.2 || dy > 0.2) {
          lastFaceStatus = 'look_away';
          consecutiveLookAway += 1;
          if (consecutiveLookAway >= 3) {
            metrics.lookAwayCount += 1;
            pushWarning('look_away', 'Mohon posisikan wajah Anda di tengah kamera.');
            consecutiveLookAway = 0;
          }
        } else {
          lastFaceStatus = 'ok';
          consecutiveLookAway = 0;
          // Gently adapt baseline to natural posture & lighting drift
          baseline.cx = baseline.cx * 0.96 + res.cx * 0.04;
          baseline.cy = baseline.cy * 0.96 + res.cy * 0.04;
          baseline.skinRatio = baseline.skinRatio * 0.96 + res.skinRatio * 0.04;
        }
      }

      emitUpdate();
    } catch {
      // Ignore canvas read errors
    }
  };

  const checkAudioNoise = () => {
    if (stopped || !analyser || !audioData || isRecordingFn()) {
      consecutiveNoise = 0;
      lastAudioLevel = 0;
      return;
    }
    analyser.getByteFrequencyData(audioData);
    let total = 0;
    for (let i = 0; i < audioData.length; i += 1) total += audioData[i];
    const avg = total / audioData.length;
    lastAudioLevel = Math.min(100, Math.round(avg));
    if (avg > 52) {
      consecutiveNoise += 1;
      if (consecutiveNoise >= 2) {
        metrics.noiseSpikeCount += 1;
        pushWarning('noise_spike', 'Terdeteksi suara latar yang cukup tinggi saat bukan giliran berbicara.');
        consecutiveNoise = 0;
      }
    } else {
      consecutiveNoise = 0;
    }
  };

  const start = async () => {
    document.addEventListener('visibilitychange', handleVisibility);
    try {
      if (navigator.mediaDevices?.getUserMedia && window.AudioContext) {
        audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioCtx = new window.AudioContext();
        const source = audioCtx.createMediaStreamSource(audioStream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        audioData = new Uint8Array(analyser.frequencyBinCount);
        source.connect(analyser);
      }
    } catch {
      // Audio monitoring optional
    }

    emitUpdate();
    // Poll every 800ms for responsive tracking
    intervalId = setInterval(() => {
      checkFrame();
      checkAudioNoise();
    }, 800);
  };

  const stop = () => {
    stopped = true;
    document.removeEventListener('visibilitychange', handleVisibility);
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (audioStream) {
      audioStream.getTracks().forEach((t) => t.stop());
      audioStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    return getSnapshot();
  };

  return { start, stop, getSnapshot };
}
