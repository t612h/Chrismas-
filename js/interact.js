// 星钻圣诞树 · 交互控制、照片 360° 旋飞出入、钻石银河雨、音乐律动与精准手势对接
import { createStarlightScene } from './scene.js';
import { createGestureController } from './gestures.js';
import { loadPhotoNotes, savePhotoNote } from './config.js';
import { saveCloudWish, subscribeCloudWishes } from './cloudWishes.js';
import { loadAllPhotos } from './photoStore.js';
import { loadFolderPhotos } from './photoStore.js';

import {
  uploadCloudPhoto,
  subscribeCloudPhotos,
  updateCloudPhotoNote,
  deleteCloudPhotoRecord
} from './cloudPhotos.js';

const $ = (id) => document.getElementById(id);
const container = $('canvas-container');
const toastEl = $('toast');
let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2300);
}

let currentPhotoIdx = -1;
let photoOpen = false;
let photoAnimTimer = null;

const app = createStarlightScene(container, (idx) => openPolaroid(idx));

// Load photos from the photos folder
let folderPhotos = [];
let cloudPhotos = [];

async function syncPhotos() {
  try {
    folderPhotos = await loadFolderPhotos();
    app.rebuildPhotos([...folderPhotos, ...cloudPhotos]);
    console.log('Local photos loaded');
  } catch (error) {
    console.error('Photo loading failed:', error);
  }
}

syncPhotos();

subscribeCloudPhotos((list) => {
  cloudPhotos = list;
  console.log('雲端照片資料：', list);
  app.rebuildPhotos([...folderPhotos, ...cloudPhotos]);
  console.log(`Cloud photos loaded: ${list.length}`);
});

// 1. 鼠标/触控拖拽旋转与滚轮缩放
let dragging = false, moved = false, lastX = 0, lastY = 0;
container.addEventListener('pointerdown', (e) => {
  dragging = true; moved = false; lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
  app.ctrl.targetRotY += dx * 0.0065;
  app.ctrl.targetRotX = Math.max(-0.42, Math.min(0.55, app.ctrl.targetRotX + dy * 0.0045));
  lastX = e.clientX; lastY = e.clientY;
});
window.addEventListener('pointerup', (e) => {
  if (dragging && !moved) app.hitTestPhoto(e.clientX, e.clientY);
  dragging = false;
});
container.addEventListener('wheel', (e) => {
  e.preventDefault();
  app.ctrl.targetZoom = Math.max(15, Math.min(40, app.ctrl.targetZoom + e.deltaY * 0.016));
}, { passive: false });

// 2. 四大主题、四大形态、重播点亮与钻石银河雨
function selectShape(shapeKey, label) {
  document.querySelectorAll('#shapeGroup .pill').forEach((b) => b.classList.toggle('active', b.dataset.shape === shapeKey));
  document.querySelectorAll('[data-shape-quick]').forEach((b) => b.classList.toggle('active', b.dataset.shapeQuick === shapeKey));
  app.setShape(shapeKey);
  if (label) showToast(`形态变换：${label}`);
}

$('themeGroup').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-theme]');
  if (!btn) return;
  document.querySelectorAll('#themeGroup .pill').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  app.setTheme(btn.dataset.theme);
  showToast(`Theme Activated：${btn.textContent}`);
});
$('shapeGroup').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-shape]');
  if (btn) selectShape(btn.dataset.shape, btn.textContent);
});
$('bottomBar').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-shape-quick]');
  if (btn) selectShape(btn.dataset.shapeQuick, btn.title);
});

function triggerReplay() {
  if (photoOpen) closePolaroid();
  selectShape('tree');
  app.replayIntro();
  showToast('银河缓缓绽开，领航星盘旋点亮圣诞树 ✦');
}
$('replayBtn').addEventListener('click', triggerReplay);
$('replayDockBtn').addEventListener('click', triggerReplay);

function triggerRain() {
  app.triggerDiamondRain();
  showToast('天降钻石银河雨 𖤐');
}
$('rainBtn').addEventListener('click', triggerRain);
$('quickRainBtn').addEventListener('click', triggerRain);
$('santaBtn').addEventListener('click', () => {
  app.triggerSanta();
  showToast('圣诞老人驾着星光雪橇飞来洒礼物啦 𐂂');
});

let photosShown = true;
$('togglePhotosBtn').addEventListener('click', () => {
  photosShown = !photosShown;
  app.setPhotosVisible(photosShown);
  $('togglePhotosBtn').textContent = photosShown ? '◈ 记忆星片：开' : '◈ 记忆星片：关';
  $('togglePhotosBtn').classList.toggle('active', photosShown);
  showToast(photosShown ? '记忆星片已挂上树梢' : '已收起照片，静赏星钻圣诞树');
});

function setDockOpen(open) {
  $('controlDock').classList.toggle('ui-hidden', !open);
  $('toggleUiBtn').classList.toggle('hidden-tab', open);
}
$('toggleUiBtn').addEventListener('click', () => setDockOpen(true));
$('closeDockBtn').addEventListener('click', () => setDockOpen(false));
function toggleUi() {
  const isClosed = $('controlDock').classList.contains('ui-hidden');
  setDockOpen(isClosed);
}

// 3. 无反光拍立得双面浮层：正转 360° 飞到眼前 / 反转 360° 挂回树梢 / 顺切不卡死
const photoModal = $('photoModal');
const polaroidStage = $('polaroidStage');
const polaroidCard = $('polaroidCard');
const polaroidImg = $('polaroidImg');
const polaroidBgImg = $('polaroidBgImg');
const noteInput = $('photoNoteInput');

function refreshNotePreview(id) {
  const item = app.photos.find(photo => photo.id === id);

  const notes = loadPhotoNotes();
  const txt = (
    item?.source === 'cloud'
      ? item.note
      : notes[id]
  || '').trim();

  const hintEl = document.querySelector('.polaroid-hint');

  if (hintEl) {
    hintEl.textContent = txt
      ? `✎ 「${txt.slice(0, 14)}${txt.length > 14 ? '…' : ''}」`
      : '轻点照片翻面写手记';
  }
}

function fillPolaroidContent(idx) {
  const item = app.photos[idx];
  polaroidCard.classList.remove('flipped');
  polaroidImg.onerror = () => {
    polaroidImg.onerror = null;
    polaroidImg.src = item.fallbackUrl;
    if (polaroidBgImg) polaroidBgImg.src = item.fallbackUrl;
  };
 polaroidImg.src = item.url;
if (polaroidBgImg) polaroidBgImg.src = item.url;
$('polaroidTitle').textContent = `✦ ${item.title}`;
$('polaroidBackTitle').textContent = `✦ ${item.title} 手记`;

const notes = loadPhotoNotes();
const savedNote = item.source === 'cloud'
  ? (item.note || '')
  : (notes[item.id] || '');

noteInput.value = savedNote;

$('noteSavedTip').textContent = item.source === 'cloud'
  ? (savedNote ? 'Loaded ✓' : 'no upload message')
  : (savedNote ? '已从本机读取 ✓' : '写完自动保存在本机');

refreshNotePreview(item.id);
}

function setFlyOrigin(idx) {
  const { dx, dy } = app.getPhotoScreenOffset(idx);
  polaroidStage.style.setProperty('--fly-x', `${dx.toFixed(1)}px`);
  polaroidStage.style.setProperty('--fly-y', `${dy.toFixed(1)}px`);
}

function openPolaroid(idx) {
  if (!app.photos.length) {
    setDockOpen(true);
    showToast('点右侧「＋ 添加回忆照片」✦');
    return;
  }
  clearTimeout(photoAnimTimer);
  const nextIdx = (idx + app.photos.length) % app.photos.length;

  // 若已在看照片，丝滑 360° 旋出再旋入下一张（绝不卡死）
  if (photoOpen && !photoModal.hidden) {
    currentPhotoIdx = nextIdx;
    app.setPhotoHiddenIndex(nextIdx);
    polaroidStage.classList.remove('entering', 'leaving');
    polaroidStage.classList.add('switching');
    photoAnimTimer = setTimeout(() => {
      fillPolaroidContent(nextIdx);
      polaroidStage.classList.remove('switching');
      polaroidStage.classList.add('entering');
      setFlyOrigin(nextIdx);
      void polaroidStage.offsetWidth;
      requestAnimationFrame(() => polaroidStage.classList.remove('entering'));
    }, 240);
    return;
  }

  currentPhotoIdx = nextIdx;
  photoOpen = true;
  fillPolaroidContent(nextIdx);
  setFlyOrigin(nextIdx);
  app.setPhotoHiddenIndex(nextIdx);

  polaroidStage.classList.remove('leaving', 'switching');
  polaroidStage.classList.add('entering');
  photoModal.hidden = false;
  photoModal.classList.remove('open');
  void polaroidStage.offsetWidth;

  requestAnimationFrame(() => {
    photoModal.classList.add('open');
    polaroidStage.classList.remove('entering');
  });
}

function closePolaroid() {
  if (!photoOpen) return;
  clearTimeout(photoAnimTimer);
  photoOpen = false;
  polaroidCard.classList.remove('flipped');
  // 实时追踪此刻树上对应星片的最新屏幕位置，反方向 360° 精准挂回原位
  setFlyOrigin(currentPhotoIdx);
  polaroidStage.classList.remove('entering', 'switching');
  polaroidStage.classList.add('leaving');
  photoModal.classList.remove('open');

  photoAnimTimer = setTimeout(() => {
    photoModal.hidden = true;
    polaroidStage.classList.remove('leaving');
    app.setPhotoHiddenIndex(-1);
  }, 600);
}

function nextSequentialPhoto() {
  if (!app.photos.length) {
    setDockOpen(true);
    showToast('还没有照片，点右侧「＋ 添加回忆照片」就能挂满圣诞树 ✦');
    return;
  }
  const next = currentPhotoIdx < 0 ? 0 : (currentPhotoIdx + 1) % app.photos.length;
  openPolaroid(next);
}

$('randomPhotoBtn').addEventListener('click', nextSequentialPhoto);
$('quickPhotoBtn').addEventListener('click', nextSequentialPhoto);
function flipToBack() {
  polaroidCard.classList.add('flipped');
  setTimeout(() => noteInput.focus(), 380);
}
function flipToFront() {
  polaroidCard.classList.remove('flipped');
  noteInput.blur();
}

$('prevPhotoBtn').addEventListener('click', () => openPolaroid(currentPhotoIdx - 1));
$('nextPhotoBtn').addEventListener('click', () => openPolaroid(currentPhotoIdx + 1));
$('flipPhotoBtn').addEventListener('click', () => {
  if (polaroidCard.classList.contains('flipped')) flipToFront();
  else flipToBack();
});
$('flipBackBtn').addEventListener('click', (e) => { e.stopPropagation(); flipToFront(); });
$('polaroidWindow').addEventListener('click', flipToBack);
$('closePhotoBtn').addEventListener('click', closePolaroid);
photoModal.addEventListener('click', (e) => { if (e.target === photoModal) closePolaroid(); });

noteInput.addEventListener('input', async () => {
  if (currentPhotoIdx < 0) return;

  const item = app.photos[currentPhotoIdx];
  console.log('照片來源：', item.source, item);
  const note = noteInput.value;

  if (item.source === 'cloud') {
    try {
      await updateCloudPhotoNote(item.id, note);
      $('noteSavedTip').textContent = 'uploaded ✓';
    } catch (error) {
      console.error(error);
      $('noteSavedTip').textContent = 'error pls try again';
    }
  } else {
    savePhotoNote(item.id, note);
    $('noteSavedTip').textContent = 'uploaded ✓';
  }

  refreshNotePreview(item.id);
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'h') toggleUi();
  if (k === 'r') triggerReplay();
  if (e.key === 'Escape') { closePolaroid(); $('wishModal').hidden = true; }
  if (photoOpen && e.key === 'ArrowRight') openPolaroid(currentPhotoIdx + 1);
  if (photoOpen && e.key === 'ArrowLeft') openPolaroid(currentPhotoIdx - 1);
});

// 4. 放飞许愿星与碎钻烟花
const wishModal = $('wishModal');
let cloudWishes = [];

subscribeCloudWishes((list) => {
  cloudWishes = list.slice(0, 30);
  if (!wishModal.hidden) renderWishes();
});

function renderWishes() {
  const list = cloudWishes;
  $('wishWall').innerHTML = list.length
    ? list.map((w) => `<div class="wish-item">★ ${w.text.replace(/</g, '&lt;')} <span style="opacity:.5">· ${w.at}</span></div>`).join('')
    : '<div class="wish-item" style="opacity:.55">No wishes yet～ Write the first wish upon a star.</div>';
}
$('wishBtn').addEventListener('click', () => { renderWishes(); wishModal.hidden = false; $('wishInput').focus(); });
$('wishCancelBtn').addEventListener('click', () => { wishModal.hidden = true; });
wishModal.addEventListener('click', (e) => { if (e.target === wishModal) wishModal.hidden = true; });
$('wishSendBtn').addEventListener('click', async () => {
  const txt = $('wishInput').value.trim();

  if (!txt) {
    showToast('先写一句小心愿呀');
    return;
  }

  try {
    await saveCloudWish(txt);
    $('wishInput').value = '';
    wishModal.hidden = true;
    app.launchWishStar();
    showToast('Your wish has been sent to the stars ✨');
  } catch (error) {
    console.error(error);
    showToast('Failed to save your wish. Please try again.');
  }
});
$('fireworkBtn').addEventListener('click', () => {
  app.spawnFirework();
  setTimeout(() => app.spawnFirework(), 260);
  setTimeout(() => app.spawnFirework(), 560);
  showToast('两侧碎钻烟花绽放 ✺');
});

// Cloud photo upload
$('uploadPhotoBtn').addEventListener('click', () => {
  $('cloudPhotoInput').click();
});

$('cloudPhotoInput').addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);

  if (!files.length) return;

  try {
    showToast('Uploading photos...');

    for (const file of files) {
      await uploadCloudPhoto(file);
    }

    showToast('Photos uploaded successfully!');
  } catch (error) {
    console.error(error);
    showToast('Photo upload failed. Please try again.');
  }

  e.target.value = '';
});

// Delete cloud photo
$('deletePhotoBtn').addEventListener('click', async () => {
  if (currentPhotoIdx < 0) return;

  const item = app.photos[currentPhotoIdx];

  if (!item || item.source !== 'cloud') {
    showToast('Only uploaded cloud photos can be deleted.');
    return;
  }

  if (!confirm('Are you sure you want to delete this photo?')) {
    return;
  }

  try {
    await deleteCloudPhotoRecord(item.id);
    closePolaroid();
    showToast('Photo deleted successfully!');
  } catch (error) {
    console.error(error);
    showToast('Failed to delete photo.');
  }
});

// 5. Christmas List Music
const audioEl = new Audio('./Christmas%20List.m4a');
audioEl.loop = true;

$('musicBtn').addEventListener('click', async () => {
  if (!audioEl.paused) {
    audioEl.pause();
    $('musicBtn').textContent = '♪ Play Christmas List';
    $('musicBtn').classList.remove('active');
    return;
  }

  try {
    await audioEl.play();
    $('musicBtn').textContent = '♪ Christmas List: Playing';
    $('musicBtn').classList.add('active');
  } catch (error) {
    console.error(error);
    showToast('Music playback failed. Please check the audio file.');
  }
});

audioEl.addEventListener('ended', () => {
  $('musicBtn').textContent = '♪ Play Christmas List';
  $('musicBtn').classList.remove('active');
});

// 6. 接入防误触精准手势控制器
createGestureController({
  video: $('webcam'),
  camBox: $('camBox'),
  gestureBtn: $('gestureBtn'),
  gestureTag: $('gestureTag'),
  onToast: showToast,
  handlers: {
    isPhotoOpen: () => photoOpen,
    isTypingPaused: () => polaroidCard.classList.contains('flipped') || !wishModal.hidden,
    onPalmSteer: (delta) => { app.ctrl.targetRotY += delta; },
    onPinchPhoto: nextSequentialPhoto,
    onClosePhoto: closePolaroid,
    onGatherTree: () => selectShape('tree', '星钻圣诞树'),
    onScatterNebula: () => selectShape('nebula', '散落星云'),
    onFirework: () => {
      app.spawnFirework();
      setTimeout(() => app.spawnFirework(), 260);
      setTimeout(() => app.spawnFirework(), 540);
      showToast('盛大五彩烟花绽放 ✺');
    },
    onDiamondRain: triggerRain,
  },
});
