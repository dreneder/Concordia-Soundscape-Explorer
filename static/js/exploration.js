import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';

// B-format AmbiX ONLY: ACN channel order, SN3D normalization.
// Full-sphere orders 1/2/3: 4 / 9 / 16 channels.
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);
const panoramaElement = document.getElementById('panorama');
const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
camera.rotation.order = 'YXZ';
scene.add(camera);
const sphereMaterial = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 128, 128), sphereMaterial));
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
panoramaElement.appendChild(renderer.domElement);

function resizeScene() {
  const width = Math.max(panoramaElement.clientWidth, 1);
  const height = Math.max(panoramaElement.clientHeight, 1);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}
resizeScene();
window.addEventListener('resize', resizeScene);
if ('ResizeObserver' in window) new ResizeObserver(resizeScene).observe(panoramaElement);

const status = document.getElementById('audioStatus');
const volumeSlider = document.getElementById('volumeSlider');
const playPauseButton = document.getElementById('playPauseAudio');
const seekSlider = document.getElementById('audioSeek');
const elapsedLabel = document.getElementById('audioElapsed');
const durationLabel = document.getElementById('audioDuration');
const textureLoader = new THREE.TextureLoader();
const setStatus = message => { if (status) status.textContent = message; console.info(message); };
const context = new (window.AudioContext || window.webkitAudioContext)();
const masterGain = context.createGain();
masterGain.gain.value = 0.8;
masterGain.connect(context.destination);
let spatializer = null;
let source = null;
let audioBuffer = null;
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
  updateTransport();
}

let yaw = 0, pitch = 0, mouseLookEnabled = true;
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

async function loadRecording(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('The recording could not be loaded.');
  const sizeBytes = Number(response.headers.get('Content-Length'));
  if (sizeBytes > 50 * 1024 * 1024) {
    setStatus(`Loading a ${Math.round(sizeBytes / (1024 * 1024))} MB recording. This may take a few minutes…`);
  }
  const buffer = await context.decodeAudioData(await response.arrayBuffer());
  if (buffer.numberOfChannels !== 1) {
    const order = { 4: 1, 9: 2, 16: 3 }[buffer.numberOfChannels];
    if (!order || !window.Omnitone) throw new Error('Spatial audio is unavailable.');
    spatializer = order === 1
      ? Omnitone.createFOARenderer(context)
      : Omnitone.createHOARenderer(context, { ambisonicOrder: order });
    await spatializer.initialize();
    spatializer.output.connect(masterGain);
  }
  audioBuffer = buffer;
  updateTransport();
  setStatus('');
}

async function playRecording() {
  if (!document.body.dataset.audioUrl || isPlaying) return;
  try {
    await context.resume();
    await recordingReady;
    if (!audioBuffer || isPlaying) return;
    startAt(playbackOffset);
    setStatus('');
  } catch {
    setStatus('Playback could not start. Try pressing Play again.');
  }
}

playPauseButton.addEventListener('click', () => {
  if (isPlaying) pausePlayback();
  else void playRecording();
});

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
    catch { setStatus('Playback could not resume. Try pressing Play again.'); }
  }
  updateTransport();
}
seekSlider?.addEventListener('change', commitSeek);
seekSlider?.addEventListener('pointerup', () => { seeking = false; });
updateTransport();

function lookAround(deltaX, deltaY) {
  yaw -= deltaX * sensitivity;
  pitch = THREE.MathUtils.clamp(pitch - deltaY * sensitivity, -Math.PI / 2, Math.PI / 2);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
}

document.getElementById('turnLeft')?.addEventListener('click', () => {
  lookAround(350, 0);
  updateAudioRotation();
});
document.getElementById('turnRight')?.addEventListener('click', () => {
  lookAround(-350, 0);
  updateAudioRotation();
});

const canvas = renderer.domElement;
const horizontalEdgeZone = 32;
const verticalEdgeZone = 80;
const maxEdgeTurnSpeed = 1.2;
let edgeTurnSpeed = 0;
let edgeTiltSpeed = 0;

function setMouseLook(enabled) {
  mouseLookEnabled = enabled;
  stopEdgeTurn();
  document.body.classList.toggle('mouse-look', enabled);
}

canvas.addEventListener('click', event => {
  if (event.button !== 0) return;
  setMouseLook(true);
  void playRecording();
});
canvas.addEventListener('mousemove', event => {
  if (!mouseLookEnabled) return;
  lookAround(event.movementX, event.movementY);
  const bounds = canvas.getBoundingClientRect();
  edgeTurnSpeed = getEdgeSpeed(event.clientX - bounds.left, bounds.width, horizontalEdgeZone);
  edgeTiltSpeed = getEdgeSpeed(event.clientY - bounds.top, bounds.height, verticalEdgeZone);
});

function getEdgeSpeed(position, dimension, zone) {
  const distance = Math.min(position, dimension - position);
  const strength = THREE.MathUtils.clamp(1 - distance / zone, 0, 1);
  return (position < dimension / 2 ? -1 : 1) * strength * maxEdgeTurnSpeed;
}

canvas.addEventListener('mouseleave', stopEdgeTurn);
window.addEventListener('blur', stopEdgeTurn);

function stopEdgeTurn() {
  edgeTurnSpeed = 0;
  edgeTiltSpeed = 0;
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    setMouseLook(false);
    return;
  }
  if (e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) return;
  const volumeSteps = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 };
  if (Object.hasOwn(volumeSteps, e.key)) {
    e.preventDefault();
    setVolume(Number(volumeSlider.value) + volumeSteps[e.key]);
  }
});
let previousFrameTime = performance.now();
function animate(frameTime) {
  requestAnimationFrame(animate);
  const elapsed = Math.min((frameTime - previousFrameTime) / 1000, 0.05);
  previousFrameTime = frameTime;
  if (edgeTurnSpeed || edgeTiltSpeed) {
    lookAround(edgeTurnSpeed * elapsed / sensitivity, edgeTiltSpeed * elapsed / sensitivity);
  }
  updateAudioRotation();
  updateTransport();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
const { panoramaUrl, audioUrl } = document.body.dataset;
if (panoramaUrl) {
  textureLoader.load(panoramaUrl, texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    sphereMaterial.map = texture;
    sphereMaterial.needsUpdate = true;
  }, undefined, () => {
    document.getElementById('panoramaStatus').hidden = false;
  });
}

const recordingReady = audioUrl && loadRecording(audioUrl).catch(error => {
  console.error(error);
  setStatus('Audio is unavailable. Refresh the page to try again.');
});
