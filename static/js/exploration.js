import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';

// B-format AmbiX ONLY: ACN channel order, SN3D normalization.
// Full-sphere orders 1/2/3: 4 / 9 / 16 channels.
// build the 360 view around the camera
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1000);
camera.rotation.order = 'YXZ';
scene.add(camera);
const sphereGeometry = new THREE.SphereGeometry(300, 128, 128);
// flip the sphere so the photo is visible from inside
sphereGeometry.scale(-1, 1, 1);
const sphereMaterial = new THREE.MeshBasicMaterial();
scene.add(new THREE.Mesh(sphereGeometry, sphereMaterial));
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
document.getElementById('panorama').appendChild(renderer.domElement);

const status = document.getElementById('audioStatus');
const volumeSlider = document.getElementById('volumeSlider');
const playPauseButton = document.getElementById('playPauseAudio');
const seekSlider = document.getElementById('audioSeek');
const elapsedLabel = document.getElementById('audioElapsed');
const durationLabel = document.getElementById('audioDuration');
const locationMenu = document.getElementById('instructions-tab');
const textureLoader = new THREE.TextureLoader();
const setStatus = message => { if (status) status.textContent = message; console.info(message); };
// both mono and spatial audio go through the same volume control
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
// use the audio clock and wrap the playhead when the recording loops
function currentPosition() {
  if (!audioBuffer) return 0;
  const position = isPlaying ? playbackOffset + context.currentTime - startedAt : playbackOffset;
  return ((position % audioBuffer.duration) + audioBuffer.duration) % audioBuffer.duration;
}
function updateTransport() {
  const loaded = !!audioBuffer;
  if (playPauseButton) {
    playPauseButton.disabled = !loaded;
    const label = isPlaying ? 'Pause' : 'Play';
    if (playPauseButton.textContent !== label) playPauseButton.textContent = label;
  }
  if (seekSlider) {
    seekSlider.disabled = !loaded;
    seekSlider.max = String(audioBuffer?.duration || 1);
    // leave the slider alone while someone is dragging it
    if (!seeking) seekSlider.value = String(currentPosition());
  }
  if (elapsedLabel && !seeking) elapsedLabel.textContent = formatTime(currentPosition());
  if (durationLabel) durationLabel.textContent = formatTime(audioBuffer?.duration || 0);
}
function startAt(offset = playbackOffset) {
  if (!audioBuffer) return;
  stopSource();
  playbackOffset = Math.max(0, offset) % audioBuffer.duration;
  // IMPORTANT: Web Audio sources can only start once, so make a new one after pause/seek.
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

let yaw = 0, pitch = 0;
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
  // turn the sound field opposite the camera so sounds stay in place as we look around
  inverseRotation.copy(rotation).invert();
  // Omnitone's matrix setter expects row-major 3x3 values.
  const e = inverseRotation.elements;
  spatializer.setRotationMatrix3([
    e[0], e[4], e[8],
    e[1], e[5], e[9],
    e[2], e[6], e[10]
  ]);
}

const recordingCacheName = 'soundscape-recordings';
const recordingCacheLifetime = 7 * 24 * 60 * 60 * 1000;

async function decodeRecording(url) {
  let cache;
  try {
    cache = await window.caches?.open(recordingCacheName);
    const cached = await cache?.match(url);
    if (cached && Date.now() < Number(cached.headers.get('X-Recording-Expires'))) {
      return await context.decodeAudioData(await cached.arrayBuffer());
    }
  } catch {
    // Storage can be unavailable, and a cached file may fail to decode.
    await cache?.delete(url).catch(() => {});
  }

  const response = await fetch(url);
  if (!response.ok) throw new Error('The recording could not be loaded.');
  if (!cache) return context.decodeAudioData(await response.arrayBuffer());

  // Decoding consumes the ArrayBuffer, so keep the WAV as a Blob for the cache.
  const wav = await response.blob();
  const buffer = await context.decodeAudioData(await wav.arrayBuffer());
  const cachedResponse = new Response(wav, {
    headers: { 'X-Recording-Expires': String(Date.now() + recordingCacheLifetime) }
  });
  // Keep playback independent of the cache write and its storage quota.
  void cache.put(url, cachedResponse).catch(() => {});
  return buffer;
}

async function loadRecording(url) {
  const buffer = await decodeRecording(url);
  // mono can play directly. AmbiX uses the channel count to pick an Omnitone renderer.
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
    // the browser needs a click or key press before it will let us start audio
    await context.resume();
    await recordingReady;
    if (!audioBuffer || isPlaying) return;
    startAt(playbackOffset);
    setStatus('');
  } catch {
    setStatus('Playback could not start. Try pressing Play again.');
  }
}

function togglePlayback() {
  if (isPlaying) pausePlayback();
  else void playRecording();
}

playPauseButton.addEventListener('click', togglePlayback);

seekSlider?.addEventListener('pointerdown', () => { seeking = true; });
seekSlider?.addEventListener('input', e => {
  seeking = true;
  if (elapsedLabel) elapsedLabel.textContent = formatTime(Number(e.target.value));
});
// restart at the new spot if audio was playing, otherwise just save the position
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
  yaw += deltaX * sensitivity;
  // stop at the poles so the view can’t flip upside down
  pitch = THREE.MathUtils.clamp(pitch + deltaY * sensitivity, -Math.PI / 2, Math.PI / 2);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
}

const canvas = renderer.domElement;
const dragThreshold = 4;
let panoramaPointer = null;
let suppressPanoramaClick = false;

function finishPanoramaDrag() {
  if (!panoramaPointer) return;
  const { id } = panoramaPointer;
  panoramaPointer = null;
  canvas.classList.remove('dragging');
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}

function cancelPanoramaDrag() {
  if (!panoramaPointer) return;
  suppressPanoramaClick = true;
  finishPanoramaDrag();
}

canvas.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || panoramaPointer) return;
  suppressPanoramaClick = false;
  panoramaPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointermove', event => {
  if (event.pointerId !== panoramaPointer?.id) return;
  if (!(event.buttons & 1)) {
    cancelPanoramaDrag();
    return;
  }
  const deltaX = event.clientX - panoramaPointer.x;
  const deltaY = event.clientY - panoramaPointer.y;
  // Allow a small amount of pointer movement during an ordinary playback click.
  if (!suppressPanoramaClick && Math.hypot(deltaX, deltaY) < dragThreshold) return;
  suppressPanoramaClick = true;
  if (locationMenu.classList.contains('expanded')) return;
  canvas.classList.add('dragging');
  lookAround(deltaX, deltaY);
  panoramaPointer.x = event.clientX;
  panoramaPointer.y = event.clientY;
});

canvas.addEventListener('pointerup', event => {
  if (event.pointerId === panoramaPointer?.id) finishPanoramaDrag();
});
for (const type of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, event => {
    if (event.pointerId === panoramaPointer?.id) cancelPanoramaDrag();
  });
}
window.addEventListener('blur', cancelPanoramaDrag);

canvas.addEventListener('click', event => {
  if (event.button === 0 && !suppressPanoramaClick) togglePlayback();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    cancelPanoramaDrag();
    return;
  }
  // let the menu and form controls handle their own arrow keys
  if (e.target instanceof HTMLElement &&
      (e.target.closest('#instructions-tab.expanded') || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName))) return;
  const volumeSteps = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 };
  if (Object.hasOwn(volumeSteps, e.key)) {
    e.preventDefault();
    setVolume(Number(volumeSlider.value) + volumeSteps[e.key]);
  }
});
function animate() {
  requestAnimationFrame(animate);
  updateAudioRotation();
  updateTransport();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Flask puts the chosen recording’s URLs on the body tag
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

// location picker inside the panorama
const locationToggle = document.getElementById('tab-toggle');
const locationList = document.getElementById('exploreLocationList');
const locationStatus = document.getElementById('exploreLocationsStatus');
let locationLoadPending = false;

function focusLocation(link) {
  link.focus({preventScroll: true});
  link.scrollIntoView({block: 'nearest'});
}

function focusCurrentLocation() {
  const link = locationList.querySelector('[aria-current="page"]') || locationList.querySelector('a');
  if (link) focusLocation(link);
}

document.addEventListener('keydown', event => {
  if (event.key !== ' ' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target !== document.body && !locationList.contains(event.target)) return;
  event.preventDefault();
  if (event.repeat) return;
  const wasExpanded = locationMenu.classList.contains('expanded');
  locationToggle.click();
  if (wasExpanded) locationToggle.focus();
});

locationMenu.addEventListener('keydown', event => {
  if (!locationMenu.classList.contains('expanded') || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    locationToggle.click();
    locationToggle.focus();
    return;
  }
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;

  event.preventDefault();
  const links = Array.from(locationList.querySelectorAll('a'));
  if (!links.length) return;
  const index = links.indexOf(document.activeElement);
  const step = event.key === 'ArrowDown' ? 1 : -1;
  const next = index === -1 ? (step === 1 ? 0 : links.length - 1)
    : Math.min(Math.max(index + step, 0), links.length - 1);
  focusLocation(links[next]);
});

// load the list on first open and cancel any panorama drag
locationToggle.addEventListener('click', async () => {
  if (!locationMenu.classList.contains('expanded')) return;
  cancelPanoramaDrag();
  locationToggle.focus();
  if (locationStatus.hidden) {
    focusCurrentLocation();
    return;
  }
  if (locationLoadPending) return;

  locationLoadPending = true;
  locationStatus.textContent = 'Loading locations…';
  try {
    const store = window.locationStore;
    const locations = await store.loadLocations();
    for (const location of locations) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = store.buildExplorationUrl(locationMenu.dataset.explorationUrl, location);
      if (location.previewImage) {
        const thumbnail = document.createElement('img');
        thumbnail.alt = '';
        thumbnail.loading = 'lazy';
        thumbnail.decoding = 'async';
        thumbnail.width = 64;
        thumbnail.height = 38;
        thumbnail.addEventListener('error', () => thumbnail.remove(), {once: true});
        // use small thumbnails here so opening the menu stays quick
        thumbnail.src = locationMenu.dataset.thumbnailBase + encodeURIComponent(location.id) + '.jpg';
        link.appendChild(thumbnail);
      }
      link.append(location.name);
      if (location.id === locationMenu.dataset.currentLocation) {
        link.setAttribute('aria-current', 'page');
      }
      item.appendChild(link);
      locationList.appendChild(item);
    }
    locationStatus.hidden = locations.length > 0;
    if (!locations.length) locationStatus.textContent = 'No locations available.';
    if (locationMenu.classList.contains('expanded') && document.activeElement === locationToggle) {
      focusCurrentLocation();
    }
  } catch {
    locationStatus.textContent = 'Locations couldn’t load. Close and reopen to try again.';
  } finally {
    locationLoadPending = false;
  }
});

const interfaceControls = '.scene-header, .player, #instructions-tab';
const interfaceIdleDelay = 4000;
let interfaceIdleTimer;

// fade the controls after a pause, unless the menu is open or someone is tabbing through them
function showInterface() {
  document.body.classList.remove('interface-idle');
  clearTimeout(interfaceIdleTimer);
  interfaceIdleTimer = setTimeout(() => {
    const focused = document.activeElement;
    if (locationMenu.classList.contains('expanded') ||
        (focused?.matches(':focus-visible') && focused.closest(interfaceControls))) return;
    document.body.classList.add('interface-idle');
  }, interfaceIdleDelay);
}

document.addEventListener('click', showInterface);
document.addEventListener('keydown', showInterface);
document.addEventListener('focusin', showInterface);
document.addEventListener('focusout', showInterface);
showInterface();
