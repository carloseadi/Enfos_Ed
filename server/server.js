// Zero-dependency Node.js HTTP + RFC 6455 WebSocket Dedicated Server for Santuário de Enfo
// Supports unlimited rooms, 2-8 players per room, Enfo's v3.8 / Survival / Boss Rush!
// Run: node server/server.js  (or double-click jogar-online.bat)
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const os = require("os");

const PORT = parseInt(process.env.PORT || "3000", 10);
const ROOT_DIR = path.resolve(__dirname, "..");
const MAX_PLAYERS = 8;
const TICK_MS = 50; // 20 Hz dedicated authoritative tick & snapshot broadcast

// ==================== LOAD GAME ENGINE IN NODE ====================
global.window = { ENFOS: {} };
global.localStorage = { getItem: () => null, setItem: () => {} };
const ENGINE_FILES = [
  "src/engine/utils.js",
  "src/data/icons.js",
  "src/data/classes.js",
  "src/data/items.js",
  "src/data/waves.js",
  "src/data/talents.js",
  "src/engine/game.js",
];
for (const rel of ENGINE_FILES) {
  const code = fs.readFileSync(path.join(ROOT_DIR, rel), "utf8");
  // eslint-disable-next-line no-eval
  (0, eval)(code);
}
const { GameEngine, CLASS_MAP, MAX_TALENT_POINTS, sanitizeAlloc, computeEndgameTalentReward } = global.window.ENFOS;
const SILENT_AUDIO = { play() {}, unlock() {} };

// ==================== MIME TYPES ====================
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// ==================== RFC 6455 MINIMAL WEBSOCKET ====================
const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

function encodeWsFrame(payloadBuf, opcode = 0x01) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

function makeWsPacket(obj) {
  return encodeWsFrame(Buffer.from(JSON.stringify(obj), "utf8"), 0x01);
}

function attachWsClient(socket, onMessage, onClose) {
  let buf = Buffer.alloc(0);
  let closed = false;

  const client = {
    id: crypto.randomBytes(4).toString("hex"),
    name: "Jogador",
    classId: "paladin",
    ready: false,
    roomCode: null,
    send(obj) {
      if (closed || socket.destroyed) return;
      try {
        socket.write(makeWsPacket(obj));
      } catch (_) {}
    },
    sendRaw(frameBuf) {
      if (closed || socket.destroyed) return;
      try {
        socket.write(frameBuf);
      } catch (_) {}
    },
    close() {
      if (closed) return;
      closed = true;
      try {
        socket.end(encodeWsFrame(Buffer.alloc(0), 0x08));
      } catch (_) {}
    },
  };

  socket.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        len = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }
      if (len > 2 * 1024 * 1024) {
        client.close();
        return;
      }
      const maskOff = offset;
      if (masked) offset += 4;
      if (buf.length < offset + len) return;

      const payload = Buffer.from(buf.subarray(offset, offset + len));
      if (masked) {
        const mask = buf.subarray(maskOff, maskOff + 4);
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      }
      buf = buf.subarray(offset + len);

      if (opcode === 0x08) {
        closed = true;
        socket.end();
        onClose(client);
        return;
      } else if (opcode === 0x09) {
        socket.write(encodeWsFrame(payload, 0x0a));
      } else if (opcode === 0x01) {
        try {
          const msg = JSON.parse(payload.toString("utf8"));
          onMessage(client, msg);
        } catch (_) {}
      }
    }
  });

  const handleEnd = () => {
    if (!closed) {
      closed = true;
      onClose(client);
    }
  };
  socket.on("close", handleEnd);
  socket.on("error", handleEnd);
  return client;
}

// ==================== ACCOUNT & TALENT PERSISTENCE (scrypt + DATA_DIR/users.json + sessions.json) ====================
const DATA_DIR = process.env.DATA_DIR || __dirname;
try { if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (_) {}
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");

function loadJsonFile(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) || fallback;
  } catch (_) {
    return fallback;
  }
}
const usersDb = loadJsonFile(USERS_FILE, {});
const sessions = new Map(Object.entries(loadJsonFile(SESSIONS_FILE, {}))); // token -> userKey (lower-case username)

function persistUsers() {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(usersDb, null, 2), "utf8");
  } catch (err) {
    console.error("[USERS] Erro ao salvar users.json:", err.message);
  }
}

function persistSessions() {
  try {
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(Object.fromEntries(sessions), null, 2), "utf8");
  } catch (err) {
    console.error("[SESSIONS] Erro ao salvar sessions.json:", err.message);
  }
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString("hex");
}

function verifyPassword(password, salt, storedHex) {
  const derived = crypto.scryptSync(String(password), salt, 64);
  const stored = Buffer.from(storedHex, "hex");
  return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
}

function publicUser(u) {
  return {
    username: u.username,
    talents: {
      earned: Math.max(0, Math.min(MAX_TALENT_POINTS, Math.floor((u.talents && u.talents.earned) || 0))),
      runs: Math.max(0, Math.floor((u.talents && u.talents.runs) || 0)),
      alloc: sanitizeAlloc((u.talents && u.talents.alloc) || {}, Math.max(0, Math.min(MAX_TALENT_POINTS, Math.floor((u.talents && u.talents.earned) || 0)))),
    },
    bestSurvival: u.bestSurvival || null,
  };
}

function getUserByToken(token) {
  if (!token || typeof token !== "string") return null;
  const key = sessions.get(token);
  if (!key || !usersDb[key]) return null;
  return { key, user: usersDb[key] };
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 65536) { req.destroy(); resolve({}); }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); } catch (_) { resolve({}); }
    });
    req.on("error", () => resolve({}));
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
}

// ==================== ROOM MANAGER ====================
const rooms = new Map();
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function genRoomCode() {
  for (let t = 0; t < 200; t++) {
    let code = "";
    for (let i = 0; i < 4; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

function broadcastRoom(room) {
  const payload = {
    type: "room_state",
    code: room.code,
    hostId: room.hostId,
    mode: room.mode,
    difficulty: room.difficulty,
    inMatch: room.inMatch,
    maxPlayers: MAX_PLAYERS,
      players: room.clients.map((c) => ({
      id: c.id,
      name: c.name,
      classId: c.classId,
      ready: c.ready,
      isHost: c.id === room.hostId,
      talentPts: Object.values(c.talentAlloc || {}).reduce((s, n) => s + (n || 0), 0),
    })),
  };
  const frame = makeWsPacket(payload);
  for (const c of room.clients) c.sendRaw(frame);
}

function stopRoomLoop(room) {
  if (room.timer) {
    clearInterval(room.timer);
    room.timer = null;
  }
}

function leaveRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;
  room.clients = room.clients.filter((c) => c.id !== client.id);
  if (room.game && room.inMatch) {
    room.game.heroes = room.game.heroes.filter((h) => h.playerId !== client.id);
    if (room.game.hero && room.game.hero.playerId === client.id) {
      room.game.hero = room.game.heroes[0] || null;
    }
  }
  if (room.clients.length === 0) {
    stopRoomLoop(room);
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === client.id) room.hostId = room.clients[0].id;
  broadcastRoom(room);
}

function handleMsg(client, msg) {
  if (!msg || typeof msg.type !== "string") return;

  if (msg.type === "create_room") {
    leaveRoom(client);
    const code = genRoomCode();
    client.name = String(msg.name || "Host").trim().slice(0, 18) || "Host";
    client.classId = CLASS_MAP[msg.classId] ? msg.classId : "paladin";
    const authHost = getUserByToken(msg.authToken);
    if (authHost) {
      client.userKey = authHost.key;
      client.name = authHost.user.username;
      client.talentAlloc = sanitizeAlloc(authHost.user.talents.alloc || {}, Math.min(MAX_TALENT_POINTS, authHost.user.talents.earned || 0));
    } else {
      client.userKey = null;
      client.talentAlloc = sanitizeAlloc(msg.talentAlloc || {}, MAX_TALENT_POINTS);
    }
    client.ready = true;
    client.roomCode = code;
    const room = {
      code,
      hostId: client.id,
      mode: ["enfos", "survival", "boss_rush", "pvp"].includes(msg.mode) ? msg.mode : "enfos",
      difficulty: ["easy", "normal", "hard", "insane", "impossible"].includes(msg.difficulty) ? msg.difficulty : "normal",
      inMatch: false,
      talentAwardSent: false,
      clients: [client],
      game: null,
      timer: null,
      lastTick: 0,
    };
    rooms.set(code, room);
    client.send({ type: "welcome", playerId: client.id, code });
    broadcastRoom(room);
    return;
  }

  if (msg.type === "join_room") {
    const code = String(msg.code || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      client.send({ type: "error", message: `Sala "${code}" não encontrada.` });
      return;
    }
    if (room.clients.length >= MAX_PLAYERS) {
      client.send({ type: "error", message: `Sala cheia (máx. ${MAX_PLAYERS} jogadores).` });
      return;
    }
    if (room.inMatch) {
      client.send({ type: "error", message: "A partida já começou nessa sala." });
      return;
    }
    leaveRoom(client);
    client.name = String(msg.name || `Jogador ${room.clients.length + 1}`).trim().slice(0, 18) || "Jogador";
    client.classId = CLASS_MAP[msg.classId] ? msg.classId : "archer";
    const authJoin = getUserByToken(msg.authToken);
    if (authJoin) {
      client.userKey = authJoin.key;
      client.name = authJoin.user.username;
      client.talentAlloc = sanitizeAlloc(authJoin.user.talents.alloc || {}, Math.min(MAX_TALENT_POINTS, authJoin.user.talents.earned || 0));
    } else {
      client.userKey = null;
      client.talentAlloc = sanitizeAlloc(msg.talentAlloc || {}, MAX_TALENT_POINTS);
    }
    client.ready = false;
    client.roomCode = code;
    room.clients.push(client);
    client.send({ type: "welcome", playerId: client.id, code });
    broadcastRoom(room);
    return;
  }

  if (msg.type === "leave_room") {
    leaveRoom(client);
    return;
  }

  const room = client.roomCode ? rooms.get(client.roomCode) : null;
  if (!room) return;

  if (msg.type === "lobby_update") {
    if (typeof msg.name === "string") client.name = msg.name.trim().slice(0, 18) || client.name;
    if (msg.classId && CLASS_MAP[msg.classId]) client.classId = msg.classId;
    if (msg.talentAlloc && typeof msg.talentAlloc === "object") {
      if (client.userKey && usersDb[client.userKey]) {
        const u = usersDb[client.userKey];
        client.talentAlloc = sanitizeAlloc(msg.talentAlloc, Math.min(MAX_TALENT_POINTS, u.talents.earned || 0));
      } else {
        client.talentAlloc = sanitizeAlloc(msg.talentAlloc, MAX_TALENT_POINTS);
      }
    }
    if (typeof msg.ready === "boolean") client.ready = msg.ready;
    if (client.id === room.hostId) {
      if (["enfos", "survival", "boss_rush", "pvp"].includes(msg.mode)) room.mode = msg.mode;
      if (["easy", "normal", "hard", "insane", "impossible"].includes(msg.difficulty)) room.difficulty = msg.difficulty;
    }
    broadcastRoom(room);
    return;
  }

  if (msg.type === "start_game") {
    if (client.id !== room.hostId) return;
    stopRoomLoop(room);
    room.inMatch = true;
    room.talentAwardSent = false;
    room.game = new GameEngine(SILENT_AUDIO);
    const players = room.clients.map((c) => ({
      id: c.id, name: c.name, classId: c.classId, talentAlloc: c.talentAlloc || {},
    }));
    room.game.startMultiplayerGame(players, room.difficulty, room.mode);
    broadcastRoom(room);
    for (const c of room.clients) c.send({ type: "match_started", mode: room.mode, difficulty: room.difficulty });

    room.lastTick = Date.now();
    room.timer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - room.lastTick) / 1000));
      room.lastTick = now;
      if (room.game && room.game.state === "playing") {
        room.game.update(dt);
      }
      if (room.game && !room.talentAwardSent && (room.game.state === "victory" || room.game.state === "defeat")) {
        room.talentAwardSent = true;
        const isPvp = room.game.gameMode === "pvp";
        const pvpWinner = typeof room.game.pvpWinner === "number" ? room.game.pvpWinner : -1;
        const pvpScore = room.game.pvpScore || [0, 0];
        const victory = room.game.state === "victory";
        let dirty = false;
        for (const c of room.clients) {
          const hero = room.game.heroes.find((h) => h.playerId === c.id);
          const pVictory = isPvp ? (!!hero && hero.team === pvpWinner) : victory;
          const pKills = isPvp ? ((hero && hero.pvpKills) || 0) : room.game.kills;
          const gain = computeEndgameTalentReward({
            mode: room.game.gameMode,
            round: room.game.round,
            kills: pKills,
            victory: pVictory,
            difficulty: room.game.difficulty,
          });
          let earnedTotal = null;
          if (c.userKey && usersDb[c.userKey]) {
            const u = usersDb[c.userKey];
            const prev = u.talents.earned || 0;
            u.talents.earned = Math.min(MAX_TALENT_POINTS, prev + gain);
            u.talents.runs = (u.talents.runs || 0) + 1;
            earnedTotal = u.talents.earned;
            dirty = true;
          }
          c.send({
            type: "match_end_talents",
            gain, victory: pVictory, mode: room.game.gameMode,
            round: room.game.round, kills: pKills,
            difficulty: room.game.difficulty,
            pvpWinner, pvpScore, earnedTotal,
          });
        }
        if (dirty) persistUsers();
      }
      if (room.game) {
        const snap = room.game.getSnapshot(true);
        const frame = makeWsPacket({ type: "snapshot", snap });
        for (const c of room.clients) c.sendRaw(frame);
      }
    }, TICK_MS);
    return;
  }

  if (msg.type === "return_lobby") {
    if (client.id !== room.hostId) return;
    stopRoomLoop(room);
    room.inMatch = false;
    room.game = null;
    broadcastRoom(room);
    for (const c of room.clients) c.send({ type: "back_to_lobby" });
    return;
  }

  if (msg.type === "cmd" && room.game && room.inMatch) {
    room.game.applyPlayerCommand(client.id, msg.cmd);
    return;
  }

  // WebRTC Voice Chat Signaling Relay (same-room only!)
  if (msg.type === "rtc_signal" && typeof msg.to === "string" && msg.data) {
    const target = room.clients.find((c) => c.id === msg.to);
    if (target) {
      target.send({ type: "rtc_signal", from: client.id, data: msg.data });
    }
    return;
  }

  if (msg.type === "voice_state") {
    const pkt = {
      type: "voice_state",
      playerId: client.id,
      active: !!msg.active,
      muted: !!msg.muted,
      speaking: !!msg.speaking,
    };
    for (const c of room.clients) {
      if (c.id !== client.id) c.send(pkt);
    }
  }
}

// ==================== HTTP STATIC FILE SERVER + AUTH API ====================
const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  if (urlPath === "/health") {
    sendJson(res, 200, { ok: true, rooms: rooms.size, users: Object.keys(usersDb).length });
    return;
  }

  if (req.method === "POST" && urlPath.startsWith("/api/")) {
    const body = await readJsonBody(req);
    if (urlPath === "/api/register") {
      const name = String(body.username || "").trim();
      const pass = String(body.password || "");
      if (name.length < 3 || name.length > 20 || !/^[a-zA-Z0-9_-]+$/.test(name)) {
        return sendJson(res, 400, { ok: false, message: "Usuário inválido (3–20 letras, números, _ ou -)." });
      }
      if (pass.length < 4) {
        return sendJson(res, 400, { ok: false, message: "A senha deve ter pelo menos 4 caracteres." });
      }
      const key = name.toLowerCase();
      if (usersDb[key]) {
        return sendJson(res, 409, { ok: false, message: "Esse nome de usuário já está em uso!" });
      }
      const salt = crypto.randomBytes(16).toString("hex");
      let initTalents = { earned: 0, alloc: {}, runs: 0 };
      if (body.restoreTalents && typeof body.restoreTalents === "object") {
        const rEarned = Math.max(0, Math.min(MAX_TALENT_POINTS, Math.floor(body.restoreTalents.earned || 0)));
        const rRuns = Math.max(0, Math.floor(body.restoreTalents.runs || 0));
        initTalents = {
          earned: rEarned,
          runs: rRuns,
          alloc: sanitizeAlloc(body.restoreTalents.alloc || {}, rEarned),
        };
      }
      usersDb[key] = {
        username: name,
        salt,
        passHash: hashPassword(pass, salt),
        talents: initTalents,
        bestSurvival: null,
        createdAt: new Date().toISOString(),
      };
      persistUsers();
      const token = crypto.randomBytes(24).toString("hex");
      sessions.set(token, key);
      persistSessions();
      return sendJson(res, 200, { ok: true, restored: !!(body.restoreTalents), token, user: publicUser(usersDb[key]) });
    }

    if (urlPath === "/api/login") {
      const key = String(body.username || "").trim().toLowerCase();
      const pass = String(body.password || "");
      const u = usersDb[key];
      if (!u) {
        return sendJson(res, 401, { ok: false, notFound: true, message: "Usuário ou senha incorretos." });
      }
      if (!verifyPassword(pass, u.salt, u.passHash)) {
        return sendJson(res, 401, { ok: false, notFound: false, message: "Usuário ou senha incorretos." });
      }
      const token = crypto.randomBytes(24).toString("hex");
      sessions.set(token, key);
      persistSessions();
      return sendJson(res, 200, { ok: true, token, user: publicUser(u) });
    }

    if (urlPath === "/api/sync-talents") {
      const found = getUserByToken(body.token);
      if (!found) return sendJson(res, 401, { ok: false, message: "Sessão expirada." });
      const curEarned = Math.min(MAX_TALENT_POINTS, Math.floor((found.user.talents && found.user.talents.earned) || 0));
      const inEarned = Math.max(curEarned, Math.min(MAX_TALENT_POINTS, Math.floor(body.earned || 0)));
      const inRuns = Math.max(found.user.talents.runs || 0, Math.floor(body.runs || 0));
      found.user.talents.earned = inEarned;
      found.user.talents.runs = inRuns;
      if (body.alloc && typeof body.alloc === "object") {
        found.user.talents.alloc = sanitizeAlloc(body.alloc, inEarned);
      }
      persistUsers();
      return sendJson(res, 200, { ok: true, talents: publicUser(found.user).talents });
    }

    if (urlPath === "/api/me") {
      const found = getUserByToken(body.token);
      if (!found) return sendJson(res, 401, { ok: false, message: "Sessão expirada." });
      return sendJson(res, 200, { ok: true, user: publicUser(found.user) });
    }

    if (urlPath === "/api/save-talents") {
      const found = getUserByToken(body.token);
      if (!found) return sendJson(res, 401, { ok: false, message: "Faça login para salvar a árvore." });
      const earned = Math.min(MAX_TALENT_POINTS, found.user.talents.earned || 0);
      found.user.talents.alloc = sanitizeAlloc(body.alloc || {}, earned);
      persistUsers();
      // Sync live lobby client alloc if present
      for (const rm of rooms.values()) {
        for (const c of rm.clients) {
          if (c.userKey === found.key && !rm.inMatch) c.talentAlloc = { ...found.user.talents.alloc };
        }
      }
      return sendJson(res, 200, { ok: true, talents: publicUser(found.user).talents });
    }

    if (urlPath === "/api/reset-talents") {
      const found = getUserByToken(body.token);
      if (!found) return sendJson(res, 401, { ok: false, message: "Faça login para resetar." });
      found.user.talents.alloc = {};
      persistUsers();
      for (const rm of rooms.values()) {
        for (const c of rm.clients) {
          if (c.userKey === found.key && !rm.inMatch) c.talentAlloc = {};
        }
      }
      return sendJson(res, 200, { ok: true, talents: publicUser(found.user).talents });
    }

    if (urlPath === "/api/logout") {
      if (body.token) { sessions.delete(body.token); persistSessions(); }
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { ok: false, message: "Endpoint não encontrado." });
  }
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const fullPath = path.resolve(ROOT_DIR, rel);
  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
});

server.on("upgrade", (req, socket) => {
  const key = req.headers["sec-websocket-key"];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
  socket.setNoDelay(true);
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
    "Upgrade: websocket\r\n" +
    "Connection: Upgrade\r\n" +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );
  attachWsClient(socket, handleMsg, leaveRoom);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("====================================================");
  console.log("  SANTUÁRIO DE ENFO — SERVIDOR MULTIPLAYER (2-8P)");
  console.log("====================================================");
  console.log(`  Local:  http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const ni of nets[name] || []) {
      if (ni.family === "IPv4" && !ni.internal) {
        console.log(`  Rede:   http://${ni.address}:${PORT}  (mande p/ amigos!)`);
      }
    }
  }
  console.log("====================================================");
  console.log("  Para fechar, pressione Ctrl+C.");
});
