import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';

// B-format AmbiX ONLY: ACN channel order, SN3D normalization.
// Full-sphere orders 1/2/3: 4 / 9 / 16 channels.
// Requires Omnitone global, loaded before this module in index_ambix_hoa.html.
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ';
scene.add(camera);
const sphereMaterial = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 128, 128), sphereMaterial));
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const panoUpload = document.getElementById('panoUpload');
const audioUpload = document.getElementById('audioUpload');
const status = document.getElementById('audioStatus');
const volumeSlider = document.getElementById('volumeSlider');
// const stopButton = document.getElementById('stopAudio');
const playPauseButton = document.getElementById('playPauseAudio');
const restartButton = document.getElementById('restartAudio');
const seekSlider = document.getElementById('audioSeek');
const elapsedLabel = document.getElementById('audioElapsed');
const durationLabel = document.getElementById('audioDuration');
const textureLoader = new THREE.TextureLoader();
let panoVideo = null;
let panoVideoURL = null;
const setStatus = message => { if (status) status.textContent = message; console.info(message); };
const context = new (window.AudioContext || window.webkitAudioContext)();
const masterGain = context.createGain();
masterGain.gain.value = 0.8;
masterGain.connect(context.destination);
let spatializer = null;
let source = null;
let generation = 0;
let audioBuffer = null;
let audioFileName = '';
let audioOrder = 0;
let playbackOffset = 0;
let startedAt = 0;
let isPlaying = false;
let seeking = false;
function formatTime(seconds) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
function currentPosition() {
  if (!audioBuffer) return 0;
  const position = isPlaying ? playbackOffset + context.currentTime - startedAt : playbackOffset;
  return ((position % audioBuffer.duration) + audioBuffer.duration) % audioBuffer.duration;
}
function updateTransport() {
  const loaded = !!audioBuffer;
  if (playPauseButton) {
    playPauseButton.disabled = !loaded;
    playPauseButton.textContent = isPlaying ? 'Pause' : 'Play';
  }
  if (restartButton) restartButton.disabled = !loaded;
  // if (stopButton) stopButton.disabled = !loaded;
  if (seekSlider) {
    seekSlider.disabled = !loaded;
    seekSlider.max = String(audioBuffer?.duration || 1);
    if (!seeking) seekSlider.value = String(currentPosition());
  }
  if (elapsedLabel && !seeking) elapsedLabel.textContent = formatTime(currentPosition());
  if (durationLabel) durationLabel.textContent = formatTime(audioBuffer?.duration || 0);
}
function startAt(offset = playbackOffset) {
  if (!audioBuffer) return;
  stopSource();
  playbackOffset = Math.max(0, offset) % audioBuffer.duration;
  const nextSource = context.createBufferSource();
  nextSource.buffer = audioBuffer;
  nextSource.loop = true;
  nextSource.connect(spatializer ? spatializer.input : masterGain);
  source = nextSource;
  startedAt = context.currentTime;
  isPlaying = true;
  updateAudioRotation();
  nextSource.start(0, playbackOffset);
  updateTransport();
}
function pausePlayback() {
  if (!isPlaying) return;
  playbackOffset = currentPosition();
  stopSource();
  isPlaying = false;
  setStatus(`Paused: ${audioFileName}`);
  updateTransport();
}

let yaw = 0, pitch = 0, mouseLookEnabled = false;
const sensitivity = 0.002;
const rotation = new THREE.Matrix4();
const inverseRotation = new THREE.Matrix4();

function setVolume(v) {
  const value = THREE.MathUtils.clamp(Number(v) || 0, 0, 1);
  masterGain.gain.setTargetAtTime(value, context.currentTime, 0.015);
  if (volumeSlider) volumeSlider.value = String(value);
}
volumeSlider?.addEventListener('input', e => setVolume(e.target.value));

function stopSource() {
  if (!source) return;
  try { source.stop(); } catch (_) { }
  source.disconnect();
  source = null;
  isPlaying = false;
}
function disposeSpatializer() {
  if (!spatializer) return;
  try { spatializer.output.disconnect(); } catch (_) { }
  // Disconnect renderer input if supported; old renderer can be garbage collected.
  try { spatializer.input.disconnect(); } catch (_) { }
  spatializer = null;
}
function updateAudioRotation() {
  if (!spatializer) return;
  camera.updateMatrixWorld(true);
  rotation.extractRotation(camera.matrixWorld);
  inverseRotation.copy(rotation).invert();
  // Omnitone's matrix setter expects row-major 3x3 values.
  const e = inverseRotation.elements;
  spatializer.setRotationMatrix3([
    e[0], e[4], e[8],
    e[1], e[5], e[9],
    e[2], e[6], e[10]
  ]);
}

async function loadAmbix(file, autoplay = true) {
  if (!file) return;
  const token = ++generation;
  stopSource();
  disposeSpatializer();
  audioBuffer = null;
  playbackOffset = 0;
  audioFileName = '';
  updateTransport();
  setStatus('Decoding WAV…');
  try {
    if (!window.Omnitone) throw new Error('Omnitone library is not loaded.');
    if (autoplay) await context.resume();
    const bytes = await file.arrayBuffer();
    const buffer = await context.decodeAudioData(bytes);
    if (token !== generation) return;
    if (buffer.numberOfChannels === 1) {
      audioBuffer = buffer;
      audioFileName = file.name;
      audioOrder = 0;
      if (autoplay) startAt(0);
      updateTransport();
      setStatus(autoplay
        ? `Playing: ${file.name} — mono audio.`
        : 'Ready. Press Play to listen. This recording is mono.');
      return;
    }
    const orderByChannels = { 4: 1, 9: 2, 16: 3 };
    const order = orderByChannels[buffer.numberOfChannels];
    if (!order) throw new Error(`Got ${buffer.numberOfChannels} channels. Expected AmbiX B-format with 4 (FOA), 9 (2nd order), or 16 (3rd order) channels.`);
    setStatus(`Initializing ${order === 1 ? 'first' : order === 2 ? 'second' : 'third'}-order binaural renderer…`);
    const candidate = order === 1
      ? Omnitone.createFOARenderer(context)
      : Omnitone.createHOARenderer(context, { ambisonicOrder: order });
    try {
      await candidate.initialize();
      if (token !== generation) {
        try { candidate.output.disconnect(); } catch (_) { }
        return;
      }
      spatializer = candidate;
      spatializer.output.connect(masterGain);
      audioBuffer = buffer;
      audioFileName = file.name;
      audioOrder = order;
      playbackOffset = 0;
      if (autoplay) {
        startAt(0);
        setStatus(`Playing: ${file.name} — order ${order}, ${buffer.numberOfChannels} channels (assuming AmbiX ACN/SN3D). Use headphones.`);
      } else {
        updateTransport();
        setStatus('Ready. Press Play to listen. Headphones recommended.');
      }
    } catch (error) {
      try { candidate.output.disconnect(); } catch (_) { }
      throw error;
    }
  } catch (error) {
    if (token !== generation) return;
    stopSource();
    disposeSpatializer();
    audioBuffer = null;
    updateTransport();
    console.error(error);
    setStatus(`Audio error: ${error.message}`);
  }
}
audioUpload?.addEventListener('change', e => loadAmbix(e.target.files?.[0]));
playPauseButton?.addEventListener('click', async () => {
  if (!audioBuffer) return;
  if (isPlaying) return pausePlayback();
  try {
    await context.resume();
    startAt(playbackOffset);
    setStatus(audioOrder
      ? `Playing: ${audioFileName} — order ${audioOrder}, ${audioBuffer.numberOfChannels} channels.`
      : `Playing: ${audioFileName} — mono audio.`);
  } catch (error) { setStatus(`Audio error: ${error.message}`); }
});
restartButton?.addEventListener('click', async () => {
  if (!audioBuffer) return;
  playbackOffset = 0;
  try {
    await context.resume();
    startAt(0);
    setStatus(`Playing from beginning: ${audioFileName}`);
  } catch (error) { setStatus(`Audio error: ${error.message}`); }
});
// stopButton?.addEventListener('click', () => {
//   if (!audioBuffer) return;
//   stopSource();
//   playbackOffset = 0;
//   setStatus(`Stopped: ${audioFileName}. Press Play to start again.`);
//   updateTransport();
// });
seekSlider?.addEventListener('pointerdown', () => { seeking = true; });
seekSlider?.addEventListener('input', e => {
  seeking = true;
  if (elapsedLabel) elapsedLabel.textContent = formatTime(Number(e.target.value));
});
async function commitSeek() {
  if (!audioBuffer || !seekSlider) return;
  const wasPlaying = isPlaying;
  playbackOffset = Math.min(Math.max(0, Number(seekSlider.value)), audioBuffer.duration);
  seeking = false;
  if (wasPlaying) {
    try { await context.resume(); startAt(playbackOffset); }
    catch (error) { setStatus(`Audio error: ${error.message}`); }
  }
  updateTransport();
}
seekSlider?.addEventListener('change', commitSeek);
seekSlider?.addEventListener('pointerup', () => { seeking = false; });
updateTransport();

document.addEventListener('mousemove', e => {
  if (!mouseLookEnabled) return;
  yaw -= e.movementX * sensitivity;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * sensitivity, -Math.PI / 2, Math.PI / 2);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
});
document.addEventListener('pointerlockchange', () => {
  mouseLookEnabled = document.pointerLockElement === renderer.domElement;
});
document.addEventListener('keydown', e => {
  if (e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) return;
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    setVolume(Number(volumeSlider?.value ?? masterGain.gain.value) + (e.key === 'ArrowUp' ? 0.05 : -0.05));
    e.preventDefault();
  } else if (e.key.toLowerCase() === 'f') {
    if (document.pointerLockElement === renderer.domElement) document.exitPointerLock();
    else renderer.domElement.requestPointerLock();
  }
});
panoUpload?.addEventListener('change', e => {
  const file = e.target.files?.[0];
  if (!file) return;

  const isImage = file.type.startsWith('image/');
  const isVideo = file.type.startsWith('video/');

  if (!isImage && !isVideo) {
    console.error('Unsupported file type.');
    return;
  }

  // Cleans up any previously loaded video
  if (panoVideo) {
    panoVideo.pause();
    panoVideo.removeAttribute('src');
    panoVideo.load();
    panoVideo = null;
  }

  if (panoVideoURL) {
    URL.revokeObjectURL(panoVideoURL);
    panoVideoURL = null;
  }

  const oldTexture = sphereMaterial.map;
  sphereMaterial.map = null;
  sphereMaterial.needsUpdate = true;
  oldTexture?.dispose();

  const url = URL.createObjectURL(file);

  if (isImage) {
    // Load panoramic image
    textureLoader.load(
      url,
      texture => {
        texture.colorSpace = THREE.SRGBColorSpace;

        sphereMaterial.map = texture;
        sphereMaterial.needsUpdate = true;

        URL.revokeObjectURL(url);
      },
      undefined,
      error => {
        console.error('Image loading error:', error);
        URL.revokeObjectURL(url);
      }
    );
  }

  else if (isVideo) {
    const video = document.createElement('video');

    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.autoplay = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';

    panoVideo = video;
    panoVideoURL = url;

    video.addEventListener('loadeddata', async () => {
      if (panoVideo !== video) return;

      console.log('Video loaded successfully!');
      console.log('Resolution:', video.videoWidth, video.videoHeight);

      try {
        await video.play();

        if (panoVideo !== video) return;

        const texture = new THREE.VideoTexture(video);

        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;

        sphereMaterial.map = texture;
        sphereMaterial.needsUpdate = true;

        console.log('Video texture applied to sphere.');
      } catch (error) {
        console.error('Video playback failed:', error);
      }
    });

    video.addEventListener('error', () => {
      console.error(
        'Video loading error:',
        video.error?.code,
        video.error?.message
      );
    });

    video.src = url;
    video.load();
  }
});
function animate() {
  requestAnimationFrame(animate);
  updateAudioRotation();
  updateTransport();
  renderer.render(scene, camera);
}
animate();
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const { panoramaUrl, audioUrl, audioFilename } = document.body.dataset;
if (panoramaUrl) {
  textureLoader.load(panoramaUrl, texture => {
    if (panoUpload?.files.length) {
      texture.dispose();
      return;
    }
    texture.colorSpace = THREE.SRGBColorSpace;
    sphereMaterial.map = texture;
    sphereMaterial.needsUpdate = true;
  }, undefined, error => console.error('Panorama loading error:', error));
}

if (audioUrl) {
  const requestGeneration = generation;
  setStatus('Loading audio…');
  fetch(audioUrl)
    .then(response => {
      if (!response.ok) throw new Error(`Could not load audio (${response.status}).`);
      return response.blob();
    })
    .then(blob => {
      if (requestGeneration === generation) {
        return loadAmbix(new File([blob], audioFilename), false);
      }
    })
    .catch(error => {
      if (requestGeneration === generation) setStatus(`Audio error: ${error.message}`);
    });
}
