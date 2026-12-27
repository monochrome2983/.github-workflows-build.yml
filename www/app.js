(function() {
  const C = window.MerayCore;
  const audio = document.getElementById('audio-el');
  let tracks = [];
  let currentIndex = -1;
  let editingTrackIndex = -1;
  let filterMode = 'all';
  let isShuffle = false;
  let isRepeat = false;

  const THEME_KEY = 'meray_theme_v5';
  const defaultTheme = {
    bg: '#0c0d12', panel: '#161822', accent: '#ffffff', text: '#f4f5f8',
    uiOpacity: 0.85, gradC1: '#6366f1', gradC2: '#ec4899', gradStrength: 0.45,
    glow: 18, glowOp: 0.35, blur: 12, dim: 0.60,
    wallpaper: '', wallpaperType: 'image', wallpaperFile: '', fontMeta: null
  };
  let currentTheme = { ...defaultTheme };

  function persistTrackIndex() {
    const metaList = tracks.map(t => ({
      id: t.id, full: t.full, title: t.title, artist: t.artist,
      cover: t.cover || '', coverType: t.coverType || 'image', coverFile: t.coverFile || ''
    }));
    C.saveKV('meray_tracks_meta_v4', metaList);
  }

  function applyLanguage(lang, shouldSave) {
    const activeLang = C.setLang(lang);
    document.documentElement.lang = activeLang;
    document.getElementById('lang-ru-btn').classList.toggle('active', activeLang === 'ru');
    document.getElementById('lang-en-btn').classList.toggle('active', activeLang === 'en');
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = C.tStr(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = C.tStr(el.dataset.i18nPlaceholder); });
    if (currentIndex < 0) {
      document.getElementById('mini-title').textContent = C.tStr('noTrack');
      document.getElementById('fp-title').textContent = C.tStr('defaultTitle');
      document.getElementById('fp-artist').textContent = C.tStr('defaultArtist');
    }
    const fontMeta = currentTheme.fontMeta;
    document.getElementById('font-name-val').textContent = (fontMeta && fontMeta.name) ? fontMeta.name : C.tStr('fontDefault');
    updateReverb(false);
    renderTrackList();
    if (shouldSave) C.saveKV('meray_lang_v3', activeLang);
  }

  async function applyCustomFont(fontMeta, shouldSave) {
    const styleEl = document.getElementById('custom-font-style');
    const nameEl = document.getElementById('font-name-val');
    if (!fontMeta || !fontMeta.path) {
      styleEl.textContent = '';
      document.documentElement.style.setProperty('--app-font', '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif');
      nameEl.textContent = C.tStr('fontDefault');
      currentTheme.fontMeta = null;
      if (shouldSave) C.saveKV(THEME_KEY, currentTheme);
      return;
    }
    let fontUrl = fontMeta.dataUrl || await C.resolveNativeFileUrl(fontMeta.path);
    if (fontUrl) {
      const fam = 'MerayFont_' + (fontMeta.id || 'user');
      styleEl.textContent = "@font-face { font-family: '" + fam + "'; src: url('" + fontUrl + "'); font-display: swap; }";
      document.documentElement.style.setProperty('--app-font', "'" + fam + "', -apple-system, sans-serif");
      nameEl.textContent = fontMeta.name || C.tStr('fontDefault');
      currentTheme.fontMeta = { id: fontMeta.id, name: fontMeta.name, path: fontMeta.path };
      if (shouldSave) C.saveKV(THEME_KEY, currentTheme);
    }
  }

  document.getElementById('font-pick-btn').onclick = async () => {
    const FP = C.getCapPlugin('FilePicker');
    if (FP && FP.pickFiles) {
      try {
        const res = await FP.pickFiles({ limit: 1, readData: false });
        const f = res && res.files && res.files[0];
        if (f && f.path) {
          const id = 'font_' + Date.now();
          const name = f.name || 'custom.ttf';
          const ext = (name.split('.').pop() || 'ttf').toLowerCase();
          const path = id + '.' + ext;
          const url = await C.copyNativeFile(f.path, path);
          if (url) { await applyCustomFont({ id, name, path, dataUrl: url }, true); return; }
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
      const base64 = await C.fileToBase64(f);
      await C.saveBinaryFileNative(path, base64, true);
      await applyCustomFont({ id, name: f.name, path, dataUrl: 'data:font/' + ext + ';base64,' + base64 }, true);
    }
    e.target.value = '';
  };
  document.getElementById('font-reset-btn').onclick = () => applyCustomFont(null, true);

  // ==========================================
  // MULTIPLE AUDIO IMPORT (NO MEMORY LIMIT)
  // ==========================================
  document.getElementById('add-files-btn').onclick = async () => {
    const FP = C.getCapPlugin('FilePicker');
    if (FP && FP.pickFiles) {
      try {
        const res = await FP.pickFiles({
          types: ['audio/*'],
          multiple: true,
          readData: false
        });
        const picked = (res && res.files) || [];
        if (picked.length > 0) {
          for (const f of picked) {
            const name = f.name || 'track.mp3';
            if (!C.isAudioFile(name, f.mimeType)) continue;
            const parsed = C.parseTrackName(name);
            const id = 'trk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
            let url = '';
            if (f.path) {
              url = await C.copyNativeFile(f.path, 'audio_' + id + '.bin');
              if (!url && window.Capacitor && window.Capacitor.convertFileSrc) {
                url = window.Capacitor.convertFileSrc(f.path);
              }
            }
            if (url) {
              tracks.push({ id, full: parsed.full, title: parsed.title, artist: parsed.artist, url, cover: '', coverType: 'image', coverFile: '' });
            }
          }
          persistTrackIndex();
          renderTrackList();
          if (currentIndex === -1 && tracks.length > 0) playTrack(0);
          return;
        }
      } catch (e) {}
    }
    document.getElementById('files-input').click();
  };

  document.getElementById('files-input').onchange = async e => {
    const files = Array.from(e.target.files).filter(f => C.isAudioFile(f.name, f.type));
    for (const file of files) {
      const parsed = C.parseTrackName(file.name);
      const id = 'trk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      const url = await C.saveBinaryFileNative('audio_' + id + '.bin', file, false);
      tracks.push({ id, full: parsed.full, title: parsed.title, artist: parsed.artist, url, cover: '', coverType: 'image', coverFile: '' });
    }
    if (files.length) { persistTrackIndex(); renderTrackList(); if (currentIndex === -1 && tracks.length > 0) playTrack(0); }
    e.target.value = '';
  };

  // ==========================================
  // NATIVE NOTIFICATION & FOREGROUND SERVICE
  // ==========================================
  let notifPermRequested = false;
  async function ensureNotificationPermission() {
    if (notifPermRequested) return;
    notifPermRequested = true;
    const FSvc = C.getCapPlugin('ForegroundService');
    if (FSvc && FSvc.requestPermissions) {
      try { await C.withTimeout(FSvc.requestPermissions(), 2000, null); } catch (e) {}
    }
    if (window.Notification && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (e) {}
    }
  }

  let mcReady = false;
  async function updateSystemNotification(track, isPlaying) {
    if (!track) return;
    await ensureNotificationPermission();

    const imgCover = (track.coverType === 'image' && track.cover) ? track.cover : '';
    const statusText = isPlaying
      ? (C.getLang() === 'en' ? 'Playing • ' : 'Играет • ') + track.artist
      : (C.getLang() === 'en' ? 'Paused • ' : 'Пауза • ') + track.artist;

    const FSvc = C.getCapPlugin('ForegroundService');
    if (FSvc) {
      try {
        if (isPlaying && FSvc.startForegroundService) {
          await FSvc.startForegroundService({
            id: 7701, title: track.title, body: statusText, smallIcon: 'ic_launcher',
            buttons: [{ id: 1, title: '⏮' }, { id: 2, title: '⏸' }, { id: 3, title: '⏭' }]
          });
        } else if (!isPlaying && FSvc.updateForegroundService) {
          await FSvc.updateForegroundService({
            id: 7701, title: track.title, body: statusText, smallIcon: 'ic_launcher',
            buttons: [{ id: 1, title: '⏮' }, { id: 2, title: '▶' }, { id: 3, title: '⏭' }]
          });
        }
      } catch (e) {}
    }

    const MC = window.MusicControls || (window.cordova && window.cordova.plugins && window.cordova.plugins.MusicControls);
    if (MC) {
      if (!mcReady) {
        mcReady = true;
        MC.subscribe(act => {
          let msg = act;
          try { msg = JSON.parse(act).message; } catch (e) {}
          if (msg === 'music-controls-pause') { audio.pause(); updatePlayIcons(false); }
          else if (msg === 'music-controls-play') { audio.play(); updatePlayIcons(true); }
          else if (msg === 'music-controls-next') nextTrack();
          else if (msg === 'music-controls-previous') prevTrack();
          else if (msg === 'music-controls-destroy') { audio.pause(); updatePlayIcons(false); }
        });
        MC.listen();
      }
      try {
        MC.create({
          track: track.title, artist: statusText, album: 'Meray', cover: imgCover,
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
          title: track.title, artist: statusText, album: 'Meray',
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

  function saveFxState() { C.saveKV('meray_fx_v3', fxState); }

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
    eqNodes.forEach((n, i) => {
      if (fxState.eqMode === 5) {
        n.frequency.value = i < 5 ? FREQS_5[i] : FREQS_10[i];
        n.gain.value = i < 5 ? fxState.eqGains5[i] : 0;
      } else {
        n.frequency.value = FREQS_10[i];
        n.gain.value = fxState.eqGains10[i];
      }
    });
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
      band.innerHTML = '<div class="eq-lbl" id="eq-v-' + idx + '">' + (gains[idx] > 0 ? '+' + gains[idx] : gains[idx]) + '</div><div class="eq-wrap"><input type="range" min="-12" max="12" step="0.5" value="' + gains[idx] + '"></div><div class="eq-lbl">' + lbl + '</div>';
      band.querySelector('input').oninput = e => {
        const v = parseFloat(e.target.value);
        gains[idx] = v;
        document.getElementById('eq-v-' + idx).textContent = v > 0 ? '+' + v : v;
        applyEqToNodes(); saveFxState();
      };
      grid.appendChild(band);
    });
  }

  document.getElementById('eq-5-btn').onclick = () => { fxState.eqMode = 5; renderEqUI(); applyEqToNodes(); saveFxState(); };
  document.getElementById('eq-10-btn').onclick = () => { fxState.eqMode = 10; renderEqUI(); applyEqToNodes(); saveFxState(); };
  document.getElementById('eq-reset-btn').onclick = () => { fxState.eqGains5 = [0,0,0,0,0]; fxState.eqGains10 = [0,0,0,0,0,0,0,0,0,0]; renderEqUI(); applyEqToNodes(); saveFxState(); };

  window.applyEqPreset = function(p) {
    const p5 = { flat:[0,0,0,0,0], bass:[8,5,0,-1,1], vocal:[-2,1,5,4,1], club:[6,3,-2,3,6] };
    const p10 = { flat:[0,0,0,0,0,0,0,0,0,0], bass:[9,7,5,2,0,-1,0,1,2,2], vocal:[-3,-2,0,2,4,5,4,3,1,0], club:[7,5,3,0,-2,-1,2,4,6,7] };
    fxState.eqGains5 = [...p5[p]]; fxState.eqGains10 = [...p10[p]];
    renderEqUI(); applyEqToNodes(); saveFxState();
  };

  const speedSlider = document.getElementById('speed-slider');
  const pitchSlider = document.getElementById('pitch-slider');
  const linkPitchChk = document.getElementById('link-pitch-chk');

  function updateSpeedPitch(shouldSave) {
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

  function updateReverb(shouldSave) {
    const m = parseFloat(revMix.value), d = parseFloat(revDelay.value), c = parseFloat(revDecay.value);
    fxState.revMix = m; fxState.revDelay = d; fxState.revDecay = c;
    document.getElementById('rev-mix-val').textContent = Math.round(m * 100) + '%';
    document.getElementById('rev-delay-val').textContent = d.toFixed(2) + ' ' + C.tStr('secUnit');
    document.getElementById('rev-decay-val').textContent = Math.round(c * 100) + '%';
    if (audioCtx) { wetGain.gain.value = m; dryGain.gain.value = 1 - m * 0.35; delayNode.delayTime.value = d; feedbackGain.gain.value = c; }
    if (shouldSave) saveFxState();
  }
  window.applyReverbPreset = function(m, d, c) { revMix.value = m; revDelay.value = d; revDecay.value = c; updateReverb(true); };
  revMix.oninput = () => updateReverb(true);
  revDelay.oninput = () => updateReverb(true);
  revDecay.oninput = () => updateReverb(true);

  function openTrackEditModal(idx) {
    if (idx < 0 || idx >= tracks.length) return;
    editingTrackIndex = idx;
    document.getElementById('edit-title-input').value = tracks[idx].title;
    document.getElementById('edit-artist-input').value = tracks[idx].artist;
    document.getElementById('track-edit-sheet').classList.add('open');
  }
  document.getElementById('close-edit-btn').onclick = () => document.getElementById('track-edit-sheet').classList.remove('open');
  document.getElementById('track-edit-sheet').onclick = e => { if (e.target.id === 'track-edit-sheet') document.getElementById('track-edit-sheet').classList.remove('open'); };

  document.getElementById('save-track-edit-btn').onclick = () => {
    if (editingTrackIndex < 0 || editingTrackIndex >= tracks.length) return;
    const t = tracks[editingTrackIndex];
    t.title = document.getElementById('edit-title-input').value.trim() || t.title;
    t.artist = document.getElementById('edit-artist-input').value.trim() || C.tStr('unknownArtist');
    t.full = t.artist + ' - ' + t.title;
    persistTrackIndex(); renderTrackList();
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
      list.innerHTML = '<div style="text-align:center; padding:45px 16px; color:var(--text-sec); font-size:13px;">' + C.tStr('emptyLibrary') + '</div>';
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

      let pressTimer = null, longFired = false;
      const startPress = () => {
        longFired = false; item.classList.add('pressing');
        pressTimer = setTimeout(() => { longFired = true; item.classList.remove('pressing'); if (navigator.vibrate) navigator.vibrate(40); openTrackEditModal(idx); }, 3000);
      };
      const cancelPress = () => { item.classList.remove('pressing'); if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } };

      titleDiv.addEventListener('touchstart', startPress, { passive: true });
      titleDiv.addEventListener('touchend', cancelPress);
      titleDiv.addEventListener('touchmove', cancelPress);
      titleDiv.addEventListener('touchcancel', cancelPress);
      titleDiv.addEventListener('mousedown', startPress);
      titleDiv.addEventListener('mouseup', cancelPress);
      titleDiv.addEventListener('mouseleave', cancelPress);
      titleDiv.onclick = () => { if (!longFired) playTrack(idx); };

      const delBtn = document.createElement('button');
      delBtn.className = 'del-track-btn'; delBtn.textContent = '✕';
      delBtn.onclick = ev => {
        ev.stopPropagation();
        C.deleteNativeFile('audio_' + t.id + '.bin');
        if (t.coverFile) C.deleteNativeFile(t.coverFile);
        favSet.delete(t.id); C.saveKV('meray_favs_v3', Array.from(favSet));
        tracks.splice(idx, 1); persistTrackIndex();
        if (currentIndex === idx) { audio.pause(); currentIndex = -1; document.getElementById('mini-title').textContent = C.tStr('noTrack'); updatePlayIcons(false); }
        else if (currentIndex > idx) currentIndex--;
        renderTrackList();
      };
      item.appendChild(titleDiv); item.appendChild(delBtn); list.appendChild(item);
    });
    if (shown === 0) list.innerHTML = '<div style="text-align:center;padding:30px;color:var(--text-sec);font-size:13px;">' + C.tStr('nothingFound') + '</div>';
  }

  document.getElementById('search-input').oninput = renderTrackList;
  document.getElementById('filter-all-btn').onclick = () => { filterMode = 'all'; document.getElementById('filter-all-btn').classList.add('active'); document.getElementById('filter-fav-btn').classList.remove('active'); renderTrackList(); };
  document.getElementById('filter-fav-btn').onclick = () => { filterMode = 'fav'; document.getElementById('filter-fav-btn').classList.add('active'); document.getElementById('filter-all-btn').classList.remove('active'); renderTrackList(); };

  function updatePlayIcons(isPlaying) {
    document.getElementById('fp-play-icon').innerHTML = isPlaying ? '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"></path>' : '<path d="M8 5v14l11-7z"></path>';
    if (currentIndex >= 0) updateSystemNotification(tracks[currentIndex], isPlaying);
  }

  function updateFavButton() {
    const btn = document.getElementById('fp-fav-btn'), svg = btn.querySelector('svg');
    if (currentIndex >= 0 && favSet.has(tracks[currentIndex].id)) { btn.classList.add('active'); svg.setAttribute('fill', 'currentColor'); }
    else { btn.classList.remove('active'); svg.setAttribute('fill', 'none'); }
  }

  function updateCoverUI() {
    const img = document.getElementById('fp-art-img'), vid = document.getElementById('fp-art-video'), ph = document.getElementById('fp-art-placeholder');
    const t = currentIndex >= 0 ? tracks[currentIndex] : null;
    if (t && t.cover) {
      ph.style.display = 'none';
      if (t.coverType === 'video') { img.style.display = 'none'; vid.src = t.cover; vid.style.display = 'block'; vid.play().catch(() => {}); }
      else { vid.pause(); vid.style.display = 'none'; img.src = t.cover; img.style.display = 'block'; }
    } else { vid.pause(); vid.style.display = 'none'; img.style.display = 'none'; ph.style.display = 'flex'; }
  }

  function playTrack(idx) {
    if (idx < 0 || idx >= tracks.length) return;
    initAudioEngine();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    currentIndex = idx;
    const t = tracks[idx];
    audio.src = t.url;
    updateSpeedPitch(false); updateReverb(false); audio.play();
    document.getElementById('mini-title').textContent = t.full;
    document.getElementById('fp-title').textContent = t.title;
    document.getElementById('fp-artist').textContent = t.artist;
    updatePlayIcons(true); updateFavButton(); updateCoverUI(); renderTrackList();
    C.saveKV('meray_last_track_v3', t.id);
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
    C.saveKV('meray_favs_v3', Array.from(favSet)); updateFavButton(); renderTrackList();
  };

  // ==========================================
  // MEDIA PICKER FOR COVER (GALLERY PHOTO/VIDEO)
  // ==========================================
  async function savePickedMediaFile(f, prefix) {
    const name = f.name || (prefix + '_' + Date.now());
    const isVid = C.isVideoFile(name, f.mimeType || f.type);
    const ext = (name.split('.').pop() || (isVid ? 'mp4' : 'jpg')).toLowerCase();
    const fileName = prefix + '_' + Date.now() + '.' + ext;
    let url = '';
    if (f.path) {
      url = await C.copyNativeFile(f.path, fileName);
      if (!url && window.Capacitor && window.Capacitor.convertFileSrc) url = window.Capacitor.convertFileSrc(f.path);
    } else if (f.data) {
      url = await C.saveBinaryFileNative(fileName, f.data, true);
    } else if (f instanceof File || f instanceof Blob) {
      url = await C.saveBinaryFileNative(fileName, f, false);
    }
    return { url, isVid, fileName };
  }

  document.getElementById('fp-art-box').onclick = async () => {
    if (currentIndex < 0) return;
    const FP = C.getCapPlugin('FilePicker');
    if (FP) {
      try {
        const res = FP.pickMedia
          ? await FP.pickMedia({ multiple: false, readData: false })
          : await FP.pickFiles({ multiple: false, readData: false });
        const f = res && res.files && res.files[0];
        if (f && (f.path || f.data)) {
          const t = tracks[currentIndex];
          if (t.coverFile) await C.deleteNativeFile(t.coverFile);
          const saved = await savePickedMediaFile(f, 'cover_' + t.id);
          if (saved.url) {
            t.cover = saved.url;
            t.coverType = saved.isVid ? 'video' : 'image';
            t.coverFile = saved.fileName;
            persistTrackIndex(); updateCoverUI(); updateSystemNotification(t, !audio.paused);
            return;
          }
        }
      } catch (e) {}
    }
    document.getElementById('cover-input').click();
  };

  document.getElementById('cover-input').onchange = async e => {
    const f = e.target.files[0];
    if (f && currentIndex >= 0) {
      const t = tracks[currentIndex];
      if (t.coverFile) await C.deleteNativeFile(t.coverFile);
      const saved = await savePickedMediaFile(f, 'cover_' + t.id);
      if (saved.url) {
        t.cover = saved.url;
        t.coverType = saved.isVid ? 'video' : 'image';
        t.coverFile = saved.fileName;
        persistTrackIndex(); updateCoverUI(); updateSystemNotification(t, !audio.paused);
      }
    }
    e.target.value = '';
  };

  function fmt(sec) { return isFinite(sec) ? (Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0')) : '0:00'; }
  const fpSeek = document.getElementById('fp-seek');
  audio.ontimeupdate = () => {
    if (!audio.duration) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    fpSeek.value = pct; document.getElementById('mini-fill').style.width = pct + '%';
    document.getElementById('mini-cur').textContent = fmt(audio.currentTime); document.getElementById('mini-dur').textContent = fmt(audio.duration);
    document.getElementById('fp-cur').textContent = fmt(audio.currentTime); document.getElementById('fp-dur').textContent = fmt(audio.duration);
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
    return parseInt(hex.slice(1,3),16) + ',' + parseInt(hex.slice(3,5),16) + ',' + parseInt(hex.slice(5,7),16);
  }

  function applyTheme(th, shouldSave) {
    const s = document.documentElement.style;
    s.setProperty('--bg', th.bg); s.setProperty('--panel-rgb', hexToRgbTriplet(th.panel));
    s.setProperty('--ui-opacity', th.uiOpacity); s.setProperty('--accent', th.accent); s.setProperty('--text', th.text);
    s.setProperty('--grad-c1', th.gradC1); s.setProperty('--grad-c2', th.gradC2); s.setProperty('--grad-strength', th.gradStrength);
    s.setProperty('--glow-strength', th.glow + 'px'); s.setProperty('--glow-opacity', th.glowOp);
    s.setProperty('--blur', th.blur + 'px'); s.setProperty('--dim', th.dim);

    document.getElementById('ui-op-slider').value = th.uiOpacity; document.getElementById('ui-op-val').textContent = Math.round(th.uiOpacity * 100) + '%';
    document.getElementById('grad-str-slider').value = th.gradStrength; document.getElementById('grad-str-val').textContent = Math.round(th.gradStrength * 100) + '%';
    document.getElementById('col-grad1').value = th.gradC1; document.getElementById('col-grad2').value = th.gradC2;
    document.getElementById('col-bg').value = th.bg; document.getElementById('col-panel').value = th.panel;
    document.getElementById('col-accent').value = th.accent; document.getElementById('col-text').value = th.text;
    document.getElementById('glow-slider').value = th.glow; document.getElementById('glow-val').textContent = th.glow + ' px';
    document.getElementById('glow-op-slider').value = th.glowOp; document.getElementById('glow-op-val').textContent = Math.round(th.glowOp * 100) + '%';
    document.getElementById('blur-slider').value = th.blur; document.getElementById('blur-val').textContent = th.blur + ' px';
    document.getElementById('dim-slider').value = th.dim; document.getElementById('dim-val').textContent = Math.round(th.dim * 100) + '%';

    const wLayer = document.getElementById('wallpaper-layer'), fpLayer = document.getElementById('fp-bg-clone');
    const wVid = document.getElementById('wallpaper-video'), fpVid = document.getElementById('fp-bg-video');
    if (th.wallpaper && th.wallpaperType === 'video') {
      wLayer.style.backgroundImage = 'none'; fpLayer.style.backgroundImage = 'none';
      wVid.src = th.wallpaper; fpVid.src = th.wallpaper; wVid.style.display = 'block'; fpVid.style.display = 'block';
      wVid.play().catch(() => {}); fpVid.play().catch(() => {});
    } else {
      wVid.pause(); fpVid.pause(); wVid.style.display = 'none'; fpVid.style.display = 'none';
      const urlVal = th.wallpaper ? 'url(' + th.wallpaper + ')' : 'none';
      wLayer.style.backgroundImage = urlVal; fpLayer.style.backgroundImage = urlVal;
    }
    if (shouldSave) {
      const toSave = { ...th };
      if (toSave.wallpaperFile) toSave.wallpaper = '';
      C.saveKV(THEME_KEY, toSave);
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

  // ==========================================
  // MEDIA PICKER FOR WALLPAPER (GALLERY PHOTO/VIDEO)
  // ==========================================
  document.getElementById('wall-pick-btn').onclick = async () => {
    const FP = C.getCapPlugin('FilePicker');
    if (FP) {
      try {
        const res = FP.pickMedia
          ? await FP.pickMedia({ multiple: false, readData: false })
          : await FP.pickFiles({ multiple: false, readData: false });
        const f = res && res.files && res.files[0];
        if (f && (f.path || f.data)) {
          if (currentTheme.wallpaperFile) await C.deleteNativeFile(currentTheme.wallpaperFile);
          const saved = await savePickedMediaFile(f, 'wall');
          if (saved.url) {
            currentTheme.wallpaper = saved.url;
            currentTheme.wallpaperType = saved.isVid ? 'video' : 'image';
            currentTheme.wallpaperFile = saved.fileName;
            applyTheme(currentTheme, true);
            return;
          }
        }
      } catch (e) {}
    }
    document.getElementById('wall-input').click();
  };

  document.getElementById('wall-input').onchange = async e => {
    const f = e.target.files[0];
    if (f) {
      if (currentTheme.wallpaperFile) await C.deleteNativeFile(currentTheme.wallpaperFile);
      const saved = await savePickedMediaFile(f, 'wall');
      if (saved.url) {
        currentTheme.wallpaper = saved.url;
        currentTheme.wallpaperType = saved.isVid ? 'video' : 'image';
        currentTheme.wallpaperFile = saved.fileName;
        applyTheme(currentTheme, true);
      }
    }
    e.target.value = '';
  };

  document.getElementById('clear-wall-btn').onclick = async () => {
    if (currentTheme.wallpaperFile) await C.deleteNativeFile(currentTheme.wallpaperFile);
    currentTheme.wallpaper = ''; currentTheme.wallpaperType = 'image'; currentTheme.wallpaperFile = ''; applyTheme(currentTheme, true);
  };
  document.getElementById('reset-theme-btn').onclick = async () => {
    if (currentTheme.wallpaperFile) await C.deleteNativeFile(currentTheme.wallpaperFile);
    const keptFont = currentTheme.fontMeta;
    currentTheme = { ...defaultTheme, fontMeta: keptFont }; applyTheme(currentTheme, true);
  };

  applyTheme(currentTheme, false); renderEqUI(); renderTrackList();

  (async function bootstrap() {
    try {
      await ensureNotificationPermission();
      const savedLang = await C.loadKV('meray_lang_v3', 'ru');
      const savedTheme = await C.loadKV(THEME_KEY, defaultTheme);
      currentTheme = { ...defaultTheme, ...savedTheme };
      if (currentTheme.wallpaperFile) currentTheme.wallpaper = await C.resolveNativeFileUrl(currentTheme.wallpaperFile);
      applyTheme(currentTheme, false); applyLanguage(savedLang, false);
      if (currentTheme.fontMeta) await applyCustomFont(currentTheme.fontMeta, false);

      favSet = new Set(await C.loadKV('meray_favs_v3', []));
      fxState = { ...fxState, ...(await C.loadKV('meray_fx_v3', fxState)) };
      speedSlider.value = fxState.speed; pitchSlider.value = fxState.pitch; linkPitchChk.checked = fxState.linkPitch;
      revMix.value = fxState.revMix; revDelay.value = fxState.revDelay; revDecay.value = fxState.revDecay;
      renderEqUI(); updateSpeedPitch(false); updateReverb(false);

      const metaList = await C.loadKV('meray_tracks_meta_v4', []);
      tracks = [];
      for (const meta of metaList) {
        const url = await C.resolveNativeFileUrl('audio_' + meta.id + '.bin');
        if (url) {
          const coverUrl = meta.coverFile ? await C.resolveNativeFileUrl(meta.coverFile) : (meta.cover || '');
          tracks.push({ id: meta.id, full: meta.full, title: meta.title, artist: meta.artist, url, cover: coverUrl, coverType: meta.coverType || 'image', coverFile: meta.coverFile || '' });
        }
      }

      const lastId = await C.loadKV('meray_last_track_v3', null);
      if (lastId) {
        const idx = tracks.findIndex(t => t.id === lastId);
        if (idx >= 0) {
          currentIndex = idx; const t = tracks[idx]; audio.src = t.url;
          document.getElementById('mini-title').textContent = t.full;
          document.getElementById('fp-title').textContent = t.title;
          document.getElementById('fp-artist').textContent = t.artist;
          updateFavButton(); updateCoverUI();
        }
      }
      renderTrackList();
    } catch (e) { renderTrackList(); }
  })();
})();
