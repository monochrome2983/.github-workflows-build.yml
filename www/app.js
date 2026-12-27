(function() {
  const audio = document.getElementById('audio-el');
  let tracks = [];
  let currentIndex = -1;
  let editingTrackIndex = -1;
  let filterMode = 'all';
  let isShuffle = false;
  let isRepeat = false;
  let currentLang = 'ru';

  const I18N = {
    ru: {
      allTracks: 'Все треки', favorites: 'Избранное', addFiles: '+ Добавить файлы',
      searchPlaceholder: 'Поиск по названию трека...', emptyLibrary: 'Нажми «+ Добавить файлы», чтобы загрузить музыку',
      nothingFound: 'Ничего не найдено', noTrack: 'Нет активного трека', cover: 'Обложка (фото / видео)',
      defaultTitle: 'название песни', defaultArtist: 'автор', unknownArtist: 'Неизвестный исполнитель',
      themeTitle: 'Оформление и свечение', language: 'Язык / Language', customFont: 'Свой шрифт',
      fontDefault: 'Системный', uploadFont: 'Загрузить шрифт (.ttf/.otf/.woff)', resetFont: 'Сбросить шрифт',
      uiOpacity: 'Непрозрачность интерфейса', gradStrength: 'Сила градиента при игре',
      gradColor1: 'Градиент 1', gradColor2: 'Градиент 2',
      glowStrength: 'Сила свечения (Glow)', glowOpacity: 'Яркость свечения', colBg: 'Фон',
      colPanel: 'Разделы', colAccent: 'Акцент', colText: 'Текст', blur: 'Размытие обоев',
      dim: 'Затемнение обоев', chooseWall: 'Выбрать обои (фото / видео)', clearWall: 'Убрать обои',
      resetAll: 'Сбросить всё', editTrackTitle: 'Настройка трека', trackNameLbl: 'Название песни',
      trackArtistLbl: 'Автор / Исполнитель', saveChanges: 'Сохранить изменения',
      fxTitle: 'Настройки звука', eqTab: 'Эквалайзер',
      speedTab: 'Speed / Pitch', reverbTab: 'Reverb / Эхо', bands5: '5 полос', bands10: '10 полос',
      reset: 'Сброс', speedLbl: 'Скорость (Speed)', linkPitch: 'Связать Pitch со скоростью',
      pitchLbl: 'Тон (Pitch)', revMix: 'Сила эха (Mix)', revDelay: 'Задержка (Delay)',
      revDecay: 'Затухание хвоста (Decay)', off: 'Выкл', secUnit: 'с'
    },
    en: {
      allTracks: 'All tracks', favorites: 'Favorites', addFiles: '+ Add files',
      searchPlaceholder: 'Search by track name...', emptyLibrary: 'Tap "+ Add files" to import music',
      nothingFound: 'Nothing found', noTrack: 'No active track', cover: 'Cover (photo / video)',
      defaultTitle: 'song title', defaultArtist: 'artist', unknownArtist: 'Unknown artist',
      themeTitle: 'Theme & Glow', language: 'Language / Язык', customFont: 'Custom font',
      fontDefault: 'System', uploadFont: 'Upload font (.ttf/.otf/.woff)', resetFont: 'Reset font',
      uiOpacity: 'Interface opacity', gradStrength: 'Playing gradient strength',
      gradColor1: 'Gradient 1', gradColor2: 'Gradient 2',
      glowStrength: 'Glow strength', glowOpacity: 'Glow opacity', colBg: 'Background',
      colPanel: 'Panels', colAccent: 'Accent', colText: 'Text', blur: 'Wallpaper blur',
      dim: 'Wallpaper dim', chooseWall: 'Choose wallpaper (photo / video)', clearWall: 'Remove wallpaper',
      resetAll: 'Reset all', editTrackTitle: 'Track Settings', trackNameLbl: 'Song title',
      trackArtistLbl: 'Artist', saveChanges: 'Save changes',
      fxTitle: 'Audio FX', eqTab: 'Equalizer',
      speedTab: 'Speed / Pitch', reverbTab: 'Reverb / Echo', bands5: '5 bands', bands10: '10 bands',
      reset: 'Reset', speedLbl: 'Speed', linkPitch: 'Link Pitch to Speed',
      pitchLbl: 'Pitch', revMix: 'Echo mix', revDelay: 'Delay',
      revDecay: 'Decay', off: 'Off', secUnit: 's'
    }
  };

  function tStr(key) { return (I18N[currentLang] && I18N[currentLang][key]) || I18N.ru[key] || key; }
  function withTimeout(promise, ms, fallbackVal) { return Promise.race([promise, new Promise(resolve => setTimeout(() => resolve(fallbackVal), ms))]); }
  function getCapPlugin(name) { return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) || null; }

  async function saveKV(key, val) {
    const json = JSON.stringify(val);
    try { localStorage.setItem(key, json); } catch (e) {}
    const Prefs = getCapPlugin('Preferences');
    if (Prefs) { try { await withTimeout(Prefs.set({ key: key, value: json }), 800, null); } catch (e) {} }
    const FS = getCapPlugin('Filesystem');
    if (FS) { try { await withTimeout(FS.writeFile({ path: 'meray_kv_' + key + '.json', data: json, directory: 'DATA', encoding: 'utf8' }), 800, null); } catch (e) {} }
  }

  async function loadKV(key, fallback) {
    const Prefs = getCapPlugin('Preferences');
    if (Prefs) {
      try {
        const res = await withTimeout(Prefs.get({ key: key }), 800, null);
        if (res && res.value) return JSON.parse(res.value);
      } catch (e) {}
    }
    const FS = getCapPlugin('Filesystem');
    if (FS) {
      try {
        const res = await withTimeout(FS.readFile({ path: 'meray_kv_' + key + '.json', directory: 'DATA', encoding: 'utf8' }), 800, null);
        if (res && res.data) return JSON.parse(res.data);
      } catch (e) {}
    }
    try { const ls = localStorage.getItem(key); if (ls) return JSON.parse(ls); } catch (e) {}
    return fallback;
  }

  function fileToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => { const res = reader.result; const idx = res.indexOf(','); resolve(idx >= 0 ? res.slice(idx + 1) : res); };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function saveBinaryFileNative(fileName, fileOrBase64, isBase64 = false) {
    const FS = getCapPlugin('Filesystem');
    if (!FS || !window.Capacitor || !window.Capacitor.convertFileSrc) {
      return isBase64 ? ('data:application/octet-stream;base64,' + fileOrBase64) : URL.createObjectURL(fileOrBase64);
    }
    try {
      const base64 = isBase64 ? fileOrBase64 : await fileToBase64(fileOrBase64);
      const written = await withTimeout(FS.writeFile({ path: fileName, data: base64, directory: 'DATA' }), 6000, null);
      if (written && written.uri) return window.Capacitor.convertFileSrc(written.uri);
    } catch (e) {}
    return isBase64 ? '' : URL.createObjectURL(fileOrBase64);
  }

  async function resolveNativeFileUrl(fileName) {
    const FS = getCapPlugin('Filesystem');
    if (!FS || !window.Capacitor || !window.Capacitor.convertFileSrc) return '';
    try {
      const res = await withTimeout(FS.getUri({ path: fileName, directory: 'DATA' }), 800, null);
      if (res && res.uri) return window.Capacitor.convertFileSrc(res.uri);
    } catch (e) {}
    return '';
  }

  async function deleteNativeFile(fileName) {
    const FS = getCapPlugin('Filesystem');
    if (!FS) return;
    try { await withTimeout(FS.deleteFile({ path: fileName, directory: 'DATA' }), 800, null); } catch (e) {}
  }

  function isVideoFileName(name) { return /\.(mp4|webm|mov|mkv|avi|m4v|3gp)\$/i.test(name || ''); }

  function persistTrackIndex() {
    const metaList = tracks.map(t => ({
      id: t.id, full: t.full, title: t.title, artist: t.artist,
      cover: t.cover || '', coverType: t.coverType || 'image', coverFile: t.coverFile || ''
    }));
    saveKV('meray_tracks_meta_v4', metaList);
  }

  const THEME_KEY = 'meray_theme_v5';
  const defaultTheme = {
    bg: '#0c0d12', panel: '#161822', accent: '#ffffff', text: '#f4f5f8',
    uiOpacity: 0.85, gradC1: '#6366f1', gradC2: '#ec4899', gradStrength: 0.35,
    glow: 18, glowOp: 0.35, blur: 12, dim: 0.60,
    wallpaper: '', wallpaperType: 'image', wallpaperFile: '', fontMeta: null
  };
  let currentTheme = { ...defaultTheme };

  function applyLanguage(lang, shouldSave = true) {
    currentLang = lang === 'en' ? 'en' : 'ru';
    document.documentElement.lang = currentLang;
    document.getElementById('lang-ru-btn').classList.toggle('active', currentLang === 'ru');
    document.getElementById('lang-en-btn').classList.toggle('active', currentLang === 'en');
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = tStr(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = tStr(el.dataset.i18nPlaceholder); });
    if (currentIndex < 0) {
      document.getElementById('mini-title').textContent = tStr('noTrack');
      document.getElementById('fp-title').textContent = tStr('defaultTitle');
      document.getElementById('fp-artist').textContent = tStr('defaultArtist');
    }
    const fontMeta = currentTheme.fontMeta;
    document.getElementById('font-name-val').textContent = (fontMeta && fontMeta.name) ? fontMeta.name : tStr('fontDefault');
    updateReverb(false);
    renderTrackList();
    if (shouldSave) saveKV('meray_lang_v3', currentLang);
  }

  async function applyCustomFont(fontMeta, shouldSave = true) {
    const styleEl = document.getElementById('custom-font-style');
    const nameEl = document.getElementById('font-name-val');
    if (!fontMeta || !fontMeta.path) {
      styleEl.textContent = '';
      document.documentElement.style.setProperty('--app-font', '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif');
      nameEl.textContent = tStr('fontDefault');
      currentTheme.fontMeta = null;
      if (shouldSave) saveKV(THEME_KEY, currentTheme);
      return;
    }
    let fontUrl = fontMeta.dataUrl || await resolveNativeFileUrl(fontMeta.path);
    if (fontUrl) {
      const familyName = 'MerayCustomFont_' + (fontMeta.id || 'user');
      styleEl.textContent = `@font-face { font-family: '${familyName}'; src: url('${fontUrl}'); font-display: swap; }`;
      document.documentElement.style.setProperty('--app-font', `'${familyName}', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`);
      nameEl.textContent = fontMeta.name || tStr('fontDefault');
      currentTheme.fontMeta = { id: fontMeta.id, name: fontMeta.name, path: fontMeta.path };
      if (shouldSave) saveKV(THEME_KEY, currentTheme);
    }
  }

  document.getElementById('font-pick-btn').onclick = async () => {
    const FilePicker = getCapPlugin('FilePicker');
    if (FilePicker && FilePicker.pickFiles) {
      try {
        const res = await FilePicker.pickFiles({ limit: 1, readData: true });
        const f = res && res.files && res.files[0];
        if (f && f.data) {
          const id = 'font_' + Date.now();
          const name = f.name || 'custom.ttf';
          const ext = (name.split('.').pop() || 'ttf').toLowerCase();
          const path = id + '.' + ext;
          await saveBinaryFileNative(path, f.data, true);
          await applyCustomFont({ id, name, path, dataUrl: 'data:font/' + ext + ';base64,' + f.data }, true);
          return;
        }
      } catch (e) {}
    }
    document.getElementById('font-input').click();
  };

  document.getElementById('font-input').onchange = async e => {
    const f = e.target.files[0];
    if (f) {
      const id = 'font_' + Date.now();
      const ext = (f.name.split('.').pop() || 'ttf').toLowerCase();
      const path = id + '.' + ext;
      const base64 = await fileToBase64(f);
      await saveBinaryFileNative(path, base64, true);
      await applyCustomFont({ id, name: f.name, path, dataUrl: 'data:font/' + ext + ';base64,' + base64 }, true);
    }
    e.target.value = '';
  };
  document.getElementById('font-reset-btn').onclick = () => applyCustomFont(null, true);

  function parseTrackName(rawName) {
    const clean = rawName.replace(/\.[^/.]+\$/, '');
    const parts = clean.split(/\s+[-–—]\s+/);
    if (parts.length >= 2) return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim(), full: clean };
    return { artist: tStr('unknownArtist'), title: clean, full: clean };
  }

  document.getElementById('add-files-btn').onclick = async () => {
    const FilePicker = getCapPlugin('FilePicker');
    if (FilePicker && FilePicker.pickFiles) {
      try {
        const res = await FilePicker.pickFiles({ types: ['audio/*'], multiple: true, readData: true });
        const picked = (res && res.files) || [];
        if (picked.length > 0) {
          for (const f of picked) {
            const name = f.name || 'track.mp3';
            if (!/\.(mp3|wav|ogg|flac|m4a|aac|opus)\$/i.test(name) && !(f.mimeType && f.mimeType.startsWith('audio/'))) continue;
            const parsed = parseTrackName(name);
            const id = 'trk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
            let playableUrl = '';
            if (f.data) playableUrl = await saveBinaryFileNative('audio_' + id + '.bin', f.data, true);
            else if (f.path && window.Capacitor && window.Capacitor.convertFileSrc) playableUrl = window.Capacitor.convertFileSrc(f.path);
            if (playableUrl) tracks.push({ id, full: parsed.full, title: parsed.title, artist: parsed.artist, url: playableUrl, cover: '', coverType: 'image', coverFile: '' });
          }
          persistTrackIndex(); renderTrackList();
          if (currentIndex === -1 && tracks.length > 0) playTrack(0);
          return;
        }
      } catch (e) {}
    }
    document.getElementById('files-input').click();
  };

  document.getElementById('files-input').onchange = async e => {
    const files = Array.from(e.target.files).filter(f => (f.type && f.type.startsWith('audio/')) || /\.(mp3|wav|ogg|flac|m4a|aac|opus)\$/i.test(f.name));
    for (const file of files) {
      const parsed = parseTrackName(file.name);
      const id = 'trk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      const playableUrl = await saveBinaryFileNative('audio_' + id + '.bin', file, false);
      tracks.push({ id, full: parsed.full, title: parsed.title, artist: parsed.artist, url: playableUrl, cover: '', coverType: 'image', coverFile: '' });
    }
    if (files.length) {
      persistTrackIndex(); renderTrackList();
      if (currentIndex === -1 && tracks.length > 0) playTrack(0);
    }
    e.target.value = '';
  };

  let musicControlsReady = false;
  function initNativeMusicControls() {
    if (musicControlsReady) return;
    const MC = window.MusicControls || (window.cordova && window.cordova.plugins && window.cordova.plugins.MusicControls);
    if (!MC) return;
    musicControlsReady = true;
    MC.subscribe(action => {
      let msg = action;
      try { msg = JSON.parse(action).message; } catch (e) {}
      if (msg === 'music-controls-pause') { audio.pause(); updatePlayIcons(false); }
      else if (msg === 'music-controls-play') { audio.play(); updatePlayIcons(true); }
      else if (msg === 'music-controls-next') nextTrack();
      else if (msg === 'music-controls-previous') prevTrack();
      else if (msg === 'music-controls-destroy') { audio.pause(); updatePlayIcons(false); }
    });
    MC.listen();
  }

  function updateSystemNotification(track, isPlaying) {
    if (!track) return;
    const imgCover = (track.coverType === 'image' && track.cover) ? track.cover : '';
    const MC = window.MusicControls || (window.cordova && window.cordova.plugins && window.cordova.plugins.MusicControls);
    if (MC) {
      initNativeMusicControls();
      try {
        MC.create({
          track: track.title, artist: track.artist, album: 'Meray', cover: imgCover,
          isPlaying, dismissable: false, hasPrev: true, hasNext: true, hasClose: true,
          ticker: 'Meray: ' + track.full, playIcon: 'media_play', pauseIcon: 'media_pause',
          prevIcon: 'media_prev', nextIcon: 'media_next', closeIcon: 'media_close', notificationIcon: 'notification'
        }, () => {}, () => {});
        MC.updateIsPlaying(isPlaying);
      } catch (e) {}
    }
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title, artist: track.artist, album: 'Meray',
          artwork: imgCover ? [{ src: imgCover, sizes: '512x512', type: 'image/png' }] : []
        });
        navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
        navigator.mediaSession.setActionHandler('play', () => { audio.play(); updatePlayIcons(true); });
        navigator.mediaSession.setActionHandler('pause', () => { audio.pause(); updatePlayIcons(false); });
        navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
        navigator.mediaSession.setActionHandler('nexttrack', nextTrack);
      } catch (e) {}
    }
  }

  let favSet = new Set();
  let audioCtx = null, sourceNode = null, eqNodes = [];
  let dryGain = null, wetGain = null, delayNode = null, feedbackGain = null, reverbFilter = null;
  let fxState = { eqMode: 5, eqGains5: [0,0,0,0,0], eqGains10: [0,0,0,0,0,0,0,0,0,0], speed: 1.00, pitch: 0.00, linkPitch: true, revMix: 0, revDelay: 0.18, revDecay: 0.45 };
  const FREQS_5 = [60, 230, 910, 3600, 14000];
  const FREQS_10 = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

  function saveFxState() { saveKV('meray_fx_v3', fxState); }

  function initAudioEngine() {
    if (audioCtx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AC();
    sourceNode = audioCtx.createMediaElementSource(audio);
    eqNodes = FREQS_10.map(freq => {
      const f = audioCtx.createBiquadFilter();
      f.type = 'peaking'; f.frequency.value = freq; f.Q.value = 1.4; f.gain.value = 0;
      return f;
    });
    sourceNode.connect(eqNodes[0]);
    for (let i = 0; i < eqNodes.length - 1; i++) eqNodes[i].connect(eqNodes[i + 1]);
    const lastEq = eqNodes[eqNodes.length - 1];
    dryGain = audioCtx.createGain(); wetGain = audioCtx.createGain();
    delayNode = audioCtx.createDelay(2.0); feedbackGain = audioCtx.createGain();
    reverbFilter = audioCtx.createBiquadFilter();
    dryGain.gain.value = 1.0; wetGain.gain.value = 0.0;
    delayNode.delayTime.value = 0.18; feedbackGain.gain.value = 0.45;
    reverbFilter.type = 'lowpass'; reverbFilter.frequency.value = 3200;
    lastEq.connect(dryGain); dryGain.connect(audioCtx.destination);
    lastEq.connect(delayNode); delayNode.connect(reverbFilter);
    reverbFilter.connect(feedbackGain); feedbackGain.connect(delayNode);
    reverbFilter.connect(wetGain); wetGain.connect(audioCtx.destination);
    applyEqToNodes(); updateReverb(false);
  }

  function applyEqToNodes() {
    if (!audioCtx) return;
    if (fxState.eqMode === 5) {
      eqNodes.forEach((n, i) => {
        if (i < 5) { n.frequency.value = FREQS_5[i]; n.gain.value = fxState.eqGains5[i]; }
        else n.gain.value = 0;
      });
    } else {
      eqNodes.forEach((n, i) => { n.frequency.value = FREQS_10[i]; n.gain.value = fxState.eqGains10[i]; });
}
}

  function renderEqUI() {
const grid = document.getElementById('eq-grid');
grid.innerHTML = '';
const freqs = fxState.eqMode === 5 ? FREQS_5 : FREQS_10;
const gains = fxState.eqMode === 5 ? fxState.eqGains5 : fxState.eqGains10;
document.getElementById('eq-5-btn').classList.toggle('active', fxState.eqMode === 5);
document.getElementById('eq-10-btn').classList.toggle('active', fxState.eqMode === 10);
freqs.forEach((f, idx) => {
const lbl = f >= 1000 ? (f / 1000) + 'k' : f;
const band = document.createElement('div');
  band.className = 'eq-band';
band.innerHTML = <div class="eq-lbl" id="eq-v-${idx}">${gains[idx] > 0 ? '+' + gains[idx] : gains[idx]}</div><div class="eq-wrap"><input type="range" min="-12" max="12" step="0.5" value="${gains[idx]}"></div><div class="eq-lbl">${lbl}</div>;
band.querySelector('input').oninput = e => {
const v = parseFloat(e.target.value);
gains[idx] = v;
document.getElementById(eq-v-${idx}).textContent = v > 0 ? '+' + v : v;
applyEqToNodes(); saveFxState();
};
grid.appendChild(band);
});
}

document.getElementById('eq-5-btn').onclick = () => { fxState.eqMode = 5; renderEqUI(); applyEqToNodes(); saveFxState(); };
document.getElementById('eq-10-btn').onclick = () => { fxState.eqMode = 10; renderEqUI(); applyEqToNodes(); saveFxState(); };
document.getElementById('eq-reset-btn').onclick = () => { fxState.eqGains5 = [0, 0, 0, 0, 0]; fxState.eqGains10 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; renderEqUI(); applyEqToNodes(); saveFxState(); };
window.applyEqPreset = function(p) {
const p5 = { flat: [0, 0, 0, 0, 0], bass:[8,5,0,-1,1], vocal:[-2,1,5,4,1], club:[6,3,-2,3,6] };
const p10 = { flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], bass:[9,7,5,2,0,-1,0,1,2,2], vocal:[-3,-2,0,2,4,5,4,3,1,0], club:[7,5,3,0,-2,-1,2,4,6,7] };
fxState.eqGains5 = [...p5[p]]; fxState.eqGains10 = [...p10[p]];
renderEqUI(); applyEqToNodes(); saveFxState();
};

const speedSlider = document.getElementById('speed-slider');
const pitchSlider = document.getElementById('pitch-slider');
const linkPitchChk = document.getElementById('link-pitch-chk');
function updateSpeedPitch(shouldSave = true) {
const s = parseFloat(speedSlider.value), p = parseFloat(pitchSlider.value);
fxState.speed = s; fxState.pitch = p; fxState.linkPitch = linkPitchChk.checked;
document.getElementById('speed-val').textContent = s.toFixed(2) + 'x';
document.getElementById('pitch-val').textContent = (p >= 0 ? '+' : '') + p.toFixed(2);
if (linkPitchChk.checked) { audio.preservesPitch = false; audio.webkitPreservesPitch = false; audio.playbackRate = s; }
else { audio.preservesPitch = true; audio.webkitPreservesPitch = true; audio.playbackRate = Math.max(0.25, Math.min(4.0, s + p)); }
if (shouldSave) saveFxState();
}
window.setSpeed = function(v) { speedSlider.value = v; updateSpeedPitch(true); };
speedSlider.oninput = () => updateSpeedPitch(true);
pitchSlider.oninput = () => updateSpeedPitch(true);
linkPitchChk.onchange = () => updateSpeedPitch(true);
  function updateReverb(shouldSave = true) {
    const m = parseFloat(revMix.value), d = parseFloat(revDelay.value), c = parseFloat(revDecay.value);
    fxState.revMix = m; fxState.revDelay = d; fxState.revDecay = c;
    document.getElementById('rev-mix-val').textContent = Math.round(m * 100) + '%';
    document.getElementById('rev-delay-val').textContent = d.toFixed(2) + ' ' + tStr('secUnit');
    document.getElementById('rev-decay-val').textContent = Math.round(c * 100) + '%';
    if (audioCtx) {
      wetGain.gain.value = m;
      dryGain.gain.value = 1 - m * 0.35;
      delayNode.delayTime.value = d;
      feedbackGain.gain.value = c;
    }
    if (shouldSave) saveFxState();
  }
  window.applyReverbPreset = function(m, d, c) { revMix.value = m; revDelay.value = d; revDecay.value = c; updateReverb(true); };
  revMix.oninput = () => updateReverb(true);
  revDelay.oninput = () => updateReverb(true);
  revDecay.oninput = () => updateReverb(true);

  function openTrackEditModal(idx) {
    if (idx < 0 || idx >= tracks.length) return;
    editingTrackIndex = idx;
    const t = tracks[idx];
    document.getElementById('edit-title-input').value = t.title;
    document.getElementById('edit-artist-input').value = t.artist;
    document.getElementById('track-edit-sheet').classList.add('open');
  }

  document.getElementById('close-edit-btn').onclick = () => document.getElementById('track-edit-sheet').classList.remove('open');
  document.getElementById('track-edit-sheet').onclick = e => { if (e.target.id === 'track-edit-sheet') document.getElementById('track-edit-sheet').classList.remove('open'); };

  document.getElementById('save-track-edit-btn').onclick = () => {
    if (editingTrackIndex < 0 || editingTrackIndex >= tracks.length) return;
    const t = tracks[editingTrackIndex];
    const newTitle = document.getElementById('edit-title-input').value.trim() || t.title;
    const newArtist = document.getElementById('edit-artist-input').value.trim() || tStr('unknownArtist');
    t.title = newTitle;
    t.artist = newArtist;
    t.full = newArtist + ' - ' + newTitle;
    persistTrackIndex();
    renderTrackList();
    if (currentIndex === editingTrackIndex) {
      document.getElementById('mini-title').textContent = t.full;
      document.getElementById('fp-title').textContent = t.title;
      document.getElementById('fp-artist').textContent = t.artist;
      updateSystemNotification(t, !audio.paused);
    }
    document.getElementById('track-edit-sheet').classList.remove('open');
  };

  function renderTrackList() {
    const list = document.getElementById('track-list');
    const q = document.getElementById('search-input').value.toLowerCase();
    list.innerHTML = '';
    if (tracks.length === 0) {
      list.innerHTML = '<div style="text-align:center; padding:45px 16px; color:var(--text-sec); font-size:13px;">' + tStr('emptyLibrary') + '</div>';
      return;
    }
    let shown = 0;
    tracks.forEach((t, idx) => {
      if (filterMode === 'fav' && !favSet.has(t.id)) return;
      if (q && !t.full.toLowerCase().includes(q)) return;
      shown++;
      const item = document.createElement('div');
      item.className = 'track-item' + (idx === currentIndex ? ' playing' : '');

      const titleDiv = document.createElement('div');
      titleDiv.className = 'track-title-text';
      titleDiv.textContent = t.full;

      let pressTimer = null;
      let longPressFired = false;

      const startPress = () => {
        longPressFired = false;
        item.classList.add('pressing');
        pressTimer = setTimeout(() => {
          longPressFired = true;
          item.classList.remove('pressing');
          if (navigator.vibrate) navigator.vibrate(40);
          openTrackEditModal(idx);
        }, 3000);
      };

      const cancelPress = () => {
        item.classList.remove('pressing');
        if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
      };

      titleDiv.addEventListener('touchstart', startPress, { passive: true });
      titleDiv.addEventListener('touchend', cancelPress);
      titleDiv.addEventListener('touchmove', cancelPress);
      titleDiv.addEventListener('touchcancel', cancelPress);
      titleDiv.addEventListener('mousedown', startPress);
      titleDiv.addEventListener('mouseup', cancelPress);
      titleDiv.addEventListener('mouseleave', cancelPress);

      titleDiv.onclick = () => {
        if (!longPressFired) playTrack(idx);
      };

      const delBtn = document.createElement('button');
      delBtn.className = 'del-track-btn';
      delBtn.textContent = '✕';
      delBtn.onclick = ev => {
        ev.stopPropagation();
        deleteNativeFile('audio_' + t.id + '.bin');
        if (t.coverFile) deleteNativeFile(t.coverFile);
        favSet.delete(t.id);
        saveKV('meray_favs_v3', Array.from(favSet));
        tracks.splice(idx, 1);
        persistTrackIndex();
        if (currentIndex === idx) { audio.pause(); currentIndex = -1; document.getElementById('mini-title').textContent = tStr('noTrack'); updatePlayIcons(false); }
        else if (currentIndex > idx) currentIndex--;
        renderTrackList();
      };
      item.appendChild(titleDiv); item.appendChild(delBtn); list.appendChild(item);
    });
    if (shown === 0) list.innerHTML = '<div style="text-align:center;padding:30px;color:var(--text-sec);font-size:13px;">' + tStr('nothingFound') + '</div>';
  }

  document.getElementById('search-input').oninput = renderTrackList;
  document.getElementById('filter-all-btn').onclick = () => { filterMode = 'all'; document.getElementById('filter-all-btn').classList.add('active'); document.getElementById('filter-fav-btn').classList.remove('active'); renderTrackList(); };
  document.getElementById('filter-fav-btn').onclick = () => { filterMode = 'fav'; document.getElementById('filter-fav-btn').classList.add('active'); document.getElementById('filter-all-btn').classList.remove('active'); renderTrackList(); };

  function updatePlayIcons(isPlaying) {
    const icon = document.getElementById('fp-play-icon');
    icon.innerHTML = isPlaying ? '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"></path>' : '<path d="M8 5v14l11-7z"></path>';
    const gradEl = document.getElementById('playing-gradient');
    if (gradEl) gradEl.classList.toggle('active', isPlaying && currentIndex >= 0);
    if (currentIndex >= 0) updateSystemNotification(tracks[currentIndex], isPlaying);
  }

  function updateFavButton() {
    const btn = document.getElementById('fp-fav-btn'), svg = btn.querySelector('svg');
    if (currentIndex >= 0 && favSet.has(tracks[currentIndex].id)) { btn.classList.add('active'); svg.setAttribute('fill', 'currentColor'); }
    else { btn.classList.remove('active'); svg.setAttribute('fill', 'none'); }
  }

  function updateCoverUI() {
    const img = document.getElementById('fp-art-img');
    const vid = document.getElementById('fp-art-video');
    const ph = document.getElementById('fp-art-placeholder');
    const t = currentIndex >= 0 ? tracks[currentIndex] : null;

    if (t && t.cover) {
      ph.style.display = 'none';
      if (t.coverType === 'video') {
        img.style.display = 'none';
        vid.src = t.cover;
        vid.style.display = 'block';
        vid.play().catch(() => {});
      } else {
        vid.pause();
        vid.style.display = 'none';
        img.src = t.cover;
        img.style.display = 'block';
      }
    } else {
      vid.pause();
      vid.style.display = 'none';
      img.style.display = 'none';
      ph.style.display = 'flex';
    }
  }

  function playTrack(idx) {
    if (idx < 0 || idx >= tracks.length) return;
    initAudioEngine();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    currentIndex = idx;
    const t = tracks[idx];
    audio.src = t.url;
    updateSpeedPitch(false); updateReverb(false);
    audio.play();
    document.getElementById('mini-title').textContent = t.full;
    document.getElementById('fp-title').textContent = t.title;
    document.getElementById('fp-artist').textContent = t.artist;
    updatePlayIcons(true); updateFavButton(); updateCoverUI(); renderTrackList();
    saveKV('meray_last_track_v3', t.id);
  }

  function togglePlay() {
    if (currentIndex < 0) return;
    initAudioEngine();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (audio.paused) { audio.play(); updatePlayIcons(true); } else { audio.pause(); updatePlayIcons(false); }
  }

  function nextTrack() { if (tracks.length) playTrack(isShuffle ? Math.floor(Math.random() * tracks.length) : (currentIndex + 1) % tracks.length); }
  function prevTrack() { if (tracks.length) playTrack((currentIndex - 1 + tracks.length) % tracks.length); }

  audio.onended = () => { if (isRepeat) { audio.currentTime = 0; audio.play(); } else nextTrack(); };

  document.getElementById('mini-player').onclick = () => document.getElementById('full-player').classList.add('open');
  document.getElementById('close-fp-btn').onclick = () => document.getElementById('full-player').classList.remove('open');
  document.getElementById('fp-play-btn').onclick = togglePlay;
  document.getElementById('fp-next-btn').onclick = nextTrack;
  document.getElementById('fp-prev-btn').onclick = prevTrack;
  document.getElementById('fp-repeat-btn').onclick = e => { isRepeat = !isRepeat; e.currentTarget.classList.toggle('active', isRepeat); };
  document.getElementById('fp-shuffle-btn').onclick = e => { isShuffle = !isShuffle; e.currentTarget.classList.toggle('active', isShuffle); };

  document.getElementById('fp-fav-btn').onclick = () => {
    if (currentIndex < 0) return;
    const id = tracks[currentIndex].id;
    if (favSet.has(id)) favSet.delete(id); else favSet.add(id);
    saveKV('meray_favs_v3', Array.from(favSet));
    updateFavButton(); renderTrackList();
  };

  async function setTrackCoverMedia(fileOrObj, isFromPicker = false) {
    if (currentIndex < 0) return;
    const t = tracks[currentIndex];
    if (t.coverFile) await deleteNativeFile(t.coverFile);

    const name = fileOrObj.name || 'cover';
    const isVid = isVideoFileName(name) || (fileOrObj.type && fileOrObj.type.startsWith('video/')) || (fileOrObj.mimeType && fileOrObj.mimeType.startsWith('video/'));

    if (isVid) {
      const ext = (name.split('.').pop() || 'mp4').toLowerCase();
      const fileName = 'cover_' + t.id + '_' + Date.now() + '.' + ext;
      let url = '';
      if (isFromPicker && fileOrObj.data) {
        url = await saveBinaryFileNative(fileName, fileOrObj.data, true);
      } else if (!isFromPicker) {
        url = await saveBinaryFileNative(fileName, fileOrObj, false);
      }
      t.cover = url;
      t.coverType = 'video';
      t.coverFile = fileName;
      persistTrackIndex();
      updateCoverUI();
      updateSystemNotification(t, !audio.paused);
    } else {
      let dataUrl = '';
      if (isFromPicker && fileOrObj.data) {
        const mime = fileOrObj.mimeType || 'image/jpeg';
        dataUrl = 'data:' + mime + ';base64,' + fileOrObj.data;
      } else {
        dataUrl = await new Promise(res => {
          const r = new FileReader();
          r.onload = ev => res(ev.target.result);
          r.readAsDataURL(fileOrObj);
        });
      }
      t.cover = dataUrl;
      t.coverType = 'image';
      t.coverFile = '';
      persistTrackIndex();
      updateCoverUI();
      updateSystemNotification(t, !audio.paused);
    }
  }

  document.getElementById('fp-art-box').onclick = async () => {
    if (currentIndex < 0) return;
    const FilePicker = getCapPlugin('FilePicker');
    if (FilePicker && FilePicker.pickFiles) {
      try {
        const res = await FilePicker.pickFiles({ types: ['image/*', 'video/*'], limit: 1, readData: true });
        const f = res && res.files && res.files[0];
        if (f && f.data) {
          await setTrackCoverMedia(f, true);
          return;
        }
      } catch (e) {}
    }
    document.getElementById('cover-input').click();
  };

  document.getElementById('cover-input').onchange = async e => {
    const f = e.target.files[0];
    if (f) await setTrackCoverMedia(f, false);
    e.target.value = '';
  };

  function fmt(sec) { if (!isFinite(sec)) return '0:00'; return Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0'); }

  const fpSeek = document.getElementById('fp-seek');
  audio.ontimeupdate = () => {
    if (!audio.duration) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    fpSeek.value = pct;
    document.getElementById('mini-fill').style.width = pct + '%';
    document.getElementById('mini-cur').textContent = fmt(audio.currentTime);
    document.getElementById('mini-dur').textContent = fmt(audio.duration);
    document.getElementById('fp-cur').textContent = fmt(audio.currentTime);
    document.getElementById('fp-dur').textContent = fmt(audio.duration);
  };
  fpSeek.oninput = () => { if (audio.duration) audio.currentTime = (fpSeek.value / 100) * audio.duration; };

  const themeSheet = document.getElementById('theme-sheet'), fxSheet = document.getElementById('fx-sheet');
  document.getElementById('open-theme-btn').onclick = () => themeSheet.classList.add('open');
  document.getElementById('close-theme-btn').onclick = () => themeSheet.classList.remove('open');
  themeSheet.onclick = e => { if (e.target === themeSheet) themeSheet.classList.remove('open'); };
  document.getElementById('open-fx-btn').onclick = () => fxSheet.classList.add('open');
  document.getElementById('close-fx-btn').onclick = () => fxSheet.classList.remove('open');
  fxSheet.onclick = e => { if (e.target === fxSheet) fxSheet.classList.remove('open'); };

  document.getElementById('lang-ru-btn').onclick = () => applyLanguage('ru', true);
  document.getElementById('lang-en-btn').onclick = () => applyLanguage('en', true);

  document.querySelectorAll('.fx-tab').forEach(tab => {
    tab.onclick = () => {
      document.querySelectorAll('.fx-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.fx-pane').forEach(p => p.classList.remove('active'));
      tab.classList.add('active'); document.getElementById('pane-' + tab.dataset.fx).classList.add('active');
    };
  });

  function hexToRgbTriplet(hex) {
    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    return r + ',' + g + ',' + b;
  }

  function applyTheme(th, shouldSave = true) {
    document.documentElement.style.setProperty('--bg', th.bg);
    document.documentElement.style.setProperty('--panel-rgb', hexToRgbTriplet(th.panel));
    document.documentElement.style.setProperty('--ui-opacity', th.uiOpacity);
    document.documentElement.style.setProperty('--accent', th.accent);
    document.documentElement.style.setProperty('--text', th.text);
    document.documentElement.style.setProperty('--grad-c1', th.gradC1);
    document.documentElement.style.setProperty('--grad-c2', th.gradC2);
    document.documentElement.style.setProperty('--grad-strength', th.gradStrength);
    document.documentElement.style.setProperty('--glow-strength', th.glow + 'px');
    document.documentElement.style.setProperty('--glow-opacity', th.glowOp);
    document.documentElement.style.setProperty('--blur', th.blur + 'px');
    document.documentElement.style.setProperty('--dim', th.dim);

    document.getElementById('ui-op-slider').value = th.uiOpacity;
    document.getElementById('ui-op-val').textContent = Math.round(th.uiOpacity * 100) + '%';
    document.getElementById('grad-str-slider').value = th.gradStrength;
    document.getElementById('grad-str-val').textContent = Math.round(th.gradStrength * 100) + '%';
    document.getElementById('col-grad1').value = th.gradC1;
    document.getElementById('col-grad2').value = th.gradC2;

    document.getElementById('col-bg').value = th.bg; document.getElementById('col-panel').value = th.panel;
    document.getElementById('col-accent').value = th.accent; document.getElementById('col-text').value = th.text;
    document.getElementById('glow-slider').value = th.glow; document.getElementById('glow-val').textContent = th.glow + ' px';
    document.getElementById('glow-op-slider').value = th.glowOp; document.getElementById('glow-op-val').textContent = Math.round(th.glowOp * 100) + '%';
    document.getElementById('blur-slider').value = th.blur; document.getElementById('blur-val').textContent = th.blur + ' px';
    document.getElementById('dim-slider').value = th.dim; document.getElementById('dim-val').textContent = Math.round(th.dim * 100) + '%';

    const wLayer = document.getElementById('wallpaper-layer');
    const fpLayer = document.getElementById('fp-bg-clone');
    const wVid = document.getElementById('wallpaper-video');
    const fpVid = document.getElementById('fp-bg-video');

    if (th.wallpaper && th.wallpaperType === 'video') {
      wLayer.style.backgroundImage = 'none';
      fpLayer.style.backgroundImage = 'none';
      wVid.src = th.wallpaper;
      fpVid.src = th.wallpaper;
      wVid.style.display = 'block';
      fpVid.style.display = 'block';
      wVid.play().catch(() => {});
      fpVid.play().catch(() => {});
    } else {
      wVid.pause(); fpVid.pause();
      wVid.style.display = 'none'; fpVid.style.display = 'none';
      const urlVal = th.wallpaper ? 'url(' + th.wallpaper + ')' : 'none';
      wLayer.style.backgroundImage = urlVal;
      fpLayer.style.backgroundImage = urlVal;
    }

    if (shouldSave) {
      const toSave = { ...th };
      if (toSave.wallpaperType === 'video') toSave.wallpaper = '';
      saveKV(THEME_KEY, toSave);
    }
  }

  document.getElementById('ui-op-slider').oninput = e => { currentTheme.uiOpacity = parseFloat(e.target.value); applyTheme(currentTheme, true); };
  document.getElementById('grad-str-slider').oninput = e => { currentTheme.gradStrength = parseFloat(e.target.value); applyTheme(currentTheme, true); };
  document.getElementById('col-grad1').oninput = e => { currentTheme.gradC1 = e.target.value; applyTheme(currentTheme, true); };
  document.getElementById('col-grad2').oninput = e => { currentTheme.gradC2 = e.target.value; applyTheme(currentTheme, true); };

  ['col-bg', 'col-panel', 'col-accent', 'col-text'].forEach(id => {
    document.getElementById(id).oninput = e => { currentTheme[id.replace('col-', '')] = e.target.value; applyTheme(currentTheme, true); };
  });
  document.getElementById('glow-slider').oninput = e => { currentTheme.glow = parseInt(e.target.value); applyTheme(currentTheme, true); };
  document.getElementById('glow-op-slider').oninput = e => { currentTheme.glowOp = parseFloat(e.target.value); applyTheme(currentTheme, true); };
  document.getElementById('blur-slider').oninput = e => { currentTheme.blur = parseInt(e.target.value); applyTheme(currentTheme, true); };
  document.getElementById('dim-slider').oninput = e => { currentTheme.dim = parseFloat(e.target.value); applyTheme(currentTheme, true); };

  async function setWallpaperMedia(fileOrObj, isFromPicker = false) {
    if (currentTheme.wallpaperFile) await deleteNativeFile(currentTheme.wallpaperFile);

    const name = fileOrObj.name || 'wallpaper';
    const isVid = isVideoFileName(name) || (fileOrObj.type && fileOrObj.type.startsWith('video/')) || (fileOrObj.mimeType && fileOrObj.mimeType.startsWith('video/'));

    if (isVid) {
      const ext = (name.split('.').pop() || 'mp4').toLowerCase();
      const fileName = 'wall_' + Date.now() + '.' + ext;
      let url = '';
      if (isFromPicker && fileOrObj.data) {
        url = await saveBinaryFileNative(fileName, fileOrObj.data, true);
      } else if (!isFromPicker) {
        url = await saveBinaryFileNative(fileName, fileOrObj, false);
      }
      currentTheme.wallpaper = url;
      currentTheme.wallpaperType = 'video';
      currentTheme.wallpaperFile = fileName;
      applyTheme(currentTheme, true);
    } else {
      let dataUrl = '';
      if (isFromPicker && fileOrObj.data) {
        const mime = fileOrObj.mimeType || 'image/jpeg';
        dataUrl = 'data:' + mime + ';base64,' + fileOrObj.data;
      } else {
        dataUrl = await new Promise(res => {
          const r = new FileReader();
          r.onload = ev => res(ev.target.result);
          r.readAsDataURL(fileOrObj);
        });
      }
      currentTheme.wallpaper = dataUrl;
      currentTheme.wallpaperType = 'image';
      currentTheme.wallpaperFile = '';
      applyTheme(currentTheme, true);
    }
  }

  document.getElementById('wall-pick-btn').onclick = async () => {
    const FilePicker = getCapPlugin('FilePicker');
    if (FilePicker && FilePicker.pickFiles) {
      try {
        const res = await FilePicker.pickFiles({ types: ['image/*', 'video/*'], limit: 1, readData: true });
        const f = res && res.files && res.files[0];
        if (f && f.data) {
          await setWallpaperMedia(f, true);
          return;
        }
      } catch (e) {}
    }
    document.getElementById('wall-input').click();
  };

  document.getElementById('wall-input').onchange = async e => {
    const f = e.target.files[0];
    if (f) await setWallpaperMedia(f, false);
    e.target.value = '';
  };

  document.getElementById('clear-wall-btn').onclick = async () => {
    if (currentTheme.wallpaperFile) await deleteNativeFile(currentTheme.wallpaperFile);
    currentTheme.wallpaper = '';
    currentTheme.wallpaperType = 'image';
    currentTheme.wallpaperFile = '';
    applyTheme(currentTheme, true);
  };

  document.getElementById('reset-theme-btn').onclick = async () => {
    if (currentTheme.wallpaperFile) await deleteNativeFile(currentTheme.wallpaperFile);
    const keptFont = currentTheme.fontMeta;
    currentTheme = { ...defaultTheme, fontMeta: keptFont };
    applyTheme(currentTheme, true);
  };

  applyTheme(currentTheme, false);
  renderEqUI();
  renderTrackList();

  async function bootstrap() {
    try {
      const savedLang = await loadKV('meray_lang_v3', 'ru');
      const savedTheme = await loadKV(THEME_KEY, defaultTheme);
      currentTheme = { ...defaultTheme, ...savedTheme };
      if (currentTheme.wallpaperType === 'video' && currentTheme.wallpaperFile) {
        currentTheme.wallpaper = await resolveNativeFileUrl(currentTheme.wallpaperFile);
      }
      applyTheme(currentTheme, false);
      applyLanguage(savedLang, false);
      if (currentTheme.fontMeta) await applyCustomFont(currentTheme.fontMeta, false);

      const savedFavs = await loadKV('meray_favs_v3', []);
      favSet = new Set(savedFavs);

      const savedFx = await loadKV('meray_fx_v3', fxState);
      fxState = { ...fxState, ...savedFx };
      speedSlider.value = fxState.speed; pitchSlider.value = fxState.pitch; linkPitchChk.checked = fxState.linkPitch;
      revMix.value = fxState.revMix; revDelay.value = fxState.revDelay; revDecay.value = fxState.revDecay;
      renderEqUI(); updateSpeedPitch(false); updateReverb(false);

      const metaList = await loadKV('meray_tracks_meta_v4', []);
      tracks = [];
      for (const meta of metaList) {
        const url = await resolveNativeFileUrl('audio_' + meta.id + '.bin');
        if (url) {
          let coverUrl = meta.cover || '';
          if (meta.coverType === 'video' && meta.coverFile) {
            coverUrl = await resolveNativeFileUrl(meta.coverFile);
          }
          tracks.push({
            id: meta.id, full: meta.full, title: meta.title, artist: meta.artist,
            url, cover: coverUrl, coverType: meta.coverType || 'image', coverFile: meta.coverFile || ''
          });
        }
      }

      const lastTrackId = await loadKV('meray_last_track_v3', null);
      if (lastTrackId) {
        const foundIdx = tracks.findIndex(t => t.id === lastTrackId);
        if (foundIdx >= 0) {
          currentIndex = foundIdx;
          const t = tracks[foundIdx];
          audio.src = t.url;
          document.getElementById('mini-title').textContent = t.full;
          document.getElementById('fp-title').textContent = t.title;
          document.getElementById('fp-artist').textContent = t.artist;
          updateFavButton(); updateCoverUI();
        }
      }
      renderTrackList();
    } catch (err) {
      renderTrackList();
    }
  }

  bootstrap();
})();


const revMix = document.getElementById('rev-mix-slider');
const revDelay = document.getElementById('rev-delay-slider');
const revDecay = document.getElementById('rev-decay-slider');
