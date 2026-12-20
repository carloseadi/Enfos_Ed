window.ENFOS = window.ENFOS || {};

(function () {
  const {
    CLASSES, CLASS_MAP, ITEMS, ITEM_MAP, TIER_COLORS, TIER_NAMES, ICONS, ENEMIES, TOTAL_ROUNDS, getWave, getSurvivalWave, getBossRushWave, U,
    MAX_ITEM_LVL, getItemStatMult, getItemUpgradeCost, getItemTotalInvested, getItemMilestones,
    AGHANIM_COSTS, AGHANIM_PASSIVES, DIFF_MULT, CLOG_WARN, CLOG_LIMIT,
    MAX_TALENT_POINTS, MAX_TALENT_CAPACITY, TALENT_BRANCHES, TALENT_NODES, TALENT_MAP,
    getSpentPoints, canUpgradeTalent,
  } = window.ENFOS;

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  class UIController {
    constructor(game, renderer, net = null, voice = null, auth = null) {
      this.game = game;
      this.renderer = renderer;
      this.net = net;
      this.voice = voice;
      this.auth = auth;
      this.authMode = "login";
      this.talentDirty = false;

      this.selectedClassId = CLASSES[0].id;
      this.classFilter = "all";
      this.shopCat = "all";
      this.selectedShopItem = ITEMS[0].id;

      this.lastSkillHash = "";
      this.lastInvHash = "";
      this.lastShopHash = "";
      this.lastEndState = "";

      this.el = {
        modeScreen: document.getElementById("mode-select-screen"),
        csModeLabel: document.getElementById("cs-mode-label"),
        btnChangeMode: document.getElementById("btn-change-mode"),
        csScreen: document.getElementById("class-select-screen"),
        gameScreen: document.getElementById("game-screen"),
        heroGrid: document.getElementById("hero-grid"),
        heroDetail: document.getElementById("hero-detail"),
        filterBar: document.getElementById("cs-filter-bar"),
        diffModal: document.getElementById("difficulty-modal"),
        diffHeroName: document.getElementById("diff-hero-name"),
        diffCards: document.getElementById("diff-cards"),
        btnCloseDiff: document.getElementById("btn-close-diff"),
        btnDiffBack: document.getElementById("btn-diff-back"),
        btnDiffStart: document.getElementById("btn-diff-start"),
        hudDiffTag: document.getElementById("hud-diff-tag"),
        allyToggle: document.getElementById("ally-toggle-input"),
        startBtn: document.getElementById("start-game-btn"),

        hudRound: document.getElementById("hud-round"),
        hudWaveState: document.getElementById("hud-wave-state"),
        hudWaveInfo: document.getElementById("hud-wave-info"),
        hudWavePreview: document.getElementById("hud-wave-preview"),
        hudClogPill: document.getElementById("hud-clog-pill"),
        hudClogVal: document.getElementById("hud-clog-val"),
        btnNextWave: document.getElementById("btn-next-wave"),
        lifeBanner: document.getElementById("hud-life-banner"),
        lifeIcon: document.getElementById("life-icon"),
        lifeLabel: document.getElementById("hud-life-label"),
        hudLives: document.getElementById("hud-lives"),
        hudGold: document.getElementById("hud-gold"),
        hudKills: document.getElementById("hud-kills"),
        btnHeroMode: document.getElementById("btn-hero-mode"),
        btnSpeed: document.getElementById("btn-speed"),
        btnMute: document.getElementById("btn-mute"),
        btnPause: document.getElementById("btn-pause"),
        btnChangeClass: document.getElementById("btn-change-class"),

        waveBanner: document.getElementById("wave-banner"),
        targetingHint: document.getElementById("targeting-hint"),
        deathOverlay: document.getElementById("death-overlay"),
        respawnTimer: document.getElementById("respawn-timer"),
        pauseOverlay: document.getElementById("pause-overlay"),
        btnResume: document.getElementById("btn-resume"),
        btnRestartPause: document.getElementById("btn-restart-pause"),
        btnMenuPause: document.getElementById("btn-menu-pause"),

        hudPortrait: document.getElementById("hud-portrait"),
        hudLevel: document.getElementById("hud-level"),
        hudXpBar: document.getElementById("hud-xp-bar"),
        hudHeroName: document.getElementById("hud-hero-name"),
        hudAttrBadge: document.getElementById("hud-attr-badge"),
        stDmg: document.getElementById("st-dmg"),
        stArm: document.getElementById("st-arm"),
        stAs: document.getElementById("st-as"),
        stMr: document.getElementById("st-mr"),
        stCrit: document.getElementById("st-crit"),
        stAmp: document.getElementById("st-amp"),
        stStr: document.getElementById("st-str"),
        stAgi: document.getElementById("st-agi"),
        stInt: document.getElementById("st-int"),
        spIndicator: document.getElementById("sp-indicator"),
        spCount: document.getElementById("sp-count"),
        hudBuffs: document.getElementById("hud-buffs"),
        skillsRow: document.getElementById("skills-row"),
        hpFill: document.getElementById("hp-fill"),
        mpFill: document.getElementById("mp-fill"),
        hpText: document.getElementById("hp-text"),
        mpText: document.getElementById("mp-text"),
        hpRegen: document.getElementById("hp-regen"),
        mpRegen: document.getElementById("mp-regen"),
        invGrid: document.getElementById("inv-grid"),
        btnAghanim: document.getElementById("btn-aghanim"),
        aghIcon: document.getElementById("agh-icon"),
        aghLvl: document.getElementById("agh-lvl"),
        aghUpDot: document.getElementById("agh-up-dot"),
        btnShop: document.getElementById("btn-shop"),

        shopModal: document.getElementById("shop-modal"),
        shopGoldVal: document.getElementById("shop-gold-val"),
        btnCloseShop: document.getElementById("btn-close-shop"),
        shopTabs: document.getElementById("shop-tabs"),
        shopGrid: document.getElementById("shop-items-grid"),
        shopDetail: document.getElementById("shop-detail"),
        shopInvPreview: document.getElementById("shop-inv-preview"),

        endModal: document.getElementById("endgame-modal"),
        endKicker: document.getElementById("endgame-kicker"),
        endTitle: document.getElementById("endgame-title"),
        endDesc: document.getElementById("endgame-desc"),
        endStats: document.getElementById("endgame-stats"),
        endActions: document.getElementById("endgame-actions"),

        // Multiplayer lobby
        btnOpenMp: document.getElementById("btn-open-mp"),
        mpModal: document.getElementById("mp-modal"),
        btnCloseMp: document.getElementById("btn-close-mp"),
        mpStatusMsg: document.getElementById("mp-status-msg"),
        mpConnectView: document.getElementById("mp-connect-view"),
        mpLobbyView: document.getElementById("mp-lobby-view"),
        mpNick: document.getElementById("mp-nick"),
        mpClass: document.getElementById("mp-class"),
        mpUrl: document.getElementById("mp-url"),
        btnMpCreate: document.getElementById("btn-mp-create"),
        mpCodeInput: document.getElementById("mp-code-input"),
        btnMpJoin: document.getElementById("btn-mp-join"),
        mpRoomCode: document.getElementById("mp-room-code"),
        btnMpCopy: document.getElementById("btn-mp-copy"),
        mpMode: document.getElementById("mp-mode"),
        mpDiff: document.getElementById("mp-diff"),
        mpLobbyClass: document.getElementById("mp-lobby-class"),
        mpPlayersList: document.getElementById("mp-players-list"),
        btnMpLeave: document.getElementById("btn-mp-leave"),
        btnMpMic: document.getElementById("btn-mp-mic"),
        btnMpReady: document.getElementById("btn-mp-ready"),
        btnMpStart: document.getElementById("btn-mp-start"),
        btnVoiceMic: document.getElementById("btn-voice-mic"),
        hudVoiceStrip: document.getElementById("hud-voice-strip"),

        // Auth screen & account bar
        authScreen: document.getElementById("auth-screen"),
        authTabLogin: document.getElementById("auth-tab-login"),
        authTabReg: document.getElementById("auth-tab-reg"),
        authForm: document.getElementById("auth-form"),
        authUsername: document.getElementById("auth-username"),
        authPassword: document.getElementById("auth-password"),
        authMsg: document.getElementById("auth-msg"),
        authSubmitBtn: document.getElementById("auth-submit-btn"),
        btnAuthGuest: document.getElementById("btn-auth-guest"),
        accUsername: document.getElementById("acc-username"),
        accTalPts: document.getElementById("acc-tal-pts"),
        btnAccLogout: document.getElementById("btn-acc-logout"),

        // Talent Tree modal
        talentModal: document.getElementById("talent-modal"),
        btnOpenTalentsMs: document.getElementById("btn-open-talents-ms"),
        btnOpenTalentsCs: document.getElementById("btn-open-talents-cs"),
        talBadgeMs: document.getElementById("tal-badge-ms"),
        talBadgeCs: document.getElementById("tal-badge-cs"),
        btnCloseTalents: document.getElementById("btn-close-talents"),
        btnDoneTalents: document.getElementById("btn-done-talents"),
        btnSaveTalents: document.getElementById("btn-save-talents"),
        talSaveStatus: document.getElementById("tal-save-status"),
        btnResetTalents: document.getElementById("btn-reset-talents"),
        talAvail: document.getElementById("tal-avail"),
        talSpent: document.getElementById("tal-spent"),
        talEarned: document.getElementById("tal-earned"),
        talentBranches: document.getElementById("talent-branches"),
        talentDetailLine: document.getElementById("talent-detail-line"),

        tooltip: document.getElementById("floating-tooltip"),
      };

      this.el.lifeIcon.innerHTML = ICONS.heart;
      this.el.aghIcon.innerHTML = ICONS.aghanim;
      this.bindEvents();
      this.bindAuthEvents();
      this.bindTalentEvents();
      this.bindMultiplayerEvents();
      this.refreshTalentBadges();
      this.initAuth();
      this.renderClassGrid();
      this.renderClassDetail();
    }

    act(cmd, localFn) {
      if (this.net && this.net.inMatch) this.net.sendCmd(cmd);
      else localFn();
    }

    bindMultiplayerEvents() {
      if (!this.net || !this.el.btnOpenMp) return;
      const clsOpts = CLASSES.map((c) => `<option value="${c.id}">${c.name} (${c.primaryAttr})</option>`).join("");
      this.el.mpClass.innerHTML = clsOpts;
      this.el.mpLobbyClass.innerHTML = clsOpts;
      this.el.mpUrl.value = this.net.defaultWsUrl();

      const setMsg = (txt, isErr = false) => {
        this.el.mpStatusMsg.textContent = txt || "";
        this.el.mpStatusMsg.classList.toggle("err", !!isErr);
      };
      this.net.onStatus = (m) => setMsg(m, false);
      this.net.onError = (m) => setMsg(m, true);
      if (this.voice) {
        this.net.onRtcSignal = (from, data) => this.voice.handleSignal(from, data);
        this.net.onVoiceState = (msg) => this.voice.handleRemoteState(msg);
        this.voice.onNotice = (m, isErr) => setMsg(m, isErr);
        this.voice.onUpdate = () => {
          this.updateMicButtons();
          if (this.net.room && !this.el.mpLobbyView.classList.contains("hidden")) {
            this.renderMpLobby(this.net.room);
          }
          this.renderHudVoiceStrip();
        };
        if (this.el.btnMpMic) this.el.btnMpMic.addEventListener("click", () => this.voice.toggleMic());
        if (this.el.btnVoiceMic) this.el.btnVoiceMic.addEventListener("click", () => this.voice.toggleMic());
      }
      this.net.onRoomUpdate = (room) => {
        if (this.voice && room.players) this.voice.syncPeers(room.players);
        this.renderMpLobby(room);
      };
      this.net.onMatchStart = (info) => {
        this.el.mpModal.classList.add("hidden");
        this.el.modeScreen.classList.add("hidden");
        this.el.csScreen.classList.add("hidden");
        this.el.gameScreen.classList.remove("hidden");
        this.el.endModal.classList.add("hidden");
        this.lastSkillHash = "";
        this.lastInvHash = "";
        this.lastShopHash = "";
        this.lastEndState = "";
        this.game.gameMode = info.mode;
        this.game.difficulty = info.difficulty;
        this.game.state = "playing";
        this.game.talentAwardedThisRun = false;
        this.game.lastTalentReward = 0;
        this.game.heroes = [];
        this.game.enemies = [];
        this.game.summons = [];
        this.game.projectiles = [];
        this.game.zones = [];
        this.game.beams = [];
        this.game.rings = [];
        this.game.particles = [];
        this.game.texts = [];
        this.game.runes = [];
        this.game.mines = [];
        this.game.moveMarker = null;
        this.game.shake = 0;
        const me = this.net.room && this.net.room.players.find((p) => p.id === this.net.playerId);
        const cls = CLASS_MAP[(me && me.classId) || "paladin"];
        this.selectedClassId = cls.id;
        const spawnY = info.mode === "enfos" ? 625 : 420;
        this.game.hero = {
          id: -1, cls, classId: cls.id, x: 700, y: spawnY, r: 20, facing: -Math.PI / 2,
          level: 1, xp: 0, xpNext: 100, hp: 100, mp: 100, shield: 0, gold: 0, alive: true,
          walkAnim: 0, attackAnim: 0, castAnim: 0, hitFlash: 0, spinTimer: 0, aghLevel: 0, passiveCd: 0, passiveStacks: 0, fusionTokens: 0,
          skillLevels: [1, 0, 0, 0], skillCds: [0, 0, 0, 0], skillPoints: 0,
          inventory: [null, null, null, null, null, null], tomes: { str: 0, agi: 0, int: 0, dmg: 0 }, buffs: {},
          stats: { maxHp: 100, maxMp: 100, hpRegen: 0, mpRegen: 0, totalDmg: 0, armor: 0, as: 1, mr: 0, critChance: 0, spellAmp: 0, burnAura: 0, str: 10, agi: 10, int: 10 },
        };
        if (this.renderer && this.renderer.resetScene) this.renderer.resetScene();
        if (this.renderer && this.renderer.setGameMode) this.renderer.setGameMode(info.mode);
        const dm = DIFF_MULT[info.difficulty] || DIFF_MULT.normal;
        if (this.el.hudDiffTag) {
          this.el.hudDiffTag.textContent = dm.label.toUpperCase();
          this.el.hudDiffTag.style.color = dm.color;
          this.el.hudDiffTag.style.borderColor = dm.color;
        }
        const isPvp = info.mode === "pvp";
        const isSurv = info.mode === "survival" || info.mode === "boss_rush";
        if (this.el.lifeLabel) this.el.lifeLabel.textContent = isPvp ? "DUELO · PLACAR" : info.mode === "boss_rush" ? "BOSS RUSH · TEMPO" : isSurv ? "SURVIVAL · TEMPO" : "SANTUÁRIO";
        if (this.el.lifeIcon) this.el.lifeIcon.innerHTML = isPvp ? "⚔" : isSurv ? "⏱" : ICONS.heart;
        if (this.el.lifeBanner) {
          this.el.lifeBanner.classList.toggle("survival-mode", isSurv);
          this.el.lifeBanner.classList.toggle("pvp-mode", isPvp);
        }
        this.el.hudPortrait.innerHTML = ICONS[cls.portrait];
        this.el.hudHeroName.textContent = cls.name;
        this.el.hudAttrBadge.textContent = cls.primaryAttr;
        this.el.hudAttrBadge.className = `attr-badge attr-${cls.primaryAttr}`;
        if (this.el.btnVoiceMic) this.el.btnVoiceMic.classList.remove("hidden");
        if (this.el.hudVoiceStrip) this.el.hudVoiceStrip.classList.remove("hidden");
        this.updateMicButtons();
        this.renderHudVoiceStrip();
        this.renderer.resize();
        requestAnimationFrame(() => this.renderer.resize());
        this.buildSkillsRow();
      };
      this.net.onBackToLobby = () => {
        this.game.state = "menu";
        this.game.talentAwardedThisRun = false;
        if (this.renderer && this.renderer.resetScene) this.renderer.resetScene();
        this.el.gameScreen.classList.add("hidden");
        this.el.endModal.classList.add("hidden");
        this.el.modeScreen.classList.remove("hidden");
        this.el.mpModal.classList.remove("hidden");
      };
      this.net.onTalentReward = () => {
        if (this.auth && this.auth.user) this.auth.syncEndgame(this.game.talents, false);
        this.refreshTalentBadges();
        if (!this.el.endModal.classList.contains("hidden")) {
          this.showEndgame(this.game.state === "victory");
        }
      };

      this.el.btnOpenMp.addEventListener("click", () => {
        setMsg(location.protocol === "file:" ? "Dica: execute jogar-online.bat e abra http://localhost:3000" : "");
        this.el.mpModal.classList.remove("hidden");
      });
      this.el.btnCloseMp.addEventListener("click", () => this.el.mpModal.classList.add("hidden"));
      this.el.btnMpCreate.addEventListener("click", () => {
        this.net.createRoom(this.el.mpUrl.value, {
          name: this.el.mpNick.value || "Host",
          classId: this.el.mpClass.value,
          mode: this.el.mpMode.value,
          difficulty: this.el.mpDiff.value,
        });
      });
      this.el.btnMpJoin.addEventListener("click", () => {
        const code = this.el.mpCodeInput.value.trim().toUpperCase();
        if (!code) { setMsg("Digite o código da sala!", true); return; }
        this.net.joinRoom(this.el.mpUrl.value, {
          code,
          name: this.el.mpNick.value || "Jogador",
          classId: this.el.mpClass.value,
        });
      });
      this.el.btnMpCopy.addEventListener("click", () => {
        const code = this.el.mpRoomCode.textContent;
        if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
        setMsg(`Código ${code} copiado!`);
      });
      this.el.mpMode.addEventListener("change", () => this.net.updateLobby({ mode: this.el.mpMode.value }));
      this.el.mpDiff.addEventListener("change", () => this.net.updateLobby({ difficulty: this.el.mpDiff.value }));
      this.el.mpLobbyClass.addEventListener("change", () => this.net.updateLobby({ classId: this.el.mpLobbyClass.value }));
      this.el.btnMpReady.addEventListener("click", () => {
        const me = this.net.room && this.net.room.players.find((p) => p.id === this.net.playerId);
        this.net.updateLobby({ ready: !(me && me.ready) });
      });
      this.el.btnMpLeave.addEventListener("click", () => {
        if (this.voice) this.voice.destroy();
        this.net.leaveRoom();
        if (this.el.btnVoiceMic) this.el.btnVoiceMic.classList.add("hidden");
        if (this.el.hudVoiceStrip) this.el.hudVoiceStrip.classList.add("hidden");
        this.el.mpLobbyView.classList.add("hidden");
        this.el.mpConnectView.classList.remove("hidden");
      });
      this.el.btnMpStart.addEventListener("click", () => this.net.startGame());
    }

    updateMicButtons() {
      if (!this.voice) return;
      const on = this.voice.enabled && !this.voice.muted;
      const muted = this.voice.enabled && this.voice.muted;
      if (this.el.btnMpMic) {
        this.el.btnMpMic.textContent = on ? "🎤 Mic Ligado" : muted ? "🔇 Mutado" : "🎤 Ligar Mic";
        this.el.btnMpMic.classList.toggle("mic-on", on);
        this.el.btnMpMic.classList.toggle("mic-muted", muted);
      }
      if (this.el.btnVoiceMic) {
        this.el.btnVoiceMic.textContent = on ? "🎤" : muted ? "🔇" : "🎙";
        this.el.btnVoiceMic.classList.toggle("mic-on", on);
        this.el.btnVoiceMic.classList.toggle("mic-muted", muted);
      }
    }

    renderHudVoiceStrip() {
      if (!this.el.hudVoiceStrip || !this.voice || !this.net || !this.net.room) return;
      const speakers = this.net.room.players.filter((p) => this.voice.getPeerState(p.id).speaking);
      this.el.hudVoiceStrip.innerHTML = speakers.map((p) => `<span class="voice-pill">🎤 ${p.name}</span>`).join("");
    }

    renderMpLobby(room) {
      this.el.mpConnectView.classList.add("hidden");
      this.el.mpLobbyView.classList.remove("hidden");
      this.el.mpRoomCode.textContent = room.code;
      const isHost = room.hostId === this.net.playerId;
      this.el.mpMode.value = room.mode;
      this.el.mpDiff.value = room.difficulty;
      this.el.mpMode.disabled = !isHost;
      this.el.mpDiff.disabled = !isHost;
      this.el.btnMpStart.classList.toggle("hidden", !isHost);
      const me = room.players.find((p) => p.id === this.net.playerId);
      if (me) {
        this.el.mpLobbyClass.value = me.classId;
        this.el.btnMpReady.textContent = me.ready ? "✓ Pronto" : "Ficar Pronto";
      }
      this.el.mpPlayersList.innerHTML = room.players.map((p, idx) => {
        const cls = CLASS_MAP[p.classId];
        const vs = this.voice ? this.voice.getPeerState(p.id) : { active: false, muted: false, speaking: false };
        const isMe = p.id === this.net.playerId;
        const teamBadge = room.mode === "pvp"
          ? `<span class="mp-team-tag ${idx % 2 === 0 ? "blue" : "red"}">${idx % 2 === 0 ? "AZUL" : "VERM."}</span>`
          : "";
        const micLabel = vs.active ? (vs.muted ? "🔇" : vs.speaking ? "🟢 🎤" : "🎤") : "—";
        const muteBtn = !isMe && this.voice && vs.active
          ? `<button class="btn-mute-peer" data-mute-peer="${p.id}" title="Mutar/Desmutar jogador">${this.voice.isPeerMuted(p.id) ? "🔇" : "🔊"}</button>`
          : "";
        return `
          <div class="mp-player-row ${isMe ? "me" : ""} ${vs.speaking ? "speaking" : ""}">
            <div class="mp-p-name">${p.isHost ? "👑 " : ""}${p.name}${teamBadge}</div>
            <div class="mp-p-class">${cls ? cls.name : p.classId} <small style="color:#6be09a">🌳${p.talentPts || 0}</small></div>
            <div class="mp-p-voice">${micLabel} ${muteBtn}</div>
            <div class="mp-p-state ${p.ready ? "ok" : ""}">${p.ready ? "PRONTO" : "Aguardando"}</div>
          </div>
        `;
      }).join("");
      this.el.mpPlayersList.querySelectorAll("[data-mute-peer]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (this.voice) this.voice.toggleMutePeer(btn.dataset.mutePeer);
        });
      });
    }

    bindEvents() {
      // Mode select cards (Enfo's Classic vs Survival vs Boss Rush vs PvP!)
      this.el.modeScreen.querySelectorAll("[data-mode]").forEach((card) => {
        card.addEventListener("click", () => {
          this.game.audio.unlock();
          this.game.gameMode = card.dataset.mode === "pvp" ? "pvp" : card.dataset.mode === "survival" ? "survival" : card.dataset.mode === "boss_rush" ? "boss_rush" : "enfos";
          if (this.el.csModeLabel) {
            this.el.csModeLabel.textContent =
              this.game.gameMode === "pvp" ? "DUELO PVP (1v1–4v4 · BOT IA)"
                : this.game.gameMode === "boss_rush" ? "DUELO DE CHEFES (BOSS RUSH)"
                  : this.game.gameMode === "survival" ? "ARENA SURVIVAL (INFINITO)"
                    : "SANTUÁRIO DE ENFO (v3.8)";
          }
          this.el.modeScreen.classList.add("hidden");
          this.el.csScreen.classList.remove("hidden");
        });
      });
      if (this.el.btnChangeMode) {
        this.el.btnChangeMode.addEventListener("click", () => {
          this.el.csScreen.classList.add("hidden");
          this.el.modeScreen.classList.remove("hidden");
        });
      }

      // Class select filters
      this.el.filterBar.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-filter]");
        if (!btn) return;
        this.classFilter = btn.dataset.filter;
        this.el.filterBar.querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
        this.renderClassGrid();
      });

      this.el.startBtn.addEventListener("click", () => {
        this.game.audio.unlock();
        this.openDifficultyModal();
      });
      this.el.btnCloseDiff.addEventListener("click", () => this.el.diffModal.classList.add("hidden"));
      this.el.btnDiffBack.addEventListener("click", () => this.el.diffModal.classList.add("hidden"));
      this.el.btnDiffStart.addEventListener("click", () => {
        this.el.diffModal.classList.add("hidden");
        this.game.audio.unlock();
        this.startMatch();
      });

      // Top HUD buttons
      this.el.btnNextWave.addEventListener("click", () => {
        this.game.audio.unlock();
        this.act({ type: "skipWave" }, () => this.game.startNextWaveEarly());
      });
      if (this.el.btnHeroMode) {
        this.el.btnHeroMode.addEventListener("click", () => {
          if (!this.renderer || !this.renderer.setHeroMode) return;
          const next = this.renderer.heroMode === "3d" ? "sprite" : "3d";
          this.renderer.setHeroMode(next);
          this.el.btnHeroMode.textContent = next === "3d" ? "3D" : "Arte";
        });
      }
      this.el.btnSpeed.addEventListener("click", () => {
        const next = this.game.speedMult === 1 ? 1.5 : this.game.speedMult === 1.5 ? 2 : 1;
        this.game.speedMult = next;
        this.el.btnSpeed.textContent = `${next}x`;
      });
      this.el.btnMute.addEventListener("click", () => {
        this.game.audio.muted = !this.game.audio.muted;
        this.el.btnMute.textContent = this.game.audio.muted ? "🔇" : "🔊";
      });
      this.el.btnPause.addEventListener("click", () => this.togglePause());
      this.el.btnChangeClass.addEventListener("click", () => this.returnToMenu());

      this.el.btnResume.addEventListener("click", () => { this.game.state = "playing"; });
      this.el.btnRestartPause.addEventListener("click", () => this.startMatch());
      this.el.btnMenuPause.addEventListener("click", () => this.returnToMenu());

      // Dedicated Aghanim Slot button
      this.el.btnAghanim.addEventListener("click", () => {
        this.act({ type: "upgradeAgh" }, () => this.game.upgradeAghanim());
        this.lastShopHash = "";
      });
      this.el.btnAghanim.addEventListener("mouseenter", (e) => this.showAghTooltip(e));
      this.el.btnAghanim.addEventListener("mouseleave", () => this.hideTooltip());

      // Shop buttons
      this.el.btnShop.addEventListener("click", () => {
        this.game.shopOpen = !this.game.shopOpen;
        if (this.game.shopOpen) this.game.rmbHeld = false;
        this.lastShopHash = "";
      });
      this.el.btnCloseShop.addEventListener("click", () => { this.game.shopOpen = false; });
      this.el.shopModal.addEventListener("click", (e) => {
        if (e.target === this.el.shopModal) this.game.shopOpen = false;
      });
      this.el.shopTabs.addEventListener("click", (e) => {
        const tab = e.target.closest("[data-cat]");
        if (!tab) return;
        this.shopCat = tab.dataset.cat;
        this.el.shopTabs.querySelectorAll(".shop-tab").forEach((b) => b.classList.toggle("active", b === tab));
        this.lastShopHash = "";
      });

      // Minimap click-to-move (works for both Enfo's & larger Survival arena!)
      const mini = document.getElementById("minimap-canvas");
      mini.addEventListener("mousedown", (e) => {
        const rect = mini.getBoundingClientRect();
        const world = this.game.getWorld ? this.game.getWorld() : U.WORLD;
        const ox = world.MIN_X || 0;
        const oy = world.MIN_Y || 0;
        const wx = ox + ((e.clientX - rect.left) / rect.width) * world.W;
        const wy = oy + ((e.clientY - rect.top) / rect.height) * world.H;
        this.act({ type: "rmb", x: wx, y: wy }, () => this.game.handleRightClick(wx, wy));
      });
      mini.addEventListener("contextmenu", (e) => e.preventDefault());

      // Global tooltip hide on leaving buttons
      document.addEventListener("mousemove", (e) => {
        if (!this.el.tooltip.classList.contains("hidden")) {
          this.positionTooltip(e.clientX, e.clientY);
        }
      });
    }

    openDifficultyModal() {
      const cls = CLASS_MAP[this.selectedClassId];
      const isPvp = this.game.gameMode === "pvp";
      const isSurv = this.game.gameMode === "survival" || this.game.gameMode === "boss_rush";
      this.el.diffHeroName.textContent = `${cls.name} · ${isPvp ? "Duelo PvP" : this.game.gameMode === "boss_rush" ? "Boss Rush" : isSurv ? "Survival" : "Enfo's"}`;
      const keys = ["easy", "normal", "hard", "insane", "impossible"];
      this.el.diffCards.innerHTML = keys.map((k) => {
        const d = DIFF_MULT[k];
        return `
          <button class="diff-card ${this.game.difficulty === k ? "selected" : ""}" data-diff-key="${k}" style="--diff-col:${d.color}">
            <div class="dc-title">${d.label}</div>
            <div class="dc-desc">${isPvp ? "Ajusta apenas o bônus de Talentos ganho no fim do duelo." : d.desc}</div>
            <div class="dc-stats">
              <div><span>Horda</span><b>${isPvp ? "Sem creeps" : Math.round(d.count * 100) + "%"}</b></div>
              <div><span>HP Inim.</span><b>${isPvp ? "100%" : d.hp.toFixed(2) + "×"}</b></div>
              <div><span>Dano Inim.</span><b>${isPvp ? "PvP 0.36×" : d.dmg.toFixed(2) + "×"}</b></div>
              <div><span>Vel. / Arm</span><b>${isPvp ? "Normal" : Math.round((d.spd || 1) * 100) + "% / +" + (d.armorAdd || 0)}</b></div>
              <div><span>Ouro / XP</span><b class="dc-gold">${isPvp ? "+650g/R" : Math.round(d.gold * 100) + "% / " + Math.round((d.xp || 1) * 100) + "%"}</b></div>
              <div><span>Vidas</span><b>${isPvp ? "Melhor de 5" : isSurv ? "1 (Morreu Fim)" : d.lives}</b></div>
            </div>
          </button>
        `;
      }).join("");
      this.el.diffCards.querySelectorAll("[data-diff-key]").forEach((card) => {
        card.addEventListener("click", () => {
          this.game.difficulty = card.dataset.diffKey;
          this.el.diffCards.querySelectorAll(".diff-card").forEach((c) => c.classList.toggle("selected", c === card));
        });
        card.addEventListener("dblclick", () => {
          this.game.difficulty = card.dataset.diffKey;
          this.el.diffModal.classList.add("hidden");
          this.startMatch();
        });
      });
      this.el.diffModal.classList.remove("hidden");
    }

    startMatch() {
      this.el.diffModal.classList.add("hidden");
      this.el.csScreen.classList.add("hidden");
      this.el.gameScreen.classList.remove("hidden");
      this.el.endModal.classList.add("hidden");
      this.lastSkillHash = "";
      this.lastInvHash = "";
      this.lastShopHash = "";
      this.lastEndState = "";
      this.game.startNewGame(this.selectedClassId, this.game.difficulty, this.el.allyToggle.checked, this.game.gameMode);
      if (this.renderer && this.renderer.resetScene) this.renderer.resetScene();
      if (this.renderer && this.renderer.setGameMode) this.renderer.setGameMode(this.game.gameMode);
      const isPvp = this.game.gameMode === "pvp";
      const isSurv = this.game.gameMode === "survival" || this.game.gameMode === "boss_rush";
      const isBossRush = this.game.gameMode === "boss_rush";
      if (this.el.lifeLabel) this.el.lifeLabel.textContent = isPvp ? "DUELO · PLACAR" : isBossRush ? "BOSS RUSH · TEMPO" : isSurv ? "SURVIVAL · TEMPO" : "SANTUÁRIO";
      if (this.el.lifeIcon) this.el.lifeIcon.innerHTML = isPvp ? "⚔" : isSurv ? "⏱" : ICONS.heart;
      if (this.el.lifeBanner) {
        this.el.lifeBanner.classList.toggle("survival-mode", isSurv);
        this.el.lifeBanner.classList.toggle("pvp-mode", isPvp);
      }
      const dm = DIFF_MULT[this.game.difficulty] || DIFF_MULT.normal;
      if (this.el.hudDiffTag) {
        this.el.hudDiffTag.textContent = dm.label.toUpperCase();
        this.el.hudDiffTag.style.color = dm.color;
        this.el.hudDiffTag.style.borderColor = dm.color;
      }
      this.renderer.resize();
      const cls = CLASS_MAP[this.selectedClassId];
      this.el.hudPortrait.innerHTML = ICONS[cls.portrait];
      this.el.hudHeroName.textContent = cls.name;
      this.el.hudAttrBadge.textContent = cls.primaryAttr;
      this.el.hudAttrBadge.className = `attr-badge attr-${cls.primaryAttr}`;
      this.el.btnSpeed.textContent = "1x";
      this.buildSkillsRow();
      this.sync(true);
    }

    returnToMenu() {
      this.game.state = "menu";
      this.game.shopOpen = false;
      this.hideTooltip();
      this.el.endModal.classList.add("hidden");
      this.el.shopModal.classList.add("hidden");
      this.el.gameScreen.classList.add("hidden");
      this.el.csScreen.classList.remove("hidden");
    }

    togglePause() {
      if (this.game.state === "playing") this.game.state = "paused";
      else if (this.game.state === "paused") this.game.state = "playing";
    }

    // ==================== CLASS SELECT ====================
    renderClassGrid() {
      const f = this.classFilter;
      const list = CLASSES.filter((c) => {
        if (f === "all") return true;
        if (f === "STR" || f === "AGI" || f === "INT") return c.primaryAttr === f;
        if (f === "melee" || f === "ranged") return c.rangeType === f;
        return c.damageTags.includes(f);
      });

      this.el.heroGrid.innerHTML = list.map((c) => `
        <div class="hero-card ${c.id === this.selectedClassId ? "selected" : ""}" data-cid="${c.id}">
          <div class="hc-icon">${ICONS[c.portrait]}</div>
          <div class="hc-name">${c.name}</div>
          <div class="hc-role">${c.role}</div>
          <div class="hc-tags">
            <span class="attr-badge attr-${c.primaryAttr}">${c.primaryAttr}</span>
            <span class="tag-mini">${c.rangeType === "melee" ? "Melee" : "Ranged"}</span>
          </div>
        </div>
      `).join("");

      this.el.heroGrid.querySelectorAll(".hero-card").forEach((card) => {
        card.addEventListener("click", () => {
          this.selectedClassId = card.dataset.cid;
          this.el.heroGrid.querySelectorAll(".hero-card").forEach((c) => c.classList.toggle("selected", c === card));
          this.renderClassDetail();
        });
      });
    }

    renderClassDetail() {
      const c = CLASS_MAP[this.selectedClassId];
      const b = c.base;
      const previewStats = {
        str: b.str, agi: b.agi, int: b.int,
        totalDmg: Math.round(b.dmg + (c.primaryAttr === "STR" ? b.str : c.primaryAttr === "AGI" ? b.agi : b.int) * 1.15),
      };
      this.el.heroDetail.innerHTML = `
        <div class="hd-banner" style="background-image: linear-gradient(180deg, rgba(12,16,13,0.18) 0%, rgba(15,19,24,0.96) 100%), url('assets/portraits/${c.portrait}.jpg')">
          <div class="hd-banner-content">
            <h2 class="hd-name">${c.name}</h2>
            <div class="hd-sub">${c.title} · ${c.role}</div>
            <div style="margin-top:5px;display:flex;gap:4px;flex-wrap:wrap;">
              <span class="attr-badge attr-${c.primaryAttr}">${c.primaryAttr}</span>
              ${c.tags.map((t) => `<span class="tag-mini">${t}</span>`).join("")}
            </div>
          </div>
        </div>
        <p class="hd-lore">${c.lore}</p>
        <div class="hd-stats-strip">
          <div class="hd-stat"><span class="k">FORÇA</span><span class="v attr-c-str">${b.str} (+${b.strGain})</span></div>
          <div class="hd-stat"><span class="k">AGILID.</span><span class="v attr-c-agi">${b.agi} (+${b.agiGain})</span></div>
          <div class="hd-stat"><span class="k">INTELIG.</span><span class="v attr-c-int">${b.int} (+${b.intGain})</span></div>
          <div class="hd-stat"><span class="k">ALCANCE</span><span class="v">${b.range}</span></div>
        </div>
        <div class="hd-skills-list">
          ${c.passive ? `
            <div class="hd-skill passive" style="--pcol:${c.passive.color || "#5ef2c8"}">
              <div class="hd-skill-ico">${ICONS[c.passive.icon] || ""}</div>
              <div>
                <div class="hd-skill-title">
                  <kbd>P</kbd> ${c.passive.name}
                  <span class="passive-pill">PASSIVA</span>
                </div>
                <div class="hd-skill-desc">${c.passive.desc}</div>
                <div class="hd-skill-meta">
                  <span style="color:${c.passive.color || "#78f5c8"}">Sempre ativa desde o Nível 1</span>
                </div>
              </div>
            </div>
          ` : ""}
          ${c.abilities.map((ab) => {
            const v = ab.vals(1, previewStats);
            return `
              <div class="hd-skill ${ab.ultimate ? "ultimate" : ""}">
                <div class="hd-skill-ico">${ICONS[ab.icon]}</div>
                <div>
                  <div class="hd-skill-title">
                    <kbd>${ab.key}</kbd> ${ab.name}
                    ${ab.ultimate ? '<span class="ult-pill">ULTIMATE</span>' : ""}
                  </div>
                  <div class="hd-skill-desc">${ab.desc}</div>
                  <div class="hd-skill-meta">
                    <span>Lv1: ${ab.meta(v)}</span>
                    <span>CD ${ab.cd[0]}s · ${ab.mana[0]} MP</span>
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    // ==================== IN-GAME HUD ====================
    buildSkillsRow() {
      const h = this.game.hero;
      const p = h.cls.passive;
      const passiveHtml = p ? `
        <div class="skill-slot passive-slot" data-passive-slot="1" style="--pcol:${p.color || "#5ef2c8"}">
          <div class="skill-btn passive-btn" data-passive="1">
            <div class="skill-art">${ICONS[p.icon] || ""}</div>
            <span class="skill-key passive-key">P</span>
            <span class="skill-passive-badge" id="spas-badge">∞</span>
            <div class="skill-cd-overlay hidden" id="spas-cd"></div>
          </div>
          <div class="passive-caption">PASSIVA</div>
        </div>
      ` : "";
      this.el.skillsRow.innerHTML = passiveHtml + h.cls.abilities.map((ab, idx) => `
        <div class="skill-slot" data-slot="${idx}">
          <button class="skill-lvl-btn hidden" data-up="${idx}" title="Subir nível da habilidade">+</button>
          <button class="skill-btn ${ab.ultimate ? "ultimate" : ""}" data-cast="${idx}">
            <div class="skill-art">${ICONS[ab.icon]}</div>
            <span class="skill-key">${ab.key}</span>
            <span class="skill-mana" id="sm-${idx}">0</span>
            <div class="skill-cd-overlay hidden" id="scd-${idx}"></div>
          </button>
          <div class="skill-pips" id="spips-${idx}">
            ${Array.from({ length: ab.maxLvl }).map(() => `<span class="pip"></span>`).join("")}
          </div>
        </div>
      `).join("");

      this.el.skillsRow.querySelectorAll("[data-up]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.up, 10);
          this.act({ type: "upgradeSkill", idx }, () => this.game.upgradeSkill(idx));
        });
      });
      this.el.skillsRow.querySelectorAll("[data-cast]").forEach((btn) => {
        const idx = parseInt(btn.dataset.cast, 10);
        btn.addEventListener("click", () => {
          if (this.net && this.net.inMatch) {
            const ab = this.game.hero.cls.abilities[idx];
            if (ab.target === "self") this.net.sendCmd({ type: "cast", idx, x: this.game.hero.x, y: this.game.hero.y });
            else this.game.pendingSkill = this.game.pendingSkill === idx ? null : idx;
          } else {
            this.game.selectSkillFromHud(idx);
          }
        });
        btn.addEventListener("mouseenter", (e) => this.showSkillTooltip(idx, e));
        btn.addEventListener("mouseleave", () => this.hideTooltip());
      });
      const pasBtn = this.el.skillsRow.querySelector("[data-passive]");
      if (pasBtn) {
        pasBtn.addEventListener("mouseenter", (e) => this.showPassiveTooltip(e));
        pasBtn.addEventListener("mouseleave", () => this.hideTooltip());
      }
    }

    sync(force = false) {
      const g = this.game;
      if (g.state === "menu" || !g.hero) return;
      const h = g.hero;
      const s = h.stats;

      // Top HUD (Enfo's v3.8 vs Arena Survival vs Boss Rush vs Duelo PvP!)
      const isPvp = g.gameMode === "pvp";
      const isSurv = g.gameMode === "survival" || g.gameMode === "boss_rush";
      const isBossRush = g.gameMode === "boss_rush";
      if (isPvp) {
        const s0 = (g.pvpScore && g.pvpScore[0]) || 0;
        const s1 = (g.pvpScore && g.pvpScore[1]) || 0;
        const alive0 = (g.heroes || []).filter((hh) => hh.team === 0 && hh.alive).length;
        const alive1 = (g.heroes || []).filter((hh) => hh.team === 1 && hh.alive).length;
        this.el.hudRound.textContent = `PVP R${g.round}`;
        if (g.pvpPhase === "prep") {
          this.el.hudWaveState.textContent = "PREPARAÇÃO";
          this.el.hudWaveInfo.textContent = `${Math.max(1, Math.ceil(g.pvpTimer || 0))}s`;
        } else if (g.pvpPhase === "round_end") {
          this.el.hudWaveState.textContent = "FIM DO ROUND";
          this.el.hudWaveInfo.textContent = `Próx. em ${Math.max(1, Math.ceil(g.pvpTimer || 0))}s`;
        } else {
          this.el.hudWaveState.textContent = "LUTEM!";
          this.el.hudWaveInfo.textContent = `Azul ${alive0} × ${alive1} Verm.`;
        }
        this.el.btnNextWave.disabled = true;
        this.el.btnNextWave.textContent = "Duelo PvP";
        if (this.el.hudClogPill) this.el.hudClogPill.classList.add("hidden");
        this.el.hudWavePreview.textContent = `Primeiro a ${g.pvpTargetWins || 3} vitórias · Zero creeps!`;
        this.el.hudLives.textContent = `AZUL ${s0} × ${s1} VERM.`;
      } else {
        this.el.hudRound.textContent = isBossRush ? `Chefe ${g.round} (∞)` : isSurv ? `Horda ${g.round} (∞)` : (g.infiniteMode ? `${g.round} (∞)` : `${g.round} / ${TOTAL_ROUNDS}`);
        const aliveCount = g.enemies.length;
        const queuedCount = g.isMultiplayer ? (g._netQueued || 0) : (g.spawnQueue.length + g.pulseQueue.reduce((a, b) => a + b.length, 0));
        if (g.wavePhase === "prep") {
          this.el.hudWaveState.textContent = "PREPARAÇÃO";
          this.el.hudWaveInfo.textContent = `${Math.ceil(g.prepTimer)}s`;
          this.el.btnNextWave.disabled = false;
          this.el.btnNextWave.textContent = `▶ Iniciar (+${Math.max(0, Math.round(g.prepTimer * 4))}g)`;
        } else if (g.wavePhase === "spawning") {
          this.el.hudWaveState.textContent = isBossRush ? "CHEGANDO" : `LEVA ${Math.max(1, g.pulseIndex)}/${g.pulseTotal || 1}`;
          this.el.hudWaveInfo.textContent = isBossRush ? `${aliveCount} chefes` : `${aliveCount} vivos · +${queuedCount}`;
          this.el.btnNextWave.disabled = true;
          this.el.btnNextWave.textContent = "Em combate";
        } else if (g.wavePhase === "boss_fight") {
          this.el.hudWaveState.textContent = "DUELO";
          this.el.hudWaveInfo.textContent = `${aliveCount} chefe(s)`;
          this.el.btnNextWave.disabled = true;
          this.el.btnNextWave.textContent = "Elimine o Chefe";
        } else if (g.wavePhase === "break") {
          this.el.hudWaveState.textContent = isBossRush ? `CHEFE ${g.round + 1}` : isSurv ? `HORDA ${g.round + 1}` : `PRÓX. R${g.round + 1}`;
          this.el.hudWaveInfo.textContent = `${Math.ceil(g.prepTimer)}s · ${aliveCount} vivos`;
          this.el.btnNextWave.disabled = false;
          this.el.btnNextWave.textContent = `▶ ${isBossRush ? "C" : isSurv ? "H" : "R"}${g.round + 1} (+${Math.max(0, Math.round(g.prepTimer * 4))}g)`;
        } else {
          this.el.hudWaveState.textContent = "FINAL";
          this.el.hudWaveInfo.textContent = `${aliveCount} vivos`;
          this.el.btnNextWave.disabled = true;
          this.el.btnNextWave.textContent = "Última onda";
        }
        if (this.el.hudClogPill && this.el.hudClogVal) {
          const showClog = !isSurv && aliveCount >= (CLOG_WARN || 65);
          this.el.hudClogPill.classList.toggle("hidden", !showClog);
          this.el.hudClogPill.classList.toggle("critical", aliveCount >= (CLOG_LIMIT || 90));
          this.el.hudClogVal.textContent = `${aliveCount} / ${CLOG_LIMIT || 90}`;
        }
        if (g.currentWave) {
          const dm = DIFF_MULT[g.difficulty] || DIFF_MULT.normal;
          if (g.wavePhase === "prep") {
            const names = g.currentWave.groups.map((gr) => {
              const cnt = !gr.type.startsWith("boss") ? Math.max(1, Math.round(gr.count * dm.count)) : gr.count;
              return `${cnt}× ${ENEMIES[gr.type].name.split(",")[0]}`;
            }).join(" · ");
            this.el.hudWavePreview.textContent = `Próx: ${names}`;
          } else if (g.wavePhase === "break") {
            const nxt = isBossRush ? getBossRushWave(g.round + 1) : isSurv ? getSurvivalWave(g.round + 1) : getWave(g.round + 1);
            this.el.hudWavePreview.textContent = `Próx: ${nxt.name}`;
          } else {
            this.el.hudWavePreview.textContent = g.currentWave.name;
          }
        }
        this.el.hudLives.textContent = isSurv ? fmtTime(g.survivalTime) : `${g.lives} / ${g.maxLives}`;
      }
      this.el.hudGold.textContent = U.fmt(g.gold);
      this.el.hudKills.textContent = isPvp ? `${h.pvpKills || 0}/${h.pvpDeaths || 0}` : g.kills;

      // Banner inside canvas
      if (g.banner) {
        this.el.waveBanner.classList.remove("hidden");
        this.el.waveBanner.classList.toggle("boss", !!g.banner.boss);
        this.el.waveBanner.innerHTML = `<div class="wb-title">${g.banner.title}</div><div class="wb-sub">${g.banner.sub}</div>`;
      } else {
        this.el.waveBanner.classList.add("hidden");
      }

      if (g.pendingSkill !== null) {
        const ab = h.cls.abilities[g.pendingSkill];
        this.el.targetingHint.classList.remove("hidden");
        this.el.targetingHint.textContent = `Clique na arena para conjurar ${ab.name} · ESC ou Botão Direito cancela`;
      } else if (g.attackMovePending) {
        this.el.targetingHint.classList.remove("hidden");
        this.el.targetingHint.textContent = "Attack-Move: Clique esquerdo para avançar atacando · ESC ou RMB cancela";
      } else {
        this.el.targetingHint.classList.add("hidden");
      }

      // Death / Pause overlays
      if (!h.alive && g.state === "playing") {
        this.el.deathOverlay.classList.remove("hidden");
        const rProg = h.reviveProgress || 0;
        this.el.respawnTimer.textContent = rProg > 0
          ? `${Math.max(1, Math.ceil(h.respawnTimer))} (Aliado revivendo: ${Math.max(0, 5 - rProg).toFixed(1)}s)`
          : `${Math.max(1, Math.ceil(h.respawnTimer))}${g.isMultiplayer && !isPvp ? " · Aliado pode reviver (5s)" : ""}`;
      } else {
        this.el.deathOverlay.classList.add("hidden");
      }
      this.el.pauseOverlay.classList.toggle("hidden", g.state !== "paused");

      // Hero Console
      this.el.hudLevel.textContent = h.level;
      this.el.hudXpBar.style.width = `${Math.min(100, (h.xp / h.xpNext) * 100)}%`;
      this.el.stDmg.textContent = s.totalDmg;
      this.el.stArm.textContent = U.fmt1(s.armor);
      this.el.stAs.textContent = s.as.toFixed(2);
      this.el.stMr.textContent = `${Math.round(s.mr * 100)}%`;
      this.el.stCrit.textContent = `${Math.round(s.critChance * 100)}%`;
      this.el.stAmp.textContent = `${Math.round(s.spellAmp * 100)}%`;
      this.el.stStr.textContent = s.str;
      this.el.stAgi.textContent = s.agi;
      this.el.stInt.textContent = s.int;

      this.el.hpFill.style.width = `${Math.max(0, (h.hp / s.maxHp) * 100)}%`;
      this.el.mpFill.style.width = `${Math.max(0, (h.mp / s.maxMp) * 100)}%`;
      this.el.hpText.textContent = `${Math.round(h.hp)} / ${s.maxHp}${h.shield > 0 ? ` (+${Math.round(h.shield)})` : ""}`;
      this.el.mpText.textContent = `${Math.round(h.mp)} / ${s.maxMp}`;
      this.el.hpRegen.textContent = `+${s.hpRegen.toFixed(1)}/s`;
      this.el.mpRegen.textContent = `+${s.mpRegen.toFixed(1)}/s`;

      // Skill Points & Buff chips
      this.el.spIndicator.classList.toggle("hidden", h.skillPoints <= 0);
      this.el.spCount.textContent = h.skillPoints;
      const buffHtml = Object.values(h.buffs).filter((b) => b.label).map((b) => `<span class="buff-chip">${b.label} ${Math.ceil(b.dur)}s</span>`).join("");
      if (this.el.hudBuffs.innerHTML !== buffHtml) this.el.hudBuffs.innerHTML = buffHtml;

      // Innate Passive slot live badge / CD
      const pBadge = document.getElementById("spas-badge");
      const pCd = document.getElementById("spas-cd");
      if (pBadge && pCd && h.cls.passive) {
        const cdVal = h.passiveCd || 0;
        if (cdVal > 0.05) {
          pCd.classList.remove("hidden");
          pCd.textContent = cdVal >= 10 ? Math.ceil(cdVal) : cdVal.toFixed(1);
          pBadge.textContent = "CD";
        } else {
          pCd.classList.add("hidden");
          const cid = h.classId;
          const st = h.passiveStacks || 0;
          if (cid === "barbarian" || cid === "necromancer" || cid === "archer") pBadge.textContent = st > 0 ? `×${st}` : "0";
          else if (cid === "stormlord" || cid === "artillerist") pBadge.textContent = `${st}/3`;
          else if (cid === "shaman_h") pBadge.textContent = `${st}/4`;
          else if (cid === "monk") pBadge.textContent = `${st}/5`;
          else pBadge.textContent = "∞";
        }
      }

      // Skills state
      h.cls.abilities.forEach((ab, idx) => {
        const lvl = h.skillLevels[idx];
        const cd = h.skillCds[idx];
        const btn = this.el.skillsRow.querySelector(`[data-cast="${idx}"]`);
        const upBtn = this.el.skillsRow.querySelector(`[data-up="${idx}"]`);
        const manaEl = document.getElementById(`sm-${idx}`);
        const cdEl = document.getElementById(`scd-${idx}`);
        const pipsEl = document.getElementById(`spips-${idx}`);
        if (!btn) return;

        const manaCost = lvl > 0 ? ab.mana[lvl - 1] : ab.mana[0];
        manaEl.textContent = manaCost;
        btn.classList.toggle("locked", lvl <= 0);
        btn.classList.toggle("nomana", lvl > 0 && h.mp < manaCost);
        btn.classList.toggle("active-cast", g.pendingSkill === idx);

        const canUp = h.skillPoints > 0 && lvl < ab.maxLvl && (!ab.ultimate || h.level >= (6 + lvl * 3));
        upBtn.classList.toggle("hidden", !canUp);

        if (cd > 0.05) {
          cdEl.classList.remove("hidden");
          cdEl.textContent = cd >= 10 ? Math.ceil(cd) : cd.toFixed(1);
        } else {
          cdEl.classList.add("hidden");
        }

        const pipNodes = pipsEl.querySelectorAll(".pip");
        pipNodes.forEach((p, pIdx) => p.classList.toggle("filled", pIdx < lvl));
      });

      // Inventory (include gold bracket so ▲ upgrade arrows refresh live!)
      const invHash = h.inventory.map((it) => {
        if (!it) return "_";
        const itemDef = ITEM_MAP[it.id];
        const canUp = !itemDef.consumable && !itemDef.instant && (it.lvl || 1) < MAX_ITEM_LVL && g.gold >= getItemUpgradeCost(itemDef, it.lvl || 1);
        return `${it.id}:${it.lvl || 1}:${it.charges}:${Math.ceil(it.cd)}:${canUp ? 1 : 0}`;
      }).join("|");
      if (force || invHash !== this.lastInvHash) {
        this.lastInvHash = invHash;
        this.renderInventory();
      }

      // Dedicated Aghanim slot sync
      const agh = h.aghLevel || 0;
      this.el.aghLvl.textContent = agh >= 3 ? "★3/3" : `${agh}/3`;
      this.el.btnAghanim.classList.toggle("active-agh", agh > 0);
      this.el.btnAghanim.classList.toggle("max-agh", agh >= 3);
      const canBuyAgh = agh < 3 && g.gold >= AGHANIM_COSTS[agh];
      this.el.aghUpDot.classList.toggle("hidden", !canBuyAgh);

      // Shop modal
      this.el.shopModal.classList.toggle("hidden", !g.shopOpen);
      if (g.shopOpen) {
        this.el.shopGoldVal.textContent = U.fmt(g.gold);
        const shopHash = `${this.shopCat}|${this.selectedShopItem}|${Math.floor(g.gold / 5)}|${invHash}|ft:${h.fusionTokens || 0}|fa:${this.fusionSlotA}|fb:${this.fusionSlotB}`;
        if (force || shopHash !== this.lastShopHash) {
          this.lastShopHash = shopHash;
          this.renderShop();
        }
      }

      // Victory / Defeat Modal
      if ((g.state === "victory" || g.state === "defeat") && this.lastEndState !== g.state) {
        this.lastEndState = g.state;
        this.showEndgame(g.state === "victory");
      }
    }

    renderInventory() {
      const h = this.game.hero;
      this.el.invGrid.innerHTML = h.inventory.map((slot, idx) => {
        if (!slot) {
          return `<div class="inv-slot" data-inv="${idx}"><span class="inv-key">${idx + 1}</span></div>`;
        }
        const it = ITEM_MAP[slot.id];
        const iLvl = slot.lvl || 1;
        const canUpgrade = !it.consumable && !it.instant && iLvl < MAX_ITEM_LVL;
        const upCost = canUpgrade ? getItemUpgradeCost(it, iLvl) : 0;
        const affordUp = canUpgrade && this.game.gold >= upCost;
        return `
          <div class="inv-slot ${iLvl >= MAX_ITEM_LVL ? "max-lvl" : ""}" data-inv="${idx}">
            ${ICONS[it.icon]}
            <span class="inv-key">${idx + 1}</span>
            ${it.consumable ? `<span class="inv-charges">${slot.charges}</span>` : `<span class="inv-lvl ${iLvl >= MAX_ITEM_LVL ? "gold" : ""}">${iLvl >= MAX_ITEM_LVL ? "★5" : `Nv${iLvl}`}</span>`}
            ${affordUp ? `<button class="inv-up-btn" data-up-inv="${idx}" title="Aprimorar para Nv ${iLvl + 1} (${upCost}g)">▲</button>` : ""}
            ${slot.cd > 0.1 ? `<span class="inv-cd">${Math.ceil(slot.cd)}</span>` : ""}
          </div>
        `;
      }).join("");

      this.el.invGrid.querySelectorAll("[data-up-inv]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.dataset.upInv, 10);
          this.act({ type: "upgradeItem", slotIdx: idx }, () => this.game.upgradeItemSlot(idx));
          this.lastInvHash = "";
          this.lastShopHash = "";
        });
      });
      this.el.invGrid.querySelectorAll("[data-inv]").forEach((el) => {
        const idx = parseInt(el.dataset.inv, 10);
        el.addEventListener("click", () => {
          const slot = this.game.hero.inventory[idx];
          if (slot) {
            const it = ITEM_MAP[slot.id];
            if (it && it.active) this.act({ type: "useItem", slotIdx: idx }, () => this.game.useItemSlot(idx));
            else if (it && !it.consumable && !it.instant) {
              this.selectedShopItem = it.id;
              this.game.shopOpen = true;
              this.lastShopHash = "";
            }
          }
        });
        el.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          if (this.game.hero.inventory[idx]) this.act({ type: "sellItem", slotIdx: idx }, () => this.game.sellItemSlot(idx));
        });
        el.addEventListener("mouseenter", (e) => this.showInvTooltip(idx, e));
        el.addEventListener("mouseleave", () => this.hideTooltip());
      });
    }

    // ==================== SHOP MODAL ====================
    renderShop() {
      const h = this.game.hero;
      const list = ITEMS.filter((it) => this.shopCat === "all" || it.cat === this.shopCat);
      this.el.shopGrid.innerHTML = list.map((it) => {
        const ownedSlot = (!it.consumable && !it.instant) ? h.inventory.find((s) => s && s.id === it.id) : null;
        const ownedLvl = ownedSlot ? (ownedSlot.lvl || 1) : 0;
        const info = this.game.getItemCost(it.id);
        const upCost = ownedSlot && ownedLvl < MAX_ITEM_LVL ? getItemUpgradeCost(it, ownedLvl) : 0;
        const displayCost = ownedSlot && ownedLvl < MAX_ITEM_LVL ? upCost : info.cost;
        const canAfford = this.game.gold >= displayCost;
        return `
          <div class="shop-item-card ${it.isFusion || it.fusionCatalyst ? "fusion-card" : ""} ${it.id === this.selectedShopItem ? "selected" : ""} ${canAfford ? "affordable" : "unaffordable"}" data-buy-sel="${it.id}">
            <div class="si-ico">
              ${ICONS[it.icon]}
              <span class="si-tier-dot" style="background:${TIER_COLORS[it.tier]}"></span>
              ${ownedLvl > 0 ? `<span class="si-owned-lvl ${ownedLvl >= MAX_ITEM_LVL ? "gold" : ""}">Nv${ownedLvl}</span>` : ""}
            </div>
            <div class="si-name">${it.name}</div>
            <div class="si-price">${it.isFusion && !ownedSlot ? `⚗ ${h.fusionTokens || 0} + 2×Nv5` : (ownedLvl >= MAX_ITEM_LVL ? "★ MÁXIMO" : `${displayCost}g`)}</div>
            ${ownedSlot && ownedLvl < MAX_ITEM_LVL
              ? `<div class="si-discount">▲ Aprimorar → Nv${ownedLvl + 1}</div>`
              : (it.fusionCatalyst ? `<div class="si-discount">Cargas: ${h.fusionTokens || 0}</div>` : (info.ownedComponents.length > 0 ? `<div class="si-discount">Desconto peças!</div>` : ""))}
          </div>
        `;
      }).join("");

      this.el.shopGrid.querySelectorAll("[data-buy-sel]").forEach((card) => {
        const id = card.dataset.buySel;
        card.addEventListener("click", () => {
          if (this.selectedShopItem === id) {
            const ownedIdx = h.inventory.findIndex((s) => s && s.id === id);
            const it = ITEM_MAP[id];
            if (it && it.isFusion && !h.inventory.some((s) => s && s.id === id)) {
              // Require explicit picker click on Fuse button to avoid accidental sacrifice!
              this.lastShopHash = "";
              return;
            }
            if (ownedIdx >= 0 && !it.consumable && !it.instant && !it.fusionCatalyst && (h.inventory[ownedIdx].lvl || 1) < MAX_ITEM_LVL) {
              this.act({ type: "upgradeItem", slotIdx: ownedIdx }, () => this.game.upgradeItemSlot(ownedIdx));
            } else {
              this.act({ type: "buyItem", itemId: id }, () => this.game.buyItem(id));
            }
            this.lastShopHash = "";
          } else {
            this.selectedShopItem = id;
            this.lastShopHash = "";
          }
        });
      });

      // Detail panel
      const it = ITEM_MAP[this.selectedShopItem] || list[0];
      if (it) {
        const ownedIdx = (!it.consumable && !it.instant) ? h.inventory.findIndex((s) => s && s.id === it.id) : -1;
        const ownedSlot = ownedIdx >= 0 ? h.inventory[ownedIdx] : null;
        const curLvl = ownedSlot ? (ownedSlot.lvl || 1) : 1;
        const info = this.game.getItemCost(it.id);
        const ownedIds = h.inventory.filter(Boolean).map((s) => s.id);
        const canBuy = this.game.gold >= info.cost;

        let recipeHtml = "";
        if (!ownedSlot && it.recipe && it.recipe.length) {
          const tempOwned = [...ownedIds];
          recipeHtml = `
            <div class="sd-recipe">
              <div class="sd-recipe-title">RECEITA (Combina automaticamente)</div>
              <div class="sd-recipe-list">
                ${it.recipe.map((cid) => {
                  const foundAt = tempOwned.indexOf(cid);
                  if (foundAt >= 0) tempOwned.splice(foundAt, 1);
                  const c = ITEM_MAP[cid];
                  return `<div class="rec-row ${foundAt >= 0 ? "owned" : ""}"><span>${foundAt >= 0 ? "✓ " : "· "}${c.name}</span><span>${c.price}g</span></div>`;
                }).join("")}
              </div>
            </div>
          `;
        }

        const milestones = getItemMilestones(it);
        const milestoneHtml = milestones.length ? `
          <div class="sd-recipe">
            <div class="sd-recipe-title">APRIMORAMENTO Nv 1 → Nv 5 (${ownedSlot ? `Atual: Nv ${curLvl} · Stats ×${getItemStatMult(curLvl, !!it.isFusion).toFixed(2)}` : (it.isFusion ? "+50% stats por nível!" : "+45% stats por nível!")})</div>
            <div class="sd-recipe-list">
              ${milestones.map((m) => {
                const active = ownedSlot && curLvl >= m.lvl;
                return `<div class="ms-row ${active ? "active" : ""}">
                  <span class="ms-lvl">${active ? "✓" : "🔒"} Nv${m.lvl} ${m.name}</span>
                  <span class="ms-desc">${m.desc}</span>
                </div>`;
              }).join("")}
            </div>
          </div>
        ` : "";

        let actionHtml = "";
        if (it.id === "aghanim") {
          const agh = h.aghLevel || 0;
          const aghList = AGHANIM_PASSIVES[h.classId] || [];
          const aghRoadmap = `
            <div class="sd-recipe">
              <div class="sd-recipe-title">SLOT EXTRA DE AGHANIM (${agh}/3) — ${h.cls.name}</div>
              <div class="sd-recipe-list">
                ${aghList.map((p) => `<div class="ms-row ${agh >= p.lvl ? "active" : ""}">
                  <span class="ms-lvl">${agh >= p.lvl ? "✓" : "🔒"} Evolução ${p.lvl}: ${p.name}</span>
                  <span class="ms-desc">${p.desc}</span>
                </div>`).join("")}
              </div>
            </div>
          `;
          this.el.shopDetail.innerHTML = `
            <div class="sd-head">
              <div class="sd-ico">${ICONS[it.icon]}</div>
              <div>
                <div class="sd-name">Bênção de Aghanim <span class="sd-lvl-tag">${agh}/3</span></div>
                <div class="sd-tier" style="color:#63c1ff">Slot Extra Exclusivo [G] · Não ocupa mochila!</div>
              </div>
            </div>
            <div class="sd-stats">Evolui seu slot dedicado de Aghanim até 3×, concedendo 1 nova habilidade passiva exclusiva da classe por evolução!</div>
            ${aghRoadmap}
            <button class="btn-primary-gold sd-buy-btn" id="sd-buy-now" ${agh >= 3 || this.game.gold < AGHANIM_COSTS[agh] ? "disabled" : ""}>
              ${agh >= 3 ? "★ AGHANIM MÁXIMO (3/3)" : `EVOLUIR AGHANIM (${AGHANIM_COSTS[agh]}g)`}
            </button>
          `;
          const ab = document.getElementById("sd-buy-now");
          if (ab && agh < 3) ab.addEventListener("click", () => { this.act({ type: "upgradeAgh" }, () => this.game.upgradeAghanim()); this.lastShopHash = ""; });
          // Footer strip still shows inventory
          this.el.shopInvPreview.innerHTML = h.inventory.map((slot, idx) => {
            if (!slot) return `<div class="shop-inv-mini"></div>`;
            const sit = ITEM_MAP[slot.id];
            return `<div class="shop-inv-mini" data-inv-sel="${idx}">${ICONS[sit.icon]}${!sit.consumable ? `<span class="mini-lvl">${slot.lvl || 1}</span>` : ""}</div>`;
          }).join("");
          return;
        }
        if (it.fusionCatalyst || (it.isFusion && !ownedSlot)) {
          const tokens = h.fusionTokens || 0;
          const coreCost = this.game.getItemCost("fusion_core").cost;
          const archLabel = (a) => (a === "damage" ? "Dano" : a === "magic" ? "Magia" : "Defesa");
          const [reqA, reqB] = it.fusionArch || ["damage", "damage"];
          const lv5Slots = h.inventory.map((sl, idx) => {
            if (!sl) return null;
            const d = ITEM_MAP[sl.id];
            if (!d || d.consumable || d.instant || d.isFusion || (sl.lvl || 1) < MAX_ITEM_LVL) return null;
            const ar = window.ENFOS.getItemArchetype ? window.ENFOS.getItemArchetype(d) : "damage";
            return { idx, id: sl.id, def: d, arch: ar };
          }).filter(Boolean);

          // Auto-select first valid matching pair for 1-click convenience
          let selA = typeof this.fusionSlotA === "number" ? this.fusionSlotA : -1;
          let selB = typeof this.fusionSlotB === "number" ? this.fusionSlotB : -1;
          const isMatch = (i1, i2) => {
            const o1 = lv5Slots.find((x) => x.idx === i1);
            const o2 = lv5Slots.find((x) => x.idx === i2);
            if (!o1 || !o2 || i1 === i2) return false;
            return (o1.arch === reqA && o2.arch === reqB) || (o1.arch === reqB && o2.arch === reqA);
          };
          if (it.isFusion && !isMatch(selA, selB)) {
            selA = -1; selB = -1;
            for (let i = 0; i < lv5Slots.length; i++) {
              for (let j = i + 1; j < lv5Slots.length; j++) {
                if (isMatch(lv5Slots[i].idx, lv5Slots[j].idx)) {
                  selA = lv5Slots[i].idx; selB = lv5Slots[j].idx; break;
                }
              }
              if (selA >= 0) break;
            }
            this.fusionSlotA = selA; this.fusionSlotB = selB;
          }

          const pickerHtml = it.isFusion ? `
            <div class="sd-recipe">
              <div class="sd-recipe-title">SELECIONE 2 ITENS Nv 5 (${archLabel(reqA)} + ${archLabel(reqB)})</div>
              <div class="fusion-picker">
                ${h.inventory.map((sl, idx) => {
                  if (!sl) return `<button class="fusion-slot-btn" disabled>Vazio</button>`;
                  const d = ITEM_MAP[sl.id];
                  const okLv5 = d && !d.consumable && !d.instant && !d.isFusion && (sl.lvl || 1) >= MAX_ITEM_LVL;
                  const ar = okLv5 && window.ENFOS.getItemArchetype ? window.ENFOS.getItemArchetype(d) : "";
                  const picked = idx === selA || idx === selB;
                  const okArch = okLv5 && (ar === reqA || ar === reqB);
                  return `<button class="fusion-slot-btn ${picked ? "picked" : ""}" data-fus-pick="${idx}" ${okArch ? "" : "disabled"} title="${d.name} Nv${sl.lvl || 1}">
                    ${ICONS[d.icon]}
                    <span>${okLv5 ? archLabel(ar) : `Nv${sl.lvl || 1}`}</span>
                  </button>`;
                }).join("")}
              </div>
              <div class="fusion-warn">⚠ Os 2 itens selecionados serão <b>perdidos</b> na fusão (libera 1 espaço!).</div>
            </div>
          ` : "";

          const canFuse = it.isFusion && tokens >= 1 && isMatch(selA, selB);
          this.el.shopDetail.innerHTML = `
            <div class="sd-head">
              <div class="sd-ico">${ICONS[it.icon]}</div>
              <div>
                <div class="sd-name">${it.name}</div>
                <div class="sd-tier" style="color:${TIER_COLORS[5]}">Mítico · ${it.fusionCatalyst ? "Catalisador (zero slots)" : "Evolui até Nv 5 (+50%/Nv)"}</div>
              </div>
            </div>
            <div class="fusion-badge">⚗ Núcleos de Fusão disponíveis: ${tokens}</div>
            <div class="sd-stats">${it.statsText}</div>
            <div class="sd-passive">${it.passiveText}</div>
            ${pickerHtml}
            ${it.isFusion ? milestoneHtml : ""}
            ${it.fusionCatalyst
              ? `<button class="btn-primary-gold sd-buy-btn" id="sd-buy-core" ${this.game.gold >= coreCost ? "" : "disabled"}>COMPRAR NÚCLEO (${U.fmt(coreCost)}g)</button>`
              : (tokens < 1
                ? `<button class="btn-primary-gold sd-buy-btn" id="sd-buy-core" ${this.game.gold >= coreCost ? "" : "disabled"}>COMPRAR NÚCLEO (${U.fmt(coreCost)}g) P/ FUNDIR</button>`
                : `<button class="btn-primary-gold sd-buy-btn" id="sd-fuse-now" ${canFuse ? "" : "disabled"}>${canFuse ? "⚡ FUNDIR 2 ITENS Nv 5 AGORA" : `PRECISA 2× Nv 5 (${archLabel(reqA)} + ${archLabel(reqB)})`}</button>`
              )}
          `;
          const coreBtn = document.getElementById("sd-buy-core");
          if (coreBtn) {
            coreBtn.addEventListener("click", () => {
              this.act({ type: "buyItem", itemId: "fusion_core" }, () => this.game.buyItem("fusion_core"));
              this.lastShopHash = "";
            });
          }
          const fuseBtn = document.getElementById("sd-fuse-now");
          if (fuseBtn && canFuse) {
            fuseBtn.addEventListener("click", () => {
              this.act({ type: "fuseItems", fusionId: it.id, slotA: selA, slotB: selB }, () => this.game.fuseItems(it.id, selA, selB));
              this.fusionSlotA = -1; this.fusionSlotB = -1;
              this.lastShopHash = "";
            });
          }
          this.el.shopDetail.querySelectorAll("[data-fus-pick]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const pIdx = parseInt(btn.dataset.fusPick, 10);
              if (this.fusionSlotA === pIdx) this.fusionSlotA = -1;
              else if (this.fusionSlotB === pIdx) this.fusionSlotB = -1;
              else if (this.fusionSlotA < 0) this.fusionSlotA = pIdx;
              else if (this.fusionSlotB < 0) this.fusionSlotB = pIdx;
              else { this.fusionSlotA = this.fusionSlotB; this.fusionSlotB = pIdx; }
              this.lastShopHash = "";
            });
          });
          this.el.shopInvPreview.innerHTML = h.inventory.map((slot, idx) => {
            if (!slot) return `<div class="shop-inv-mini"></div>`;
            const sit = ITEM_MAP[slot.id];
            return `<div class="shop-inv-mini" data-inv-sel="${idx}">${ICONS[sit.icon]}${!sit.consumable ? `<span class="mini-lvl">${slot.lvl || 1}</span>` : ""}</div>`;
          }).join("");
          return;
        }
        if (ownedSlot && curLvl < MAX_ITEM_LVL) {
          const upCost = getItemUpgradeCost(it, curLvl);
          actionHtml = `
            <button class="btn-primary-gold sd-buy-btn" id="sd-up-now" ${this.game.gold >= upCost ? "" : "disabled"}>
              ▲ APRIMORAR → Nv ${curLvl + 1} (${upCost}g)
            </button>
          `;
        } else if (ownedSlot && curLvl >= MAX_ITEM_LVL) {
          actionHtml = `<button class="btn-primary-gold sd-buy-btn" disabled>★ NÍVEL MÁXIMO (Nv 5)</button>`;
        } else {
          actionHtml = `
            <button class="btn-primary-gold sd-buy-btn" id="sd-buy-now" ${canBuy ? "" : "disabled"}>
              ${info.ownedComponents.length > 0 ? `FORJAR POR ${info.cost}g` : `COMPRAR POR ${info.cost}g`}
            </button>
          `;
        }

        this.el.shopDetail.innerHTML = `
          <div class="sd-head">
            <div class="sd-ico">${ICONS[it.icon]}</div>
            <div>
              <div class="sd-name">${it.name}${ownedSlot ? ` <span class="sd-lvl-tag">Nv ${curLvl}</span>` : ""}</div>
              <div class="sd-tier" style="color:${TIER_COLORS[it.tier]}">${TIER_NAMES[it.tier]} · Base ${it.price}g</div>
            </div>
          </div>
          <div class="sd-stats">${it.statsText}</div>
          <div class="sd-passive">${it.passiveText}</div>
          ${recipeHtml}
          ${milestoneHtml}
          ${actionHtml}
        `;
        const upBtn = document.getElementById("sd-up-now");
        if (upBtn) {
          upBtn.addEventListener("click", () => {
            this.act({ type: "upgradeItem", slotIdx: ownedIdx }, () => this.game.upgradeItemSlot(ownedIdx));
            this.lastShopHash = "";
          });
        }
        const buyBtn = document.getElementById("sd-buy-now");
        if (buyBtn) {
          buyBtn.addEventListener("click", () => {
            this.act({ type: "buyItem", itemId: it.id }, () => this.game.buyItem(it.id));
            this.lastShopHash = "";
          });
        }
      }

      // Inventory strip in shop footer (click to inspect/upgrade, right-click to sell!)
      this.el.shopInvPreview.innerHTML = h.inventory.map((slot, idx) => {
        if (!slot) return `<div class="shop-inv-mini"></div>`;
        const sit = ITEM_MAP[slot.id];
        return `
          <div class="shop-inv-mini" data-inv-sel="${idx}" title="Clique para aprimorar · Botão direito vende ${sit.name}">
            ${ICONS[sit.icon]}
            ${!sit.consumable ? `<span class="mini-lvl">${slot.lvl || 1}</span>` : ""}
          </div>
        `;
      }).join("");
      this.el.shopInvPreview.querySelectorAll("[data-inv-sel]").forEach((el) => {
        const idx = parseInt(el.dataset.invSel, 10);
        el.addEventListener("click", () => {
          const slot = h.inventory[idx];
          if (slot) { this.selectedShopItem = slot.id; this.lastShopHash = ""; }
        });
        el.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          if (h.inventory[idx]) this.act({ type: "sellItem", slotIdx: idx }, () => this.game.sellItemSlot(idx));
          this.lastShopHash = "";
        });
      });
    }

    // ==================== TOOLTIPS ====================
    showPassiveTooltip(ev) {
      const h = this.game.hero;
      const p = h.cls.passive;
      if (!p) return;
      const st = h.passiveStacks || 0;
      const cdVal = h.passiveCd || 0;
      let status = "Sempre ativa (Nível 1+)";
      if (cdVal > 0.05) status = `Em recarga: ${cdVal.toFixed(1)}s`;
      else if (h.classId === "barbarian") status = `Acúmulos ativos: ${st}/12 (+${(st * 1.5).toFixed(1)}% Dano, +${st * 2}% Vel.Atq)`;
      else if (h.classId === "necromancer") status = `Almas coletadas: ${st}/15 (+${st} INT, +${(st * 1.5).toFixed(1)}% Amp.Mág)`;
      else if (h.classId === "archer") status = `Foco Élfico: ${st}/10 (+${st * 4}% Vel.Atq)`;
      else if (h.classId === "stormlord") status = `Carga: ${st}/3 conjurações para Raio em Cadeia`;
      else if (h.classId === "artillerist") status = `Carga: ${st}/3 disparos para Explosão`;
      else if (h.classId === "shaman_h") status = `Carga: ${st}/4 conjurações para Pulso do Time`;
      else if (h.classId === "monk") status = `Fluxo Chi: ${st}/5 golpes para Corte Solar`;
      this.el.tooltip.innerHTML = `
        <div class="tt-head">
          <span class="tt-title">${p.name}</span>
          <span class="tt-tag" style="color:${p.color || "#6ef5c8"};border-color:${p.color || "#6ef5c8"}">PASSIVA</span>
        </div>
        <div class="tt-body">${p.desc}</div>
        <div class="tt-meta">
          <span style="color:${p.color || "#8ff5c8"}">${status}</span>
          <span>Sem custo de Mana</span>
        </div>
      `;
      this.el.tooltip.classList.remove("hidden");
      this.positionTooltip(ev.clientX, ev.clientY);
    }

    showSkillTooltip(idx, ev) {
      const h = this.game.hero;
      const ab = h.cls.abilities[idx];
      const lvl = Math.max(1, h.skillLevels[idx]);
      const v = ab.vals(lvl, h.stats);
      const effCd = Math.max(0.8, ab.cd[lvl - 1] * (1 - h.stats.cdr) * (ab.ultimate ? (1 - h.stats.ultCdr) : 1));
      this.el.tooltip.innerHTML = `
        <div class="tt-head">
          <span class="tt-title">${ab.name}</span>
          <span class="tt-tag ${ab.ultimate ? "ult" : ""}">${ab.ultimate ? "ULTIMATE" : `Nv ${h.skillLevels[idx]}/${ab.maxLvl}`}</span>
        </div>
        <div class="tt-body">${ab.desc}</div>
        <div class="tt-meta">
          <span class="${ab.dmgType === "pure" ? "pure" : "dmg"}">${ab.meta(v)}</span>
          <span>CD: ${effCd.toFixed(1)}s</span>
          <span>Mana: ${ab.mana[lvl - 1]}</span>
        </div>
        ${h.skillLevels[idx] === 0 ? `<div class="tt-note">${ab.ultimate ? "Desbloqueia no Nível 6 (evolui a cada +3 níveis até Nv 10!)" : "Use + acima do ícone para aprender (até Nv 10)"}</div>` : (ab.ultimate && h.skillLevels[idx] < ab.maxLvl ? `<div class="tt-note">Próximo nível de Ultimate no Lv ${6 + h.skillLevels[idx] * 3}</div>` : "")}
      `;
      this.el.tooltip.classList.remove("hidden");
      this.positionTooltip(ev.clientX, ev.clientY);
    }

    showAghTooltip(ev) {
      const h = this.game.hero;
      const agh = h.aghLevel || 0;
      const list = AGHANIM_PASSIVES[h.classId] || [];
      this.el.tooltip.innerHTML = `
        <div class="tt-head">
          <span class="tt-title">Slot de Aghanim (${agh}/3)</span>
          <span class="tt-tag" style="color:#63c1ff">${h.cls.name}</span>
        </div>
        <div class="tt-body">
          Evolui separadamente dos 6 itens da mochila! Cada evolução libera uma <b>passiva exclusiva da classe</b>:
          <div class="tt-ms">
            ${list.map((p) => `<div style="color:${agh >= p.lvl ? "#8ff5a8" : "#6c7a8f"}">${agh >= p.lvl ? "✓" : "🔒"} <b>${p.lvl}. ${p.name}:</b> ${p.desc}</div>`).join("")}
          </div>
        </div>
        <div class="tt-meta">
          ${agh < 3 ? `<span class="gold">Próx. Evolução [G]: ${AGHANIM_COSTS[agh]}g</span>` : `<span class="gold">★ MÁXIMO ATINGIDO!</span>`}
        </div>
      `;
      this.el.tooltip.classList.remove("hidden");
      this.positionTooltip(ev.clientX, ev.clientY);
    }

    showInvTooltip(idx, ev) {
      const slot = this.game.hero.inventory[idx];
      if (!slot) return;
      const it = ITEM_MAP[slot.id];
      const iLvl = slot.lvl || 1;
      const invested = it.consumable ? it.price * Math.max(1, slot.charges) : getItemTotalInvested(it, iLvl);
      const refund = Math.round(invested * 0.65);
      const milestones = getItemMilestones(it);
      const msHtml = milestones.length
        ? `<div class="tt-ms">${milestones.map((m) => `<div style="color:${iLvl >= m.lvl ? "#8ff5a8" : "#6c7a8f"}">${iLvl >= m.lvl ? "✓" : "·"} <b>Nv${m.lvl} ${m.name}:</b> ${m.desc}</div>`).join("")}</div>`
        : "";
      const upCost = (!it.consumable && iLvl < MAX_ITEM_LVL) ? getItemUpgradeCost(it, iLvl) : 0;
      this.el.tooltip.innerHTML = `
        <div class="tt-head">
          <span class="tt-title">${it.name}${!it.consumable ? ` (Nv ${iLvl}/${MAX_ITEM_LVL})` : ""}</span>
          <span class="tt-tag" style="color:${TIER_COLORS[it.tier]}">${!it.consumable ? `×${getItemStatMult(iLvl, !!it.isFusion).toFixed(2)}` : TIER_NAMES[it.tier]}</span>
        </div>
        <div class="tt-body">${it.statsText}<br/><span style="color:#9eb6d6">${it.passiveText}</span>${msHtml}</div>
        <div class="tt-meta">
          <span class="gold">Venda (RMB): ${refund}g</span>
          ${upCost > 0 ? `<span style="color:#8cd9ff">▲ Próx. Nv: ${upCost}g</span>` : ""}
          ${it.active ? `<span>Ativa: [${idx + 1}]</span>` : ""}
        </div>
      `;
      this.el.tooltip.classList.remove("hidden");
      this.positionTooltip(ev.clientX, ev.clientY);
    }

    positionTooltip(cx, cy) {
      const tt = this.el.tooltip;
      const w = 285;
      const h = tt.offsetHeight || 130;
      const x = Math.min(window.innerWidth - w - 12, Math.max(10, cx + 14));
      const y = cy - h - 14 > 10 ? cy - h - 14 : cy + 16;
      tt.style.left = `${x}px`;
      tt.style.top = `${y}px`;
    }

    hideTooltip() {
      this.el.tooltip.classList.add("hidden");
    }

    // ==================== ENDGAME ====================
    // ==================== ACCOUNT LOGIN / REGISTER UI ====================
    bindAuthEvents() {
      const setMode = (mode) => {
        this.authMode = mode;
        if (this.el.authTabLogin) this.el.authTabLogin.classList.toggle("active", mode === "login");
        if (this.el.authTabReg) this.el.authTabReg.classList.toggle("active", mode === "register");
        if (this.el.authSubmitBtn) this.el.authSubmitBtn.textContent = mode === "login" ? "ENTRAR NO JOGO" : "CADASTRAR E JOGAR";
        if (this.el.authMsg) this.el.authMsg.classList.add("hidden");
      };
      if (this.el.authTabLogin) this.el.authTabLogin.addEventListener("click", () => setMode("login"));
      if (this.el.authTabReg) this.el.authTabReg.addEventListener("click", () => setMode("register"));

      const showAuthMsg = (txt, ok = false) => {
        if (!this.el.authMsg) return;
        this.el.authMsg.textContent = txt;
        this.el.authMsg.classList.toggle("ok", ok);
        this.el.authMsg.classList.remove("hidden");
      };

      if (this.el.authForm) {
        this.el.authForm.addEventListener("submit", async (e) => {
          e.preventDefault();
          if (!this.auth) return;
          const u = this.el.authUsername.value.trim();
          const p = this.el.authPassword.value;
          const res = this.authMode === "register"
            ? await this.auth.register(u, p)
            : await this.auth.login(u, p);
          if (!res || !res.ok) {
            showAuthMsg((res && res.message) || "Erro ao acessar conta.", false);
            return;
          }
          this.applyLoggedInUser(res.user);
        });
      }

      if (this.el.btnAuthGuest) {
        this.el.btnAuthGuest.addEventListener("click", () => {
          if (this.auth) this.auth.clearSession();
          if (this.net) this.net.authToken = null;
          if (this.el.accUsername) this.el.accUsername.textContent = "Visitante";
          if (this.el.authScreen) this.el.authScreen.classList.add("hidden");
          if (this.el.modeScreen) this.el.modeScreen.classList.remove("hidden");
          this.refreshTalentBadges();
        });
      }

      if (this.el.btnAccLogout) {
        this.el.btnAccLogout.addEventListener("click", async () => {
          if (this.auth) await this.auth.logout();
          if (this.net) this.net.authToken = null;
          if (this.el.modeScreen) this.el.modeScreen.classList.add("hidden");
          if (this.el.authScreen) this.el.authScreen.classList.remove("hidden");
          if (this.el.authPassword) this.el.authPassword.value = "";
        });
      }
    }

    async initAuth() {
      if (!this.auth) {
        if (this.el.authScreen) this.el.authScreen.classList.add("hidden");
        if (this.el.modeScreen) this.el.modeScreen.classList.remove("hidden");
        return;
      }
      const res = await this.auth.tryResume();
      if (res && res.ok && res.user) {
        this.applyLoggedInUser(res.user);
      } else {
        if (this.el.authScreen) this.el.authScreen.classList.remove("hidden");
        if (this.el.modeScreen) this.el.modeScreen.classList.add("hidden");
      }
    }

    applyLoggedInUser(user) {
      if (!user) return;
      this.game.talents = {
        earned: (user.talents && user.talents.earned) || 0,
        runs: (user.talents && user.talents.runs) || 0,
        alloc: { ...((user.talents && user.talents.alloc) || {}) },
      };
      if (window.ENFOS.aggregateTalentBonuses) {
        this.game.talentBonus = window.ENFOS.aggregateTalentBonuses(this.game.talents.alloc);
      }
      if (this.net) this.net.authToken = this.auth ? this.auth.token : null;
      if (this.el.mpNick) this.el.mpNick.value = user.username;
      if (this.el.accUsername) this.el.accUsername.textContent = user.username;
      this.talentDirty = false;
      this.updateTalentSaveStatus();
      this.refreshTalentBadges();
      if (this.el.authScreen) this.el.authScreen.classList.add("hidden");
      if (this.el.modeScreen) this.el.modeScreen.classList.remove("hidden");
    }

    updateTalentSaveStatus() {
      if (!this.el.talSaveStatus) return;
      this.el.talSaveStatus.classList.toggle("dirty", this.talentDirty);
      this.el.talSaveStatus.textContent = this.talentDirty ? "● Não salvo" : "✓ Salvo na conta";
    }

    // ==================== ANCESTRAL TALENT TREE UI ====================
    bindTalentEvents() {
      const open = () => this.openTalentModal();
      const close = () => this.el.talentModal && this.el.talentModal.classList.add("hidden");
      if (this.el.btnOpenTalentsMs) this.el.btnOpenTalentsMs.addEventListener("click", open);
      if (this.el.btnOpenTalentsCs) this.el.btnOpenTalentsCs.addEventListener("click", open);
      if (this.el.btnCloseTalents) this.el.btnCloseTalents.addEventListener("click", close);
      if (this.el.btnDoneTalents) this.el.btnDoneTalents.addEventListener("click", close);
      if (this.el.btnSaveTalents) {
        this.el.btnSaveTalents.addEventListener("click", async () => {
          if (this.auth && this.auth.user) {
            const res = await this.auth.saveTalents(this.game.talents);
            if (!res.ok) {
              if (this.el.talentDetailLine) this.el.talentDetailLine.textContent = `⚠ ${res.message || "Falha ao salvar"}`;
              return;
            }
          } else if (window.ENFOS.saveTalentState) {
            window.ENFOS.saveTalentState(this.game.talents);
          }
          this.talentDirty = false;
          this.updateTalentSaveStatus();
          if (this.net && this.net.connected && this.net.room && !this.net.inMatch) {
            this.net.updateLobby({ talentAlloc: this.game.talents.alloc });
          }
          this.game.audio.play("combine");
          if (this.el.talentDetailLine) this.el.talentDetailLine.textContent = "💾 Árvore salva na sua conta! Seus pontos serão carregados automaticamente ao entrar.";
        });
      }
      if (this.el.btnResetTalents) {
        this.el.btnResetTalents.addEventListener("click", async () => {
          const res = this.game.resetTalents();
          if (!res.ok) {
            if (this.el.talentDetailLine) this.el.talentDetailLine.textContent = `⚠ ${res.reason}`;
            return;
          }
          if (this.auth && this.auth.user) await this.auth.resetTalents();
          this.talentDirty = false;
          this.updateTalentSaveStatus();
          this.game.audio.play("combine");
          if (this.net && this.net.connected && this.net.room && !this.net.inMatch) {
            this.net.updateLobby({ talentAlloc: this.game.talents.alloc });
          }
          if (this.el.talentDetailLine) this.el.talentDetailLine.textContent = "↺ Árvore resetada e salva! 100% dos pontos devolvidos.";
          this.renderTalentTree();
        });
      }
      if (this.el.talentModal) {
        this.el.talentModal.addEventListener("click", (e) => {
          if (e.target === this.el.talentModal) close();
        });
      }
    }

    refreshTalentBadges() {
      const st = this.game.talents || { earned: 0, alloc: {} };
      const spent = getSpentPoints ? getSpentPoints(st) : 0;
      const avail = Math.max(0, (st.earned || 0) - spent);
      const label = avail > 0 ? `+${avail} (${st.earned}/${MAX_TALENT_POINTS || 100})` : `${st.earned || 0}/${MAX_TALENT_POINTS || 100}`;
      if (this.el.talBadgeMs) this.el.talBadgeMs.textContent = label;
      if (this.el.talBadgeCs) this.el.talBadgeCs.textContent = label;
      if (this.el.accTalPts) this.el.accTalPts.textContent = `${st.earned || 0}/${MAX_TALENT_POINTS || 100}`;
    }

    openTalentModal() {
      if (!this.el.talentModal) return;
      this.el.talentModal.classList.remove("hidden");
      this.renderTalentTree();
    }

    renderTalentTree() {
      if (!this.el.talentBranches || !TALENT_BRANCHES) return;
      const st = this.game.talents || { earned: 0, alloc: {} };
      const spent = getSpentPoints(st);
      const earned = st.earned || 0;
      const avail = Math.max(0, earned - spent);
      const inMatch = this.game.state === "playing" || this.game.state === "paused";
      if (this.el.talAvail) this.el.talAvail.textContent = String(avail);
      if (this.el.talSpent) this.el.talSpent.textContent = String(spent);
      if (this.el.talEarned) this.el.talEarned.textContent = `${earned} / ${MAX_TALENT_POINTS || 100}`;
      if (this.el.btnResetTalents) {
        this.el.btnResetTalents.disabled = inMatch || spent === 0;
        this.el.btnResetTalents.title = inMatch ? "Saia da partida para resetar a árvore!" : "Devolver todos os pontos gastos";
      }
      this.refreshTalentBadges();

      this.el.talentBranches.innerHTML = TALENT_BRANCHES.map((br) => {
        const nodes = TALENT_NODES.filter((n) => n.branch === br.id).sort((a, b) => a.tier - b.tier);
        const brSpent = nodes.reduce((s, n) => s + ((st.alloc && st.alloc[n.id]) || 0), 0);
        const brMax = nodes.reduce((s, n) => s + n.max, 0);
        const inner = nodes.map((n, idx) => {
          const cur = (st.alloc && st.alloc[n.id]) || 0;
          const reqOk = n.requires.every((rq) => ((st.alloc && st.alloc[rq.id]) || 0) >= rq.min);
          const check = canUpgradeTalent(st, n.id);
          const cls = cur >= n.max ? "maxed" : cur > 0 ? "partial" : reqOk ? "available" : "locked";
          const pct = Math.round((cur / n.max) * 100);
          const reqText = !reqOk
            ? n.requires.map((rq) => {
                const rn = TALENT_MAP[rq.id];
                return `Requer ${rn ? rn.name : rq.id} (${(st.alloc && st.alloc[rq.id]) || 0}/${rq.min})`;
              }).join(" · ")
            : "";
          const conn = idx > 0 ? `<div class="tal-connector ${reqOk ? "lit" : ""}"></div>` : "";
          return `${conn}
            <button class="tal-node ${cls} ${n.ultimate ? "ultimate" : ""}" data-tal-id="${n.id}" title="${check.ok ? "Clique para investir +1 ponto" : check.reason}">
              <div class="tal-node-top">
                <span class="tal-node-name">${n.icon} ${n.name}</span>
                <span class="tal-node-rank">${cur >= n.max ? "MAX" : `${cur}/${n.max}`}</span>
              </div>
              <div class="tal-node-desc">${n.desc}</div>
              ${reqText ? `<div class="tal-node-req">🔒 ${reqText}</div>` : ""}
              <div class="tal-bar"><div style="width:${pct}%"></div></div>
            </button>`;
        }).join("");
        return `
          <div class="tal-col" style="--bc:${br.color}">
            <div class="tal-col-head">
              <div class="t-ico" style="color:${br.color}">${br.icon}</div>
              <h3 style="color:${br.color}">${br.name}</h3>
              <small>${br.desc}</small>
              <div class="tal-col-pts">${brSpent} / ${brMax} pts no ramo</div>
            </div>
            ${inner}
          </div>
        `;
      }).join("");

      this.el.talentBranches.querySelectorAll("[data-tal-id]").forEach((btn) => {
        btn.addEventListener("mouseenter", () => {
          const n = TALENT_MAP[btn.dataset.talId];
          if (!n || !this.el.talentDetailLine) return;
          const cur = (st.alloc && st.alloc[n.id]) || 0;
          const check = canUpgradeTalent(st, n.id);
          this.el.talentDetailLine.textContent = `${n.name} (${cur}/${n.max}) — ${n.desc} ${check.ok ? "[Clique p/ +1]" : `[${check.reason}]`}`;
        });
        btn.addEventListener("click", () => {
          const res = this.game.upgradeTalent(btn.dataset.talId);
          if (!res.ok) {
            this.game.audio.play("error");
            if (this.el.talentDetailLine) this.el.talentDetailLine.textContent = `⚠ ${res.reason}`;
            return;
          }
          this.talentDirty = true;
          this.updateTalentSaveStatus();
          this.game.audio.play("buy");
          if (this.net && this.net.connected && this.net.room && !this.net.inMatch) {
            this.net.updateLobby({ talentAlloc: this.game.talents.alloc });
          }
          this.renderTalentTree();
        });
      });
    }

    showEndgame(victory) {
      const g = this.game;
      const isPvp = g.gameMode === "pvp";
      const isSurv = g.gameMode === "survival" || g.gameMode === "boss_rush";
      const isBossRush = g.gameMode === "boss_rush";
      this.el.endModal.classList.remove("hidden");
      const earnedNow = g.lastTalentReward || 0;
      const talTotal = (g.talents && g.talents.earned) || 0;
      const talBanner = `<div class="eg-talent-banner">🌳 +${earnedNow} Ponto(s) de Talento ganho(s)! &nbsp;(Total acumulado: ${talTotal} / ${MAX_TALENT_POINTS || 100})</div>`;
      if (this.auth && this.auth.user) this.auth.syncEndgame(g.talents, !g.isMultiplayer);
      this.refreshTalentBadges();
      if (isPvp) {
        const s0 = (g.pvpScore && g.pvpScore[0]) || 0;
        const s1 = (g.pvpScore && g.pvpScore[1]) || 0;
        const winTeam = g.pvpWinner === 0 || g.pvpWinner === 1 ? g.pvpWinner : (s0 >= s1 ? 0 : 1);
        const myTeam = g.hero && typeof g.hero.team === "number" ? g.hero.team : 0;
        const myWin = myTeam === winTeam;
        this.el.endKicker.textContent = `DUELO PVP · TIME ${winTeam === 0 ? "AZUL" : "VERMELHO"} VENCEU`;
        this.el.endTitle.textContent = myWin ? "Vitória no Duelo!" : "Derrota no Duelo!";
        this.el.endDesc.textContent = `Placar final: Time Azul ${s0} × ${s1} Time Vermelho em ${g.round} rounds.`;
        this.el.endStats.innerHTML = `
          <div class="eg-stat"><span class="k">PLACAR</span><span class="v">${s0} × ${s1}</span></div>
          <div class="eg-stat"><span class="k">SEU K / D</span><span class="v">${g.hero.pvpKills || 0} / ${g.hero.pvpDeaths || 0}</span></div>
          <div class="eg-stat"><span class="k">NÍVEL</span><span class="v">${g.hero.level}</span></div>
        ` + talBanner;
      } else if (isSurv) {
        const best = g.bestSurvival ? `${fmtTime(g.bestSurvival.time)} (${isBossRush ? "C" : "H"}${g.bestSurvival.round})` : fmtTime(g.survivalTime);
        this.el.endKicker.textContent = isBossRush ? "BOSS RUSH · PERMADEATH" : "MODO SURVIVAL · PERMADEATH";
        this.el.endTitle.textContent = isBossRush ? "Derrotado pelos Chefes!" : "Você Caiu na Arena!";
        this.el.endDesc.textContent = isBossRush
          ? `Você caiu no Duelo de Chefes ${g.round}. Recorde: ${best}.`
          : `As hordas infinitas cercaram seu herói na Horda ${g.round}. Recorde: ${best}.`;
        this.el.endStats.innerHTML = `
          <div class="eg-stat"><span class="k">TEMPO</span><span class="v">${fmtTime(g.survivalTime)}</span></div>
          <div class="eg-stat"><span class="k">${isBossRush ? "CHEFE" : "HORDA"}</span><span class="v">${g.round}</span></div>
          <div class="eg-stat"><span class="k">ABATES</span><span class="v">${g.kills}</span></div>
          <div class="eg-stat"><span class="k">NÍVEL</span><span class="v">${g.hero.level}</span></div>
        ` + talBanner;
      } else {
        this.el.endKicker.textContent = victory ? "VITÓRIA LENDÁRIA" : "FIM DE JOGO";
        this.el.endTitle.textContent = victory ? "Santuário Salvo!" : "Santuário Perdido";
        this.el.endDesc.textContent = victory
          ? `Você sobreviveu aos ${TOTAL_ROUNDS} rounds, derrotou Azazel (S'lai Screamer) e protegeu o Santuário de Enfo! Deseja continuar no Modo Infinito?`
          : `As hordas atravessaram o Portal do Santuário no Round ${g.round}. Escolha uma nova tática, classe ou itens e tente novamente!`;
        this.el.endStats.innerHTML = `
          <div class="eg-stat"><span class="k">ROUND</span><span class="v">${g.round}</span></div>
          <div class="eg-stat"><span class="k">ABATES</span><span class="v">${g.kills}</span></div>
          <div class="eg-stat"><span class="k">NÍVEL</span><span class="v">${g.hero.level}</span></div>
        ` + talBanner;
      }
      this.el.endActions.innerHTML = `
        <button class="btn-talent-open" id="eg-talents">🌳 Árvore de Talentos (${talTotal}/${MAX_TALENT_POINTS || 100})</button>
        ${victory && !isSurv && !isPvp ? `<button class="btn-primary-gold" id="eg-inf">Modo Infinito (Round ${TOTAL_ROUNDS + 1}+)</button>` : ""}
        <button class="${victory && !isSurv && !isPvp ? "btn-secondary" : "btn-primary-gold"}" id="eg-retry">Jogar Novamente</button>
        <button class="btn-secondary" id="eg-menu">Trocar Classe</button>
      `;
      const talBtn = document.getElementById("eg-talents");
      if (talBtn) talBtn.addEventListener("click", () => this.openTalentModal());
      if (victory && !isSurv && !isPvp) {
        document.getElementById("eg-inf").addEventListener("click", () => {
          this.el.endModal.classList.add("hidden");
          this.lastEndState = "";
          g.continueInfinite();
        });
      }
      document.getElementById("eg-retry").addEventListener("click", () => {
        if (this.net && this.net.inMatch) this.net.returnToLobby();
        else this.startMatch();
      });
      document.getElementById("eg-menu").addEventListener("click", () => {
        if (this.net && this.net.inMatch) {
          if (this.voice) this.voice.destroy();
          this.net.leaveRoom();
          if (this.el.btnVoiceMic) this.el.btnVoiceMic.classList.add("hidden");
          if (this.el.hudVoiceStrip) this.el.hudVoiceStrip.classList.add("hidden");
          this.el.endModal.classList.add("hidden");
          this.el.gameScreen.classList.add("hidden");
          this.el.modeScreen.classList.remove("hidden");
        } else this.returnToMenu();
      });
    }
  }

  window.ENFOS.UIController = UIController;
})();
