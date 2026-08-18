/* ============================================================
   《第101种理由》—— 配音引擎（voice.js）
   - AI 语音文件（assets/voice/<id>.mp3 或内联 window.VOICE_DATA）优先
   - Web Speech API（speechSynthesis）兜底
   - 说话者 → 音色解析与 tools/story_parser.py 完全一致
   - 暴露 window.Voice 供 engine.js 调用
   ============================================================ */
(function () {
  'use strict';

  window.VOICE_DATA = window.VOICE_DATA || {};
  window.SINGLE_FILE = window.SINGLE_FILE || false;

  /* 情绪 -> Web Speech rate/pitch 微调（与 tools/tts.py EMOTION_TUNE 对齐的运行时兜底） */
  const EMOTION_TUNE = {
    cry: { rate: -6, pitch: -8 }, sad: { rate: -5, pitch: -6 }, grief: { rate: -6, pitch: -8 },
    tender: { rate: -3, pitch: 0 }, love: { rate: -4, pitch: 0 }, shy: { rate: -3, pitch: 0 },
    smile: { rate: +2, pitch: 0 }, angry: { rate: +4, pitch: +4 }, firm: { rate: +3, pitch: +4 },
    surprised: { rate: +2, pitch: +4 }, calm: { rate: -2, pitch: 0 }, inner: { rate: -4, pitch: -6 },
    fear: { rate: -2, pitch: -6 }
  };

  /* 说话者 → 音色解析（与 tools/story_parser.py resolve_voice 完全一致） */
  function voiceFor(speaker, actors) {
    speaker = speaker || '';
    const byName = window.VOICE_BY_NAME || {};
    if (speaker in byName) return byName[speaker];
    const chars = window.CHARACTERS || {};
    if (actors) {
      for (let i = 0; i < actors.length; i++) {
        const c = chars[actors[i].char];
        if (c && c.name === speaker && c.voice) return c.voice;
      }
    }
    for (const cid in chars) {
      const c = chars[cid];
      if (c.name === speaker && c.voice) return c.voice;
    }
    return byName[''] || { id: 'zh-CN-YunyangNeural', rate: '-5%', pitch: '+0Hz' };
  }

  const Voice = {
    enabled: true,
    _ttsVoice: null,
    _currentAudio: null,
    _actors: [],
    onSpeakStart: null,
    onSpeakEnd: null,
    _lastSource: 'none',

    init() {
      try {
        const v = localStorage.getItem('love101_voice');
        this.enabled = v === null ? true : v === '1';
      } catch (e) { this.enabled = true; }

      if ('speechSynthesis' in window) {
        const load = () => this._pickTTSVoice();
        if (window.speechSynthesis.onvoiceschanged !== undefined) {
          window.speechSynthesis.onvoiceschanged = load;
        }
        load();
      }
    },

    setEnabled(b) {
      this.enabled = !!b;
      if (!this.enabled) this.stop();
      try { localStorage.setItem('love101_voice', this.enabled ? '1' : '0'); } catch (e) {}
    },

    setActors(actors) { this._actors = actors || []; },

    /* 主入口：AI 优先 → TTS 兜底；返回播放源类型。emotion 用于 Web Speech 兜底的情绪微调 */
    speak(voiceId, text, speakerName, emotion) {
      if (!this.enabled) { this._lastSource = 'none'; return 'none'; }
      const clean = this._clean(text);
      if (!clean) { this._lastSource = 'none'; return 'none'; }
      this.stop(true);

      const url = this._audioUrl(voiceId);
      if (url) { this._playAudio(url, clean, speakerName, emotion); this._lastSource = 'ai'; return 'ai'; }
      if ('speechSynthesis' in window) { this._speakTTS(clean, speakerName, emotion); this._lastSource = 'tts'; return 'tts'; }
      this._lastSource = 'none'; return 'none';
    },

    source(voiceId) {
      if (this._audioUrl(voiceId)) return 'ai';
      if ('speechSynthesis' in window) return 'tts';
      return 'none';
    },

    /* 停止当前播放；silent=true 时不触发 onSpeakEnd（避免与新句冲突） */
    stop(silent) {
      this._seq = (this._seq || 0) + 1;  // 使进行中的播放事件失效
      if (this._currentAudio) {
        try { this._currentAudio.pause(); this._currentAudio.removeAttribute('src'); this._currentAudio.load(); } catch (e) {}
        this._currentAudio = null;
      }
      if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (e) {} }
      if (!silent && this.onSpeakEnd) this.onSpeakEnd();
    },

    _audioUrl(id) {
      if (window.VOICE_DATA && window.VOICE_DATA[id]) return window.VOICE_DATA[id];
      if (window.SINGLE_FILE) return null;
      return 'assets/voice/' + id + '.mp3';
    },

    /* 复用单一 Audio 元素（§7.2：跳句时不再 new Audio 造成爆音），用序号隔离过期事件。
       播放失败（404/解码错误/被浏览器拦截）时，降级到 TTS 兜底 —— 满足“AI 优先、实在无法播放才用 TTS”的强限制。 */
    _playAudio(url, text, speakerName, emotion) {
      this._seq = (this._seq || 0) + 1;
      const token = this._seq;
      if (!this._audioEl) this._audioEl = new Audio();
      const a = this._audioEl;
      this._currentAudio = a;
      a.onplaying = () => { if (token === this._seq && this.onSpeakStart) this.onSpeakStart(); };
      a.onended = () => { if (token === this._seq) { this._currentAudio = null; if (this.onSpeakEnd) this.onSpeakEnd(); } };
      a.onerror = () => {
        if (token !== this._seq) return;
        this._currentAudio = null;
        if ('speechSynthesis' in window && text) this._speakTTS(text, speakerName, emotion);
        else if (this.onSpeakEnd) this.onSpeakEnd();
      };
      try { a.pause(); } catch (e) {}
      a.src = url;
      a.load();
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    },

    _pickTTSVoice() {
      if (!('speechSynthesis' in window)) return;
      let voices = [];
      try { voices = window.speechSynthesis.getVoices() || []; } catch (e) {}
      const zh = voices.filter((v) => /zh|cmn|yue|Hans|Hant/i.test(v.lang || ''));
      const names = ['Xiaoxiao', 'Xiaoyi', 'Xiaochen', 'Yunxi', 'Yunjian', 'Yunyang', 'Huihui', 'HanHan'];
      for (const n of names) {
        const hit = zh.find((v) => (v.name || '').indexOf(n) >= 0);
        if (hit) { this._ttsVoice = hit; return; }
      }
      this._ttsVoice = zh[0] || voices.find((v) => /zh|cmn/i.test(v.lang || '')) || null;
    },

    _matchVoice(cfg) {
      const id = (cfg && cfg.id) || '';
      // 从 'zh-CN-XiaoxiaoNeural' 提取音色名 'Xiaoxiao'，在可用语音中按角色挑选（§7.2）
      const want = id.replace(/^zh-CN-/, '').replace(/Neural$/i, '');
      let voices = [];
      try { voices = window.speechSynthesis.getVoices() || []; } catch (e) {}
      const zh = voices.filter((v) => /zh|cmn|Hans|Hant/i.test(v.lang || ''));
      if (want) {
        const hit = zh.find((v) => (v.name || '').indexOf(want) >= 0);
        if (hit) return hit;
      }
      return this._ttsVoice || zh[0] || null;
    },

    _speakTTS(text, speakerName, emotion) {
      if (!('SpeechSynthesisUtterance' in window)) return;
      const cfg = voiceFor(speakerName, this._actors);
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      const voice = this._matchVoice(cfg);
      if (voice) u.voice = voice;
      let ratePct = parseFloat(cfg.rate) || 0;
      let pitchHz = parseFloat(cfg.pitch) || 0;
      const tune = EMOTION_TUNE[emotion];
      if (tune) { ratePct += tune.rate; pitchHz += tune.pitch; }
      u.rate = Math.max(0.5, Math.min(2, 1 + ratePct / 100));
      u.pitch = Math.max(0.5, Math.min(2, 1 + pitchHz / 50));
      u.volume = 1;
      u.onstart = () => { if (this.onSpeakStart) this.onSpeakStart(); };
      u.onend = () => { if (this.onSpeakEnd) this.onSpeakEnd(); };
      u.onerror = () => { if (this.onSpeakEnd) this.onSpeakEnd(); };
      window.speechSynthesis.speak(u);
    },

    /* 朗读文本净化（与 tools/story_parser.py clean_text 一致） */
    _clean(t) {
      if (!t) return '';
      let s = String(t);
      s = s.replace(/[（(][^）)]*[）)]/g, '');
      s = s.replace(/——|―|—/g, '，');
      s = s.replace(/[“”‘’"]/g, '');
      s = s.replace(/\s+/g, ' ').trim();
      if (!/[\u4e00-\u9fffA-Za-z0-9]/.test(s)) return '';
      return s;
    },

    prefetch(ids) { /* 轻量：单文件 40MB 场景不预取，避免内存压力 */ }
  };

  window.Voice = Voice;
  window.voiceFor = voiceFor;
})();
