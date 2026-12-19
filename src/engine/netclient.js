window.ENFOS = window.ENFOS || {};

(function () {
  const { CLASS_MAP, MAX_TALENT_POINTS, saveTalentState } = window.ENFOS;

  class NetClient {
    constructor(game) {
      this.game = game;
      this.ws = null;
      this.connected = false;
      this.playerId = null;
      this.room = null;
      this.inMatch = false;
      this.onRoomUpdate = null;
      this.onMatchStart = null;
      this.onBackToLobby = null;
      this.onError = null;
      this.onStatus = null;
      this.onRtcSignal = null;
      this.onVoiceState = null;
      this.onTalentReward = null;
    }

    defaultWsUrl() {
      if (location.protocol === "http:" || location.protocol === "https:") {
        const proto = location.protocol === "https:" ? "wss:" : "ws:";
        return `${proto}//${location.host}`;
      }
      return "ws://localhost:3000";
    }

    connect(url, cb) {
      const target = (url || this.defaultWsUrl()).trim();
      if (this.ws && this.connected && this.ws.url === target) {
        if (cb) cb(true);
        return;
      }
      this.disconnect();
      if (this.onStatus) this.onStatus(`Conectando em ${target}...`);
      try {
        const ws = new WebSocket(target);
        this.ws = ws;
        let done = false;
        ws.onopen = () => {
          this.connected = true;
          if (this.onStatus) this.onStatus("Conectado ao servidor!");
          if (!done) { done = true; if (cb) cb(true); }
        };
        ws.onerror = () => {
          if (this.onError) this.onError(`Não foi possível conectar em ${target}. Execute "jogar-online.bat" (ou "node server/server.js") e tente novamente.`);
          if (!done) { done = true; if (cb) cb(false); }
        };
        ws.onclose = () => {
          this.connected = false;
          this.inMatch = false;
          this.room = null;
          if (this.onStatus) this.onStatus("Desconectado.");
          if (!done) { done = true; if (cb) cb(false); }
        };
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            this.handleMessage(msg);
          } catch (_) {}
        };
      } catch (err) {
        if (this.onError) this.onError(`URL inválida ou WebSocket indisponível: ${err.message}`);
        if (cb) cb(false);
      }
    }

    disconnect() {
      if (this.ws) {
        try { this.ws.close(); } catch (_) {}
        this.ws = null;
      }
      this.connected = false;
      this.inMatch = false;
      this.room = null;
    }

    send(obj) {
      if (!this.ws || this.ws.readyState !== 1) return false;
      this.ws.send(JSON.stringify(obj));
      return true;
    }

    createRoom(serverUrl, { name, classId, mode, difficulty }) {
      const talentAlloc = (this.game.talents && this.game.talents.alloc) || {};
      const authToken = this.authToken || null;
      this.connect(serverUrl, (ok) => {
        if (ok) this.send({ type: "create_room", name, classId, mode, difficulty, talentAlloc, authToken });
      });
    }

    joinRoom(serverUrl, { code, name, classId }) {
      const talentAlloc = (this.game.talents && this.game.talents.alloc) || {};
      const authToken = this.authToken || null;
      this.connect(serverUrl, (ok) => {
        if (ok) this.send({ type: "join_room", code, name, classId, talentAlloc, authToken });
      });
    }

    updateLobby(data) {
      this.send({ type: "lobby_update", ...data });
    }

    startGame() {
      this.send({ type: "start_game" });
    }

    returnToLobby() {
      this.send({ type: "return_lobby" });
    }

    leaveRoom() {
      this.send({ type: "leave_room" });
      this.room = null;
      this.inMatch = false;
    }

    sendCmd(cmd) {
      if (!this.inMatch) return;
      this.send({ type: "cmd", cmd });
    }

    handleMessage(msg) {
      if (msg.type === "welcome") {
        this.playerId = msg.playerId;
      } else if (msg.type === "room_state") {
        this.room = msg;
        if (this.onRoomUpdate) this.onRoomUpdate(msg);
      } else if (msg.type === "match_started") {
        this.inMatch = true;
        this.game.isMultiplayer = true;
        this.game.gameMode = msg.mode;
        this.game.difficulty = msg.difficulty;
        if (this.onMatchStart) this.onMatchStart(msg);
      } else if (msg.type === "back_to_lobby") {
        this.inMatch = false;
        if (this.onBackToLobby) this.onBackToLobby();
      } else if (msg.type === "error") {
        if (this.onError) this.onError(msg.message);
      } else if (msg.type === "rtc_signal") {
        if (this.onRtcSignal) this.onRtcSignal(msg.from, msg.data);
      } else if (msg.type === "voice_state") {
        if (this.onVoiceState) this.onVoiceState(msg);
      } else if (msg.type === "match_end_talents") {
        const g = this.game;
        if (g && g.talents && !g.talentAwardedThisRun) {
          g.talentAwardedThisRun = true;
          const prev = g.talents.earned || 0;
          const cap = MAX_TALENT_POINTS || 100;
          if (typeof msg.earnedTotal === "number") {
            g.talents.earned = Math.min(cap, msg.earnedTotal);
            g.lastTalentReward = Math.max(0, msg.gain || (g.talents.earned - prev));
          } else {
            g.talents.earned = Math.min(cap, prev + Math.max(0, msg.gain || 0));
            g.lastTalentReward = g.talents.earned - prev;
          }
          g.talents.runs = (g.talents.runs || 0) + 1;
          if (saveTalentState) saveTalentState(g.talents);
          if (this.onTalentReward) this.onTalentReward(g.lastTalentReward, g.talents.earned);
        }
      } else if (msg.type === "snapshot") {
        this.applySnapshot(msg.snap);
      }
    }

    applySnapshot(s) {
      const g = this.game;
      g.state = s.state;
      g.gameMode = s.gameMode;
      g.difficulty = s.difficulty;
      g.infiniteMode = s.infiniteMode;
      g.time = s.time;
      g.survivalTime = s.survivalTime;
      g.shake = s.shake;
      g.round = s.round;
      g.wavePhase = s.wavePhase;
      g.prepTimer = s.prepTimer;
      g.pulseIndex = s.pulseIndex;
      g.pulseTotal = s.pulseTotal;
      g._netQueued = s.spawnQueued || 0;
      g.lives = s.lives;
      g.maxLives = s.maxLives;
      g.kills = s.kills;
      g.pvpScore = s.pvpScore || [0, 0];
      g.pvpTargetWins = s.pvpTargetWins || 3;
      g.pvpPhase = s.pvpPhase || "prep";
      g.pvpTimer = s.pvpTimer || 0;
      g.pvpWinner = typeof s.pvpWinner === "number" ? s.pvpWinner : -1;
      g.banner = s.banner;
      g.currentWave = s.currentWave;

      g.heroes = (s.heroes || []).map((h) => ({
        ...h,
        cls: CLASS_MAP[h.classId] || CLASS_MAP.paladin,
        isLocal: h.playerId === this.playerId,
      }));
      g.hero = g.heroes.find((h) => h.playerId === this.playerId) || g.heroes[0] || null;
      g.ally = null;
      g.enemies = s.enemies || [];
      g.summons = s.summons || [];
      g.projectiles = s.projectiles || [];
      g.zones = s.zones || [];
      g.beams = s.beams || [];
      g.rings = s.rings || [];
      g.particles = s.particles || [];
      g.texts = s.texts || [];
      g.runes = s.runes || [];
      g.mines = s.mines || [];
      g.spawnQueue = [];
      g.pulseQueue = [];
    }
  }

  window.ENFOS.NetClient = NetClient;
})();
