// Cinematic Dark-Horror WebAudio Foley, Ambience & Demonic Voice Engine (Zero 8-bit game beeps)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.windNodes = null;
    this.tunnelNodes = null;
    this.voidNodes = null;
    this.pinkBuffer = null;
    this.devilVoiceBuffer = null;
    this.devilVoiceRequest = null;
    this.devilVoiceSource = null;
    this.devilVoiceGeneration = 0;
    this.piuBuffer = null;
    this.piuRequest = null;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this._ensureCtx();
  }

  _loadDevilVoice(ctx) {
    if (this.devilVoiceBuffer) return Promise.resolve(this.devilVoiceBuffer);
    if (this.devilVoiceRequest) return this.devilVoiceRequest;

    const url = new URL('../../assets/devil-voice.mp3', import.meta.url);
    this.devilVoiceRequest = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => {
        this.devilVoiceBuffer = buffer;
        return buffer;
      })
      .catch((error) => {
        this.devilVoiceRequest = null;
        console.error(`Unable to load the Devil voice clip: ${error.message}`);
        return null;
      });

    return this.devilVoiceRequest;
  }

  _loadPiuSound(ctx) {
    if (this.piuBuffer) return Promise.resolve(this.piuBuffer);
    if (this.piuRequest) return this.piuRequest;

    const url = new URL('../../assets/piu.mp3', import.meta.url);
    this.piuRequest = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => {
        this.piuBuffer = buffer;
        return buffer;
      })
      .catch((error) => {
        this.piuRequest = null;
        console.error(`Unable to load the rabbit sound clip: ${error.message}`);
        return null;
      });

    return this.piuRequest;
  }

  playPiuSound() {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    this._loadPiuSound(ctx).then((buffer) => {
      if (!buffer || this.muted) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
    });
  }

  playDevilVoice() {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const generation = ++this.devilVoiceGeneration;
    this._loadDevilVoice(ctx).then((buffer) => {
      if (!buffer || this.muted || generation !== this.devilVoiceGeneration) return;
      if (this.devilVoiceSource) this.devilVoiceSource.stop();

      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const playbackRate = 0.84;
      const t = ctx.currentTime;
      const duration = Math.min(buffer.duration / playbackRate, 3.2);
      const fadeStart = Math.max(t + 0.12, t + duration - 0.28);
      source.buffer = buffer;
      source.playbackRate.value = playbackRate;
      filter.type = 'lowpass';
      filter.frequency.value = 1500;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.12);
      gain.gain.setValueAtTime(0.12, fadeStart);
      gain.gain.linearRampToValueAtTime(0.001, t + duration);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.onended = () => {
        if (this.devilVoiceSource === source) this.devilVoiceSource = null;
      };
      source.start(t);
      source.stop(t + duration);
      this.devilVoiceSource = source;
    });
  }

  _getPinkNoiseBuffer(ctx, duration = 3.0) {
    if (this.pinkBuffer && this.pinkBuffer.sampleRate === ctx.sampleRate) {
      return this.pinkBuffer;
    }
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
    this.pinkBuffer = buf;
    return buf;
  }

  playBunnyHop() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._getPinkNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.08);
  }

  playLidOpen() {
    // Realistic heavy wood hinge creak
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._getPinkNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320, t);
    bp.frequency.linearRampToValueAtTime(490, t + 0.18);
    bp.frequency.linearRampToValueAtTime(270, t + 0.38);
    bp.Q.value = 12.0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.45);
  }

  playLidClose() {
    // Heavy solid wood slam with low body thump
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this._getPinkNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(680, t);
    lp.frequency.exponentialRampToValueAtTime(110, t + 0.16);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.45, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(lp).connect(ng).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.2);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.16);
    og.gain.setValueAtTime(0.24, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(og).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  setPitWind(active) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    if (active && !this.windNodes) {
      const src = ctx.createBufferSource();
      src.buffer = this._getPinkNoiseBuffer(ctx);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 210;
      filter.Q.value = 2.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.45);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
      this.windNodes = { src, gain };
    } else if (!active && this.windNodes) {
      const { src, gain } = this.windNodes;
      this.windNodes = null;
      const t = ctx.currentTime;
      gain.gain.linearRampToValueAtTime(0.0001, t + 0.25);
      setTimeout(() => { try { src.stop(); } catch {} }, 300);
    }
  }

  playDive() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.setPitWind(false);
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this._getPinkNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, t);
    filter.frequency.exponentialRampToValueAtTime(95, t + 1.3);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.02, t);
    gain.gain.linearRampToValueAtTime(0.32, t + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 1.45);
  }

  startTunnel() {
    const ctx = this._ensureCtx();
    if (!ctx || this.tunnelNodes) return;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this._getPinkNoiseBuffer(ctx);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(160, t);
    filter.frequency.exponentialRampToValueAtTime(760, t + 4.8);
    filter.Q.value = 2.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 1.0);

    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(48, t);
    sub.frequency.linearRampToValueAtTime(34, t + 5.2);
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.value = 120;
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.11, t + 1.0);

    src.connect(filter).connect(gain).connect(ctx.destination);
    sub.connect(subFilter).connect(subGain).connect(ctx.destination);
    src.start(t);
    sub.start(t);
    this.tunnelNodes = { src, sub, gain, subGain };
  }

  stopTunnel() {
    if (!this.tunnelNodes || !this.ctx) return;
    const { src, sub, gain, subGain } = this.tunnelNodes;
    this.tunnelNodes = null;
    const t = this.ctx.currentTime;
    gain.gain.linearRampToValueAtTime(0.0001, t + 0.35);
    subGain.gain.linearRampToValueAtTime(0.0001, t + 0.35);
    setTimeout(() => {
      try { src.stop(); sub.stop(); } catch {}
    }, 400);
  }

  startVoidAmbience() {
    const ctx = this._ensureCtx();
    if (!ctx || this.voidNodes) return;
    const t = ctx.currentTime;

    // 1. Sub-bass abyssal drone (36 Hz + 54 Hz detuned)
    const droneA = ctx.createOscillator();
    const droneB = ctx.createOscillator();
    droneA.type = 'sawtooth';
    droneB.type = 'sawtooth';
    droneA.frequency.setValueAtTime(36.7, t);
    droneB.frequency.setValueAtTime(55.0, t);

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(92, t);
    droneFilter.Q.value = 4.2;

    // Slow eerie LFO breathing on the drone filter
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 34;
    lfo.connect(lfoGain).connect(droneFilter.frequency);

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.001, t);
    droneGain.gain.linearRampToValueAtTime(0.14, t + 1.6);

    droneA.connect(droneFilter);
    droneB.connect(droneFilter);
    droneFilter.connect(droneGain).connect(ctx.destination);

    // 2. Cavernous dark wind / hellfire breath
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this._getPinkNoiseBuffer(ctx);
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 185;
    windFilter.Q.value = 1.6;
    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.001, t);
    windGain.gain.linearRampToValueAtTime(0.12, t + 1.8);
    windSrc.connect(windFilter).connect(windGain).connect(ctx.destination);

    droneA.start(t);
    droneB.start(t);
    lfo.start(t);
    windSrc.start(t);
    this.voidNodes = { droneA, droneB, lfo, windSrc, droneGain, windGain };
  }

  stopVoidAmbience() {
    if (!this.voidNodes || !this.ctx) return;
    const { droneA, droneB, lfo, windSrc, droneGain, windGain } = this.voidNodes;
    this.voidNodes = null;
    const t = this.ctx.currentTime;
    droneGain.gain.linearRampToValueAtTime(0.0001, t + 0.35);
    windGain.gain.linearRampToValueAtTime(0.0001, t + 0.35);
    setTimeout(() => {
      try { droneA.stop(); droneB.stop(); lfo.stop(); windSrc.stop(); } catch {}
    }, 400);
  }

  playArrival() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.stopTunnel();
    this.startVoidAmbience();
    const t = ctx.currentTime;

    // Deep thunderous impact + resonant metallic chain shimmer
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(82, t);
    boom.frequency.exponentialRampToValueAtTime(24, t + 1.8);
    boomGain.gain.setValueAtTime(0.32, t);
    boomGain.gain.exponentialRampToValueAtTime(0.001, t + 1.9);
    boom.connect(boomGain).connect(ctx.destination);
    boom.start(t);
    boom.stop(t + 2.0);
  }

  speakDevilLine(text, callbacks = {}) {
    let speechSynthesisAvailable = false;
    this.playDevilVoice();

    // 1. Spoken voice via Web Speech API with a stable, low-register preference.
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices() || [];
        const englishVoices = voices.filter((voice) => /^en(?:-|$)/i.test(voice.lang));
        const avoidFeminine = (voice) => !/\b(female|zira|susan|samantha|karen)\b/i.test(voice.name);
        const deepVoice = englishVoices.find((voice) =>
          /\b(david|daniel|mark|george|guy|male)\b/i.test(voice.name) && avoidFeminine(voice)
        ) || englishVoices.find(avoidFeminine) || englishVoices[0];
        if (deepVoice) utter.voice = deepVoice;
        utter.lang = deepVoice ? deepVoice.lang : 'en-US';
        utter.rate = 0.82;
        utter.pitch = 0.32;
        utter.volume = 0.92;
        utter.onstart = () => callbacks.onStart?.();
        utter.onboundary = (event) => callbacks.onBoundary?.(event);
        utter.onend = () => callbacks.onEnd?.();
        utter.onerror = (event) => callbacks.onError?.(event);
        window.speechSynthesis.speak(utter);
        speechSynthesisAvailable = true;
      } catch (error) {
        callbacks.onError?.(error);
      }
    }

    // 2. Low, modulated throat texture with a short, dark cavern echo.
    const ctx = this._ensureCtx();
    const dur = Math.min(5.2, Math.max(1.6, text.length * 0.052));
    if (!ctx) return { speechSynthesisAvailable, duration: dur };
    const t = ctx.currentTime;

    const growlA = ctx.createOscillator();
    const growlB = ctx.createOscillator();
    growlA.type = 'triangle';
    growlB.type = 'sawtooth';
    growlA.frequency.setValueAtTime(52, t);
    growlA.frequency.linearRampToValueAtTime(43, t + dur);
    growlB.frequency.setValueAtTime(78, t);
    growlB.frequency.linearRampToValueAtTime(65, t + dur);

    const rumbleLfo = ctx.createOscillator();
    const rumbleLfoGain = ctx.createGain();
    rumbleLfo.frequency.value = 1.4;
    rumbleLfoGain.gain.value = 2.2;
    rumbleLfo.connect(rumbleLfoGain).connect(growlA.frequency);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(150, t);
    formant.frequency.linearRampToValueAtTime(118, t + dur);
    formant.Q.value = 2.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.075, t + 0.18);
    gain.gain.setValueAtTime(0.055, t + dur * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    const breath = ctx.createBufferSource();
    breath.buffer = this._getPinkNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340;
    bp.Q.value = 2.2;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.001, t);
    bg.gain.linearRampToValueAtTime(0.045, t + 0.2);
    bg.gain.exponentialRampToValueAtTime(0.001, t + dur);

    const voiceBus = ctx.createGain();
    voiceBus.gain.value = 0.8;
    const echo = ctx.createDelay(0.5);
    echo.delayTime.value = 0.22;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 900;
    const echoGain = ctx.createGain();
    echoGain.gain.value = 0.14;

    growlA.connect(formant);
    growlB.connect(formant);
    formant.connect(gain).connect(voiceBus);
    breath.connect(bp).connect(bg).connect(voiceBus);
    voiceBus.connect(ctx.destination);
    voiceBus.connect(echo).connect(echoFilter).connect(echoGain).connect(ctx.destination);

    growlA.start(t);
    growlB.start(t);
    rumbleLfo.start(t);
    breath.start(t);
    growlA.stop(t + dur + 0.05);
    growlB.stop(t + dur + 0.05);
    rumbleLfo.stop(t + dur + 0.05);
    breath.stop(t + dur + 0.05);
    return { speechSynthesisAvailable, duration: dur };
  }

  stopVoice() {
    this.devilVoiceGeneration += 1;
    if (this.devilVoiceSource) {
      this.devilVoiceSource.stop();
      this.devilVoiceSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  playPieceDrop(intensity = 1.0) {
    // Realistic heavy wood/stone Staunton chess piece impact + hollow clack + floor thud
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const vol = Math.min(1.0, Math.max(0.2, intensity));

    // Sharp transient wood/marble click
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = this._getPinkNoiseBuffer(ctx);
    const clickBp = ctx.createBiquadFilter();
    clickBp.type = 'bandpass';
    clickBp.frequency.setValueAtTime(950 + Math.random() * 350, t);
    clickBp.Q.value = 2.6;
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.32 * vol, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    clickSrc.connect(clickBp).connect(clickGain).connect(ctx.destination);
    clickSrc.start(t);
    clickSrc.stop(t + 0.045);

    // Resonant heavy wood body knock
    const wood = ctx.createOscillator();
    const woodGain = ctx.createGain();
    wood.type = 'sine';
    wood.frequency.setValueAtTime(210 + Math.random() * 45, t);
    wood.frequency.exponentialRampToValueAtTime(68, t + 0.09);
    woodGain.gain.setValueAtTime(0.18 * vol, t);
    woodGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    wood.connect(woodGain).connect(ctx.destination);
    wood.start(t);
    wood.stop(t + 0.12);

    // Deep floor shockwave thud on primary impact
    if (vol > 0.65) {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(64, t);
      sub.frequency.exponentialRampToValueAtTime(26, t + 0.22);
      subGain.gain.setValueAtTime(0.24 * vol, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      sub.connect(subGain).connect(ctx.destination);
      sub.start(t);
      sub.stop(t + 0.27);
    }
  }

  playHatchLight() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._getPinkNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, t);
    bp.frequency.linearRampToValueAtTime(880, t + 1.2);
    bp.Q.value = 6.0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 1.45);
  }

  playExit() {
    this.stopVoice();
    this.stopVoidAmbience();
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._getPinkNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(180, t);
    bp.frequency.exponentialRampToValueAtTime(1200, t + 0.55);
    bp.Q.value = 2.0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.65);
  }
}

export const sfx = new SoundEngine();
