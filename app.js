(() => {
  "use strict";

  const STORAGE_KEY = "alphabet-matching-settings-v1";
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const NUMBERS = Array.from({ length: 26 }, (_, i) => String(i + 1));

  // Curated high-contrast vibrant palette (26 distinct colors).
  // First 12 are maximally separated across the color wheel for small/medium boards.
  const PALETTE = [
    "#E11D48", // Rose Red
    "#2563EB", // Royal Blue
    "#059669", // Emerald
    "#D97706", // Warm Amber
    "#7C3AED", // Vivid Violet
    "#0891B2", // Ocean Cyan
    "#EA580C", // Tangerine
    "#DB2777", // Berry Pink
    "#16A34A", // Grass Green
    "#4F46E5", // Indigo
    "#0D9488", // Teal
    "#C026D3", // Fuchsia
    "#B45309", // Copper
    "#DC2626", // Crimson
    "#0284C7", // Sky Blue
    "#65A30D", // Lime Leaf
    "#9333EA", // Royal Purple
    "#BE123C", // Ruby
    "#1D4ED8", // Cobalt
    "#047857", // Forest
    "#C2410C", // Burnt Orange
    "#A21CAF", // Plum
    "#0369A1", // Deep Cerulean
    "#4D7C0F", // Olive Green
    "#6D28D9", // Amethyst
    "#9D174D", // Mulberry
  ];

  /**
   * Lightweight Web Audio API sound effects synthesizer (zero external audio files).
   * Includes iOS/iPadOS Safari audio session + touch unlock handling.
   */
  class SoundEngine {
    constructor(muted = false) {
      this.muted = muted;
      this.ctx = null;
      this.unlocked = false;
      this.configureAudioSession();
      this.bindUnlockListeners();
    }

    configureAudioSession() {
      // iOS/iPadOS 17+ Safari: allow Web Audio to play even when the Silent Mode bell is on
      if (typeof navigator !== "undefined" && "audioSession" in navigator) {
        try {
          navigator.audioSession.type = "playback";
        } catch {
          // Ignore if browser restricts modifying audioSession
        }
      }
    }

    bindUnlockListeners() {
      const unlockHandler = () => {
        this.unlock();
      };
      const opts = { capture: true, passive: true };
      window.addEventListener("touchstart", unlockHandler, opts);
      window.addEventListener("pointerdown", unlockHandler, opts);
      window.addEventListener("mousedown", unlockHandler, opts);
      window.addEventListener("keydown", unlockHandler, opts);

      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && this.ctx && this.ctx.state !== "running") {
          this.ctx.resume().catch(() => {});
        }
      });
    }

    unlock() {
      this.configureAudioSession();
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }

      if (this.ctx.state !== "running") {
        this.ctx.resume().catch(() => {});
      }

      if (!this.unlocked) {
        this.unlocked = true;
        try {
          // Synchronous 1-sample silent buffer unlock required by iOS/iPadOS Safari
          const buffer = this.ctx.createBuffer(1, 1, 22050);
          const source = this.ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(this.ctx.destination);
          source.start(0);
        } catch {
          // Ignore unlock errors
        }

        // Fallback for older iPadOS (<17) without navigator.audioSession:
        // playing a tiny silent WAV switches the hardware audio route to playback
        if (!("audioSession" in navigator)) {
          try {
            const silentAudio = new Audio(
              "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA"
            );
            silentAudio.setAttribute("playsinline", "");
            silentAudio.play().catch(() => {});
          } catch {
            // Ignore fallback errors
          }
        }
      }
    }

    ensureContext() {
      if (this.muted) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      return this.ctx;
    }

    _scheduleTone(ctx, { freq, endFreq, startOffset, duration, type, gain }) {
      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      }

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gain, now + 0.014);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(env);
      env.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playTone({
      freq,
      endFreq = freq,
      startOffset = 0,
      duration = 0.12,
      type = "sine",
      gain = 0.24,
    }) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const opts = { freq, endFreq, startOffset, duration, type, gain };
      if (ctx.state === "running") {
        this._scheduleTone(ctx, opts);
      } else {
        ctx
          .resume()
          .then(() => {
            if (!this.muted && ctx.state === "running") {
              this._scheduleTone(ctx, opts);
            }
          })
          .catch(() => {});
      }
    }

    playFlip() {
      this.playTone({
        freq: 320,
        endFreq: 540,
        duration: 0.075,
        type: "triangle",
        gain: 0.22,
      });
    }

    playClick() {
      this.playTone({
        freq: 480,
        endFreq: 560,
        duration: 0.045,
        type: "sine",
        gain: 0.12,
      });
    }

    playMatch() {
      // Cheerful ascending C-major sparkle chime
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        this.playTone({
          freq,
          startOffset: idx * 0.075,
          duration: 0.22,
          type: "triangle",
          gain: 0.24,
        });
      });
    }

    playMismatch() {
      // Gentle, friendly descending two-note boop
      this.playTone({
        freq: 330,
        endFreq: 295,
        startOffset: 0,
        duration: 0.13,
        type: "sine",
        gain: 0.22,
      });
      this.playTone({
        freq: 255,
        endFreq: 220,
        startOffset: 0.11,
        duration: 0.18,
        type: "sine",
        gain: 0.22,
      });
    }

    playWin() {
      // Celebratory fanfare
      const melody = [
        { freq: 523.25, offset: 0.0, dur: 0.16 },
        { freq: 659.25, offset: 0.11, dur: 0.16 },
        { freq: 783.99, offset: 0.22, dur: 0.18 },
        { freq: 1046.5, offset: 0.34, dur: 0.42 },
        { freq: 783.99, offset: 0.34, dur: 0.42 },
        { freq: 659.25, offset: 0.34, dur: 0.42 },
      ];
      melody.forEach(({ freq, offset, dur }) => {
        this.playTone({
          freq,
          startOffset: offset,
          duration: dur,
          type: "triangle",
          gain: 0.2,
        });
      });
    }
  }

  /**
   * Spoken letter & number voice using the browser's built-in Web Speech API.
   */
  class VoiceEngine {
    constructor(enabled = true) {
      this.enabled = enabled;
      this.supported =
        typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        typeof SpeechSynthesisUtterance !== "undefined";
      this.voice = null;
      this.currentUtterance = null;

      if (this.supported) {
        this.loadVoice();
        if (typeof window.speechSynthesis.addEventListener === "function") {
          window.speechSynthesis.addEventListener("voiceschanged", () => this.loadVoice());
        } else {
          window.speechSynthesis.onvoiceschanged = () => this.loadVoice();
        }
      }
    }

    loadVoice() {
      if (!this.supported) return;
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return;

      const isEnglish = (v) => v.lang && v.lang.toLowerCase().startsWith("en");
      this.voice =
        voices.find((v) => v.default && isEnglish(v)) ||
        voices.find(
          (v) =>
            isEnglish(v) &&
            /samantha|google us english|alex|karen|daniel|moira|tessa/i.test(v.name)
        ) ||
        null;
    }

    stop() {
      if (!this.supported) return;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors
      }
      this.currentUtterance = null;
    }

    speak(text) {
      if (!this.supported || !this.enabled || !text) return;
      const synth = window.speechSynthesis;
      try {
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }
        if (synth.paused) {
          synth.resume();
        }
        const utterance = new SpeechSynthesisUtterance(String(text));
        utterance.lang = (this.voice && this.voice.lang) || "en-US";
        if (this.voice) {
          utterance.voice = this.voice;
        }
        utterance.rate = 0.92;
        utterance.pitch = 1.05;
        utterance.volume = 1.0;

        this.currentUtterance = utterance;
        utterance.onend = () => {
          if (this.currentUtterance === utterance) {
            this.currentUtterance = null;
          }
        };
        utterance.onerror = () => {
          if (this.currentUtterance === utterance) {
            this.currentUtterance = null;
          }
        };

        synth.speak(utterance);
      } catch {
        // Ignore speech synthesis errors on restricted browsers
      }
    }
  }

  /**
   * Lightweight celebratory confetti bursts on an overlay canvas.
   */
  class ConfettiBurst {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.particles = [];
      this.rafId = null;
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.particles = [];
      if (this.ctx) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    launch() {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      this.stop();

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      this.canvas.width = width * dpr;
      this.canvas.height = height * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const colors = PALETTE.slice(0, 12);
      const count = 110;
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
        const speed = 7 + Math.random() * 10;
        this.particles.push({
          x: width * (0.2 + Math.random() * 0.6),
          y: height * 0.55 + (Math.random() - 0.5) * 60,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 3,
          size: 7 + Math.random() * 7,
          color: colors[i % colors.length],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.22,
          opacity: 1,
          shape: Math.random() > 0.45 ? "rect" : "circle",
        });
      }

      const startTime = performance.now();
      const tick = (now) => {
        const elapsed = now - startTime;
        this.ctx.clearRect(0, 0, width, height);

        let alive = 0;
        for (const p of this.particles) {
          p.vy += 0.28;
          p.vx *= 0.992;
          p.x += p.vx;
          p.y += p.vy;
          p.rotation += p.vRot;
          if (elapsed > 1900) {
            p.opacity = Math.max(0, p.opacity - 0.025);
          }
          if (p.opacity > 0.02 && p.y < height + 40) {
            alive++;
            this.ctx.save();
            this.ctx.globalAlpha = p.opacity;
            this.ctx.translate(p.x, p.y);
            this.ctx.rotate(p.rotation);
            this.ctx.fillStyle = p.color;
            if (p.shape === "rect") {
              this.ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
            } else {
              this.ctx.beginPath();
              this.ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
              this.ctx.fill();
            }
            this.ctx.restore();
          }
        }

        if (alive > 0 && elapsed < 4000) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.stop();
        }
      };

      this.rafId = requestAnimationFrame(tick);
    }
  }

  // Utilities
  function shuffle(array) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    const num = parseInt(clean, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
    };
  }

  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }

  function pickDistinctColors(pairCount) {
    if (pairCount <= 12) {
      return shuffle(PALETTE.slice(0, 12)).slice(0, pairCount);
    }
    const base = PALETTE.slice(0, 12);
    const extras = shuffle(PALETTE.slice(12)).slice(0, pairCount - 12);
    return shuffle([...base, ...extras]);
  }

  function loadSettings() {
    const defaults = {
      mode: "letters", // "letters" | "numbers"
      letterCase: "upper", // "upper" | "lower" | "mixed"
      order: "random", // "random" | "sequential"
      pairCount: 8, // 2..26
      muted: false,
      voiceEnabled: true,
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        mode: parsed.mode === "numbers" ? "numbers" : "letters",
        letterCase: ["upper", "lower", "mixed"].includes(parsed.letterCase)
          ? parsed.letterCase
          : "upper",
        order: parsed.order === "sequential" ? "sequential" : "random",
        pairCount: Math.min(26, Math.max(2, Number(parsed.pairCount) || 8)),
        muted: Boolean(parsed.muted),
        voiceEnabled:
          typeof parsed.voiceEnabled === "boolean" ? parsed.voiceEnabled : true,
      };
    } catch {
      return defaults;
    }
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage failures in private browsing modes
    }
  }

  // DOM References
  const els = {
    board: document.getElementById("game-board"),
    modeSummary: document.getElementById("mode-summary"),
    settingsBtn: document.getElementById("settings-btn"),
    settingsModal: document.getElementById("settings-modal"),
    settingsCloseBtn: document.getElementById("settings-close-btn"),
    settingsCancelBtn: document.getElementById("settings-cancel-btn"),
    settingsApplyBtn: document.getElementById("settings-apply-btn"),
    modeBtns: document.querySelectorAll("[data-mode]"),
    caseBtns: document.querySelectorAll("[data-case]"),
    orderBtns: document.querySelectorAll("[data-order]"),
    letterCaseGroup: document.getElementById("letter-case-group"),
    pairSlider: document.getElementById("pair-slider"),
    pairsDec: document.getElementById("pairs-dec"),
    pairsInc: document.getElementById("pairs-inc"),
    pairCountDisplay: document.getElementById("pair-count-display"),
    cardTotalDisplay: document.getElementById("card-total-display"),
    matchesStat: document.getElementById("matches-stat"),
    movesStat: document.getElementById("moves-stat"),
    timerStat: document.getElementById("timer-stat"),
    soundToggle: document.getElementById("sound-toggle"),
    voiceToggle: document.getElementById("voice-toggle"),
    newGameBtn: document.getElementById("new-game-btn"),
    winModal: document.getElementById("win-modal"),
    winSubtitle: document.getElementById("win-subtitle"),
    winMoves: document.getElementById("win-moves"),
    winTime: document.getElementById("win-time"),
    winAccuracy: document.getElementById("win-accuracy"),
    playAgainBtn: document.getElementById("play-again-btn"),
    winSettingsBtn: document.getElementById("win-settings-btn"),
    confettiCanvas: document.getElementById("confetti-canvas"),
  };

  // State
  const settings = loadSettings();
  let draftSettings = { ...settings };
  const sound = new SoundEngine(settings.muted);
  const voice = new VoiceEngine(settings.voiceEnabled);
  const confetti = new ConfettiBurst(els.confettiCanvas);

  let state = {
    deck: [],
    flipped: [],
    matchedPairs: 0,
    moves: 0,
    secondsElapsed: 0,
    timerId: null,
    pendingTimeoutId: null,
    isLocked: false,
    started: false,
  };

  function buildDeck() {
    const pool = settings.mode === "letters" ? ALPHABET : NUMBERS;
    const chosenSymbols =
      settings.order === "random"
        ? shuffle(pool).slice(0, settings.pairCount)
        : pool.slice(0, settings.pairCount);

    const colors = pickDistinctColors(settings.pairCount);
    const cards = [];

    chosenSymbols.forEach((symbol, index) => {
      const color = colors[index];
      let firstLabel = symbol;
      let secondLabel = symbol;

      if (settings.mode === "letters") {
        if (settings.letterCase === "lower") {
          firstLabel = symbol.toLowerCase();
          secondLabel = symbol.toLowerCase();
        } else if (settings.letterCase === "mixed") {
          firstLabel = symbol.toUpperCase();
          secondLabel = symbol.toLowerCase();
        }
      }

      cards.push(
        { id: `${symbol}-a`, pairId: symbol, label: firstLabel, color },
        { id: `${symbol}-b`, pairId: symbol, label: secondLabel, color }
      );
    });

    return shuffle(cards);
  }

  function updateGridLayout() {
    const totalCards = settings.pairCount * 2;
    const width = window.innerWidth;

    let cols;
    if (totalCards <= 4) cols = 2;
    else if (totalCards <= 6) cols = 3;
    else if (totalCards <= 8) cols = 4;
    else if (totalCards === 10) cols = 5;
    else if (totalCards <= 16) cols = 4;
    else if (totalCards === 18) cols = 6;
    else if (totalCards === 20) cols = 5;
    else if (totalCards <= 24) cols = 6;
    else if (totalCards <= 28) cols = 7;
    else if (totalCards <= 32) cols = 8;
    else if (totalCards <= 36) cols = 9;
    else if (totalCards <= 40) cols = 8;
    else cols = 9;

    if (width < 520) {
      cols = Math.min(cols, totalCards >= 30 ? 5 : 4);
    } else if (width < 760) {
      cols = Math.min(cols, 6);
    }

    // Ideal board max-width keeps smaller boards nicely centered and large
    let maxBoardWidth;
    if (cols <= 2) maxBoardWidth = 380;
    else if (cols === 3) maxBoardWidth = 520;
    else if (cols === 4) maxBoardWidth = 620;
    else if (cols === 5) maxBoardWidth = 740;
    else if (cols === 6) maxBoardWidth = 820;
    else if (cols === 7) maxBoardWidth = 900;
    else maxBoardWidth = 980;

    // Scale card typography inversely with column count
    const symbolSizeMap = {
      2: "clamp(3.2rem, 11vw, 5.2rem)",
      3: "clamp(2.6rem, 8.5vw, 4.4rem)",
      4: "clamp(2.1rem, 6.5vw, 3.8rem)",
      5: "clamp(1.75rem, 5vw, 3.1rem)",
      6: "clamp(1.5rem, 4.2vw, 2.7rem)",
      7: "clamp(1.35rem, 3.5vw, 2.35rem)",
      8: "clamp(1.25rem, 3vw, 2.1rem)",
      9: "clamp(1.15rem, 2.6vw, 1.9rem)",
    };

    els.board.style.setProperty("--cols", String(cols));
    els.board.style.setProperty("--board-max-width", `${maxBoardWidth}px`);
    els.board.style.setProperty(
      "--symbol-size",
      symbolSizeMap[cols] || "clamp(1.1rem, 2.5vw, 1.85rem)"
    );

    els.board.classList.remove("density-medium", "density-compact");
    if (cols >= 8 || (width < 520 && cols >= 5)) {
      els.board.classList.add("density-compact");
    } else if (cols >= 6 || (width < 520 && cols >= 4)) {
      els.board.classList.add("density-medium");
    }
  }

  function hasDraftChanges() {
    if (draftSettings.mode !== settings.mode) return true;
    if (draftSettings.order !== settings.order) return true;
    if (draftSettings.pairCount !== settings.pairCount) return true;
    if (draftSettings.mode === "letters" && draftSettings.letterCase !== settings.letterCase) {
      return true;
    }
    return false;
  }

  function formatModeSummary() {
    const modeLabel = settings.mode === "letters" ? "ABC Letters" : "123 Numbers";
    const orderLabel = settings.order === "random" ? "Random" : "In Order";
    const caseMap = { upper: "A ↔ A", lower: "a ↔ a", mixed: "A ↔ a" };
    const detail = settings.mode === "letters" ? caseMap[settings.letterCase] : orderLabel;
    return `${modeLabel} · ${detail} · ${settings.pairCount} pairs`;
  }

  function syncHeaderUI() {
    els.modeSummary.textContent = formatModeSummary();

    // Sound toggle
    els.soundToggle.classList.toggle("muted", settings.muted);
    els.soundToggle.setAttribute("aria-pressed", String(settings.muted));
    els.soundToggle.title = settings.muted ? "Sound Off" : "Sound On";
    els.soundToggle.querySelector(".sound-icon").textContent = settings.muted ? "🔇" : "🔊";
    els.soundToggle.querySelector(".btn-label").textContent = settings.muted
      ? "Sound Off"
      : "Sound On";

    // Voice toggle
    els.voiceToggle.classList.toggle("hidden", !voice.supported);
    els.voiceToggle.classList.toggle("muted", !settings.voiceEnabled);
    els.voiceToggle.setAttribute("aria-pressed", String(settings.voiceEnabled));
    els.voiceToggle.title = settings.voiceEnabled ? "Voice On" : "Voice Off";
    els.voiceToggle.querySelector(".voice-icon").textContent = settings.voiceEnabled
      ? "🗣️"
      : "🔕";
    els.voiceToggle.querySelector(".btn-label").textContent = settings.voiceEnabled
      ? "Voice On"
      : "Voice Off";
  }

  function syncSettingsModalUI() {
    els.modeBtns.forEach((btn) => {
      const isActive = btn.dataset.mode === draftSettings.mode;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    els.caseBtns.forEach((btn) => {
      const isActive = btn.dataset.case === draftSettings.letterCase;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    els.orderBtns.forEach((btn) => {
      const isActive = btn.dataset.order === draftSettings.order;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });

    els.letterCaseGroup.classList.toggle("hidden", draftSettings.mode !== "letters");

    els.pairSlider.value = String(draftSettings.pairCount);
    els.pairCountDisplay.textContent = String(draftSettings.pairCount);
    els.cardTotalDisplay.textContent = String(draftSettings.pairCount * 2);
    els.pairsDec.disabled = draftSettings.pairCount <= 2;
    els.pairsInc.disabled = draftSettings.pairCount >= 26;

    els.settingsApplyBtn.textContent = hasDraftChanges() ? "Apply & New Game" : "Done";
  }

  function openSettingsModal() {
    draftSettings = { ...settings };
    syncSettingsModalUI();
    els.settingsModal.classList.remove("hidden");
    els.settingsApplyBtn.focus();
  }

  function closeSettingsModal() {
    els.settingsModal.classList.add("hidden");
    els.settingsBtn.focus();
  }

  function applySettingsFromModal() {
    const changed = hasDraftChanges();
    if (changed) {
      settings.mode = draftSettings.mode;
      settings.letterCase = draftSettings.letterCase;
      settings.order = draftSettings.order;
      settings.pairCount = draftSettings.pairCount;
      saveSettings(settings);
      els.settingsModal.classList.add("hidden");
      startNewGame();
    } else {
      closeSettingsModal();
    }
  }

  function updateStatsUI() {
    els.matchesStat.textContent = `${state.matchedPairs} / ${settings.pairCount}`;
    els.movesStat.textContent = String(state.moves);
    els.timerStat.textContent = formatTime(state.secondsElapsed);
  }

  function stopTimers() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    if (state.pendingTimeoutId) {
      clearTimeout(state.pendingTimeoutId);
      state.pendingTimeoutId = null;
    }
  }

  function startClockIfNeeded() {
    if (state.started) return;
    state.started = true;
    state.timerId = setInterval(() => {
      state.secondsElapsed += 1;
      els.timerStat.textContent = formatTime(state.secondsElapsed);
    }, 1000);
  }

  function renderBoard() {
    els.board.innerHTML = "";
    updateGridLayout();

    const fragment = document.createDocumentFragment();
    state.deck.forEach((cardData, index) => {
      const { r, g, b } = hexToRgb(cardData.color);
      const cardBtn = document.createElement("button");
      cardBtn.type = "button";
      cardBtn.className = "card";
      cardBtn.dataset.index = String(index);
      cardBtn.dataset.pairId = cardData.pairId;
      cardBtn.setAttribute("role", "gridcell");
      cardBtn.setAttribute("aria-label", `Hidden card ${index + 1}`);

      cardBtn.style.setProperty("--pair-color", cardData.color);
      cardBtn.style.setProperty(
        "--pair-tint",
        `linear-gradient(180deg, #ffffff 0%, rgba(${r}, ${g}, ${b}, 0.13) 100%)`
      );
      cardBtn.style.setProperty("--pair-shadow", `rgba(${r}, ${g}, ${b}, 0.3)`);
      cardBtn.style.setProperty("--pair-glow", `rgba(${r}, ${g}, ${b}, 0.28)`);

      cardBtn.innerHTML = `
        <span class="card-inner">
          <span class="card-face card-back" aria-hidden="true">
            <span class="card-back-emblem">★</span>
          </span>
          <span class="card-face card-front">
            <span class="card-symbol">${cardData.label}</span>
            <span class="match-badge" aria-hidden="true">✓</span>
          </span>
        </span>
      `;

      cardBtn.addEventListener("click", () => handleCardClick(cardBtn, cardData, index));
      fragment.appendChild(cardBtn);
    });

    els.board.appendChild(fragment);
  }

  function getCardAriaRevealed(cardData, matched = false) {
    const kind = settings.mode === "letters" ? "Letter" : "Number";
    const suffix = matched ? ", matched" : "";
    return `${kind} ${cardData.label}${suffix}`;
  }

  function getSpokenText(pairId, mode) {
    if (mode !== "letters") return String(pairId);
    // Apple/iOS TTS reads single uppercase letters as "capital A", "capital B", etc.
    // Lowercase avoids "capital", and "ay" avoids lowercase "a" being read as "uh".
    const lower = String(pairId).toLowerCase();
    return lower === "a" ? "ay" : lower;
  }

  function handleCardClick(cardEl, cardData, index) {
    if (state.isLocked) return;
    if (cardEl.classList.contains("is-flipped") || cardEl.classList.contains("is-matched")) {
      return;
    }

    startClockIfNeeded();

    cardEl.classList.add("is-flipped");
    cardEl.setAttribute("aria-label", getCardAriaRevealed(cardData));
    sound.playFlip();
    voice.speak(getSpokenText(cardData.pairId, settings.mode));

    state.flipped.push({ el: cardEl, data: cardData, index });

    if (state.flipped.length < 2) return;

    state.moves += 1;
    updateStatsUI();

    const [first, second] = state.flipped;
    const isMatch = first.data.pairId === second.data.pairId;

    if (isMatch) {
      state.flipped = [];
      state.matchedPairs += 1;
      updateStatsUI();

      first.el.classList.add("is-matched", "just-matched");
      second.el.classList.add("is-matched", "just-matched");
      first.el.setAttribute("aria-label", getCardAriaRevealed(first.data, true));
      second.el.setAttribute("aria-label", getCardAriaRevealed(second.data, true));
      first.el.setAttribute("aria-disabled", "true");
      second.el.setAttribute("aria-disabled", "true");
      first.el.tabIndex = -1;
      second.el.tabIndex = -1;

      setTimeout(() => {
        first.el.classList.remove("just-matched");
        second.el.classList.remove("just-matched");
      }, 500);

      if (state.matchedPairs === settings.pairCount) {
        stopTimers();
        state.pendingTimeoutId = setTimeout(() => {
          sound.playWin();
          confetti.launch();
          showWinModal();
        }, 320);
      } else {
        setTimeout(() => sound.playMatch(), 260);
      }
    } else {
      state.isLocked = true;

      state.pendingTimeoutId = setTimeout(() => {
        first.el.classList.add("is-mismatch");
        second.el.classList.add("is-mismatch");
        sound.playMismatch();

        state.pendingTimeoutId = setTimeout(() => {
          first.el.classList.remove("is-flipped", "is-mismatch");
          second.el.classList.remove("is-flipped", "is-mismatch");
          first.el.setAttribute("aria-label", `Hidden card ${first.index + 1}`);
          second.el.setAttribute("aria-label", `Hidden card ${second.index + 1}`);
          state.flipped = [];
          state.isLocked = false;
        }, 560);
      }, 280);
    }
  }

  function showWinModal() {
    const accuracy = state.moves > 0
      ? Math.min(100, Math.round((settings.pairCount / state.moves) * 100))
      : 100;

    const unit = settings.mode === "letters" ? "letter" : "number";
    els.winSubtitle.textContent = `You matched all ${settings.pairCount} ${unit} pairs!`;
    els.winMoves.textContent = String(state.moves);
    els.winTime.textContent = formatTime(state.secondsElapsed);
    els.winAccuracy.textContent = `${accuracy}%`;
    els.winModal.classList.remove("hidden");
    els.playAgainBtn.focus();
  }

  function hideWinModal() {
    els.winModal.classList.add("hidden");
  }

  function startNewGame() {
    stopTimers();
    confetti.stop();
    voice.stop();
    hideWinModal();

    state = {
      deck: buildDeck(),
      flipped: [],
      matchedPairs: 0,
      moves: 0,
      secondsElapsed: 0,
      timerId: null,
      pendingTimeoutId: null,
      isLocked: false,
      started: false,
    };

    syncHeaderUI();
    updateStatsUI();
    renderBoard();
  }

  function setDraftPairCount(nextCount) {
    const clamped = Math.min(26, Math.max(2, nextCount));
    if (clamped === draftSettings.pairCount) return;
    draftSettings.pairCount = clamped;
    syncSettingsModalUI();
  }

  // Event Listeners
  els.settingsBtn.addEventListener("click", () => {
    sound.playClick();
    openSettingsModal();
  });

  els.settingsCloseBtn.addEventListener("click", () => {
    sound.playClick();
    closeSettingsModal();
  });

  els.settingsCancelBtn.addEventListener("click", () => {
    sound.playClick();
    closeSettingsModal();
  });

  els.settingsApplyBtn.addEventListener("click", () => {
    sound.playClick();
    applySettingsFromModal();
  });

  els.settingsModal.addEventListener("click", (e) => {
    if (e.target === els.settingsModal) {
      closeSettingsModal();
    }
  });

  els.modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (draftSettings.mode === btn.dataset.mode) return;
      sound.playClick();
      draftSettings.mode = btn.dataset.mode;
      syncSettingsModalUI();
    });
  });

  els.caseBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (draftSettings.letterCase === btn.dataset.case) return;
      sound.playClick();
      draftSettings.letterCase = btn.dataset.case;
      syncSettingsModalUI();
    });
  });

  els.orderBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (draftSettings.order === btn.dataset.order) return;
      sound.playClick();
      draftSettings.order = btn.dataset.order;
      syncSettingsModalUI();
    });
  });

  els.pairSlider.addEventListener("input", (e) => {
    setDraftPairCount(Number(e.target.value));
  });

  els.pairsDec.addEventListener("click", () => {
    sound.playClick();
    setDraftPairCount(draftSettings.pairCount - 1);
  });

  els.pairsInc.addEventListener("click", () => {
    sound.playClick();
    setDraftPairCount(draftSettings.pairCount + 1);
  });

  els.soundToggle.addEventListener("click", () => {
    settings.muted = !settings.muted;
    sound.muted = settings.muted;
    saveSettings(settings);
    syncHeaderUI();
    if (!settings.muted) {
      sound.playClick();
    }
  });

  els.voiceToggle.addEventListener("click", () => {
    settings.voiceEnabled = !settings.voiceEnabled;
    voice.enabled = settings.voiceEnabled;
    saveSettings(settings);
    syncHeaderUI();
    sound.playClick();
    if (settings.voiceEnabled) {
      voice.speak("Voice on");
    } else {
      voice.stop();
    }
  });

  els.newGameBtn.addEventListener("click", () => {
    sound.playClick();
    startNewGame();
  });

  els.playAgainBtn.addEventListener("click", () => {
    sound.playClick();
    startNewGame();
  });

  els.winSettingsBtn.addEventListener("click", () => {
    sound.playClick();
    hideWinModal();
    openSettingsModal();
  });

  els.winModal.addEventListener("click", (e) => {
    if (e.target === els.winModal) {
      hideWinModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!els.settingsModal.classList.contains("hidden")) {
      closeSettingsModal();
    } else if (!els.winModal.classList.contains("hidden")) {
      hideWinModal();
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(updateGridLayout, 80);
  });

  // Boot
  startNewGame();
})();
