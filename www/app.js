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

const revMix = document.getElementById('rev-mix-slider');
const revDelay = document.getElementById('rev-delay-slider');
const revDecay = document.getElementById('rev-decay-slider');
