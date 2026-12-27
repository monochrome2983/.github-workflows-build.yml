window.MerayCore = (function() {
  let currentLang = 'ru';

  const I18N = {
    ru: {
      allTracks: 'Все треки', favorites: 'Избранное', addFiles: '+ Добавить файлы',
      searchPlaceholder: 'Поиск по названию трека...', emptyLibrary: 'Нажми «+ Добавить файлы», чтобы загрузить музыку',
      nothingFound: 'Ничего не найдено', noTrack: 'Нет активного трека', cover: 'Обложка (фото / видео)',
      defaultTitle: 'название песни', defaultArtist: 'автор', unknownArtist: 'Неизвестный исполнитель',
      themeTitle: 'Оформление и свечение', language: 'Язык / Language', customFont: 'Свой шрифт',
      fontDefault: 'Системный', uploadFont: 'Загрузить шрифт (.ttf/.otf/.woff)', resetFont: 'Сбросить шрифт',
      uiOpacity: 'Непрозрачность интерфейса', gradStrength: 'Сила градиента активного трека',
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
      uiOpacity: 'Interface opacity', gradStrength: 'Active track gradient strength',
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

  function tStr(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.ru[key] || key;
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'ru';
    return currentLang;
  }

  function getLang() {
    return currentLang;
  }

  function withTimeout(promise, ms, fallbackVal) {
    return Promise.race([promise, new Promise(resolve => setTimeout(() => resolve(fallbackVal), ms))]);
  }

  function getCapPlugin(name) {
    return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) || null;
  }

  async function saveKV(key, val) {
    const json = JSON.stringify(val);
    try { localStorage.setItem(key, json); } catch (e) {}
    const Prefs = getCapPlugin('Preferences');
    if (Prefs) {
      try { await withTimeout(Prefs.set({ key: key, value: json }), 800, null); } catch (e) {}
    }
    const FS = getCapPlugin('Filesystem');
    if (FS) {
      try { await withTimeout(FS.writeFile({ path: 'meray_kv_' + key + '.json', data: json, directory: 'DATA', encoding: 'utf8' }), 800, null); } catch (e) {}
    }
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
    try {
      const ls = localStorage.getItem(key);
      if (ls) return JSON.parse(ls);
    } catch (e) {}
    return fallback;
  }

  function fileToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = reader.result;
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function saveBinaryFileNative(fileName, fileOrBase64, isBase64) {
    const FS = getCapPlugin('Filesystem');
    if (!FS || !window.Capacitor || !window.Capacitor.convertFileSrc) {
      return isBase64 ? ('data:application/octet-stream;base64,' + fileOrBase64) : URL.createObjectURL(fileOrBase64);
    }
    try {
      const base64 = isBase64 ? fileOrBase64 : await fileToBase64(fileOrBase64);
      const written = await withTimeout(FS.writeFile({ path: fileName, data: base64, directory: 'DATA' }), 8000, null);
      if (written && written.uri) return window.Capacitor.convertFileSrc(written.uri);
    } catch (e) {}
    return isBase64 ? '' : URL.createObjectURL(fileOrBase64);
  }

  async function copyNativeFile(sourceUri, destFileName) {
    const FS = getCapPlugin('Filesystem');
    if (!FS || !window.Capacitor || !window.Capacitor.convertFileSrc) return '';
    // 1. Try direct native copy
    try {
      await withTimeout(FS.copy({ from: sourceUri, to: destFileName, toDirectory: 'DATA' }), 3000, null);
      const res = await withTimeout(FS.getUri({ path: destFileName, directory: 'DATA' }), 800, null);
      if (res && res.uri) return window.Capacitor.convertFileSrc(res.uri);
    } catch (e) {}
    // 2. Fallback: stream via Capacitor WebView bridge (works with all Android content:// URIs)
    try {
      const webUrl = window.Capacitor.convertFileSrc(sourceUri);
      const response = await fetch(webUrl);
      const blob = await response.blob();
      const savedUrl = await saveBinaryFileNative(destFileName, blob, false);
      if (savedUrl) return savedUrl;
      return webUrl;
    } catch (e) {}
    return '';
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

  function isAudioFile(name, type) {
    const clean = (name || '').toLowerCase();
    const exts = ['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.opus'];
    return (type && type.startsWith('audio/')) || exts.some(ext => clean.endsWith(ext));
  }

  function isVideoFile(name, type) {
    const clean = (name || '').toLowerCase();
    const exts = ['.mp4', '.webm', '.mov', '.mkv', '.avi', '.m4v', '.3gp'];
    return (type && type.startsWith('video/')) || exts.some(ext => clean.endsWith(ext));
  }

  function parseTrackName(rawName) {
    const dotIdx = rawName.lastIndexOf('.');
    const clean = dotIdx > 0 ? rawName.slice(0, dotIdx) : rawName;
    const seps = [' - ', ' – ', ' — '];
    for (const sep of seps) {
      const idx = clean.indexOf(sep);
      if (idx > 0) {
        return {
          artist: clean.slice(0, idx).trim(),
          title: clean.slice(idx + sep.length).trim(),
          full: clean
        };
      }
    }
    return { artist: tStr('unknownArtist'), title: clean, full: clean };
  }

  return {
    tStr, setLang, getLang, withTimeout, getCapPlugin,
    saveKV, loadKV, fileToBase64, saveBinaryFileNative, copyNativeFile,
    resolveNativeFileUrl, deleteNativeFile, isAudioFile, isVideoFile, parseTrackName
  };
})();
