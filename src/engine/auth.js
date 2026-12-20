window.ENFOS = window.ENFOS || {};

(function () {
  // Zero-dependency Auth Client (uses server /api/* when online over http/https,
  // with clean localStorage fallback when opened offline via file://)
  const TOKEN_KEY = "enfos_session_token_v1";
  const LOCAL_USERS_KEY = "enfos_local_users_v1";
  const MIRROR_KEY = "enfos_acc_mirror_v1";
  const LAST_USER_KEY = "enfos_last_user_v1";

  function loadMirror() {
    try { return JSON.parse(localStorage.getItem(MIRROR_KEY) || "{}") || {}; } catch (_) { return {}; }
  }
  function saveMirror(m) {
    try { localStorage.setItem(MIRROR_KEY, JSON.stringify(m)); } catch (_) {}
  }

  function isServerMode() {
    return typeof location !== "undefined" && (location.protocol === "http:" || location.protocol === "https:");
  }

  function simpleHash(str) {
    let h1 = 2166136261, h2 = 0x9e3779b9;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = Math.imul(h2 ^ (c + i), 2246822507);
    }
    return ((h1 >>> 0).toString(16) + (h2 >>> 0).toString(16));
  }

  function loadLocalUsers() {
    try { return JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}") || {}; } catch (_) { return {}; }
  }
  function saveLocalUsers(u) {
    try { localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(u)); } catch (_) {}
  }

  async function postJson(url, body) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    const data = await res.json().catch(() => ({ ok: false, message: "Resposta inválida do servidor." }));
    return data;
  }

  class AuthClient {
    constructor() {
      this.user = null; // { username, talents: { earned, alloc, runs }, bestSurvival }
      this.token = null;
      this.isOffline = !isServerMode();
      try {
        this.token = localStorage.getItem(TOKEN_KEY) || null;
      } catch (_) {}
    }

    async tryResume() {
      if (isServerMode() && this.token) {
        try {
          const data = await postJson("/api/me", { token: this.token });
          if (data && data.ok && data.user) {
            this.user = data.user;
            this.isOffline = false;
            return { ok: true, user: data.user };
          }
        } catch (_) {}
        this.clearSession();
      } else if (!isServerMode()) {
        try {
          const key = localStorage.getItem(LAST_USER_KEY);
          const users = loadLocalUsers();
          if (key && users[key]) {
            this.user = {
              username: users[key].username,
              talents: users[key].talents || { earned: 0, alloc: {}, runs: 0 },
              bestSurvival: users[key].bestSurvival || null,
            };
            this.isOffline = true;
            return { ok: true, user: this.user };
          }
        } catch (_) {}
      }
      return { ok: false };
    }

    async register(username, password) {
      const name = String(username || "").trim();
      const pass = String(password || "");
      if (name.length < 3 || name.length > 20) return { ok: false, message: "Usuário deve ter entre 3 e 20 caracteres." };
      if (!/^[a-zA-Z0-9_-]+$/.test(name)) return { ok: false, message: "Use apenas letras, números, _ ou - no usuário." };
      if (pass.length < 4) return { ok: false, message: "A senha deve ter pelo menos 4 caracteres." };

      if (isServerMode()) {
        try {
          const data = await postJson("/api/register", { username: name, password: pass });
          if (data && data.ok) {
            this.token = data.token;
            this.user = data.user;
            this.isOffline = false;
            try { localStorage.setItem(TOKEN_KEY, this.token); } catch (_) {}
            this.saveAccountMirror(name, pass, data.user.talents);
          }
          return data;
        } catch (_) {
          return { ok: false, message: "Erro ao conectar ao servidor para cadastrar." };
        }
      }

      // Offline localStorage account fallback
      const key = name.toLowerCase();
      const users = loadLocalUsers();
      if (users[key]) return { ok: false, message: "Esse nome de usuário já está em uso!" };
      users[key] = {
        username: name,
        passHash: simpleHash(`enfos:${key}:${pass}`),
        talents: { earned: 0, alloc: {}, runs: 0 },
        bestSurvival: null,
      };
      saveLocalUsers(users);
      try { localStorage.setItem(LAST_USER_KEY, key); } catch (_) {}
      this.user = { username: name, talents: users[key].talents, bestSurvival: null };
      this.isOffline = true;
      return { ok: true, user: this.user };
    }

    async login(username, password) {
      const name = String(username || "").trim();
      const pass = String(password || "");
      if (!name || !pass) return { ok: false, message: "Preencha usuário e senha." };

      if (isServerMode()) {
        try {
          const data = await postJson("/api/login", { username: name, password: pass });
          if (data && data.ok) {
            this.token = data.token;
            this.user = data.user;
            this.isOffline = false;
            try { localStorage.setItem(TOKEN_KEY, this.token); } catch (_) {}
            // If server account has fewer points than local mirror (e.g. re-created after Render disk wipe), restore!
            const key = name.toLowerCase();
            const mirror = loadMirror()[key];
            if (mirror && mirror.passCheckHash === simpleHash(`enfos:${key}:${pass}`) && mirror.talents && (mirror.talents.earned || 0) > (data.user.talents.earned || 0)) {
              const sync = await postJson("/api/sync-talents", {
                token: this.token,
                earned: mirror.talents.earned || 0,
                runs: mirror.talents.runs || 0,
                alloc: mirror.talents.alloc || {},
              });
              if (sync && sync.ok && sync.talents) this.user.talents = sync.talents;
            }
            this.saveAccountMirror(this.user.username, pass, this.user.talents);
            return { ...data, user: this.user };
          }
          // Render Free wipes server/users.json on restart/redeploy: auto-restore from local browser mirror if password matches!
          if (data && data.notFound) {
            const key = name.toLowerCase();
            const mirror = loadMirror()[key];
            if (mirror && mirror.passCheckHash === simpleHash(`enfos:${key}:${pass}`)) {
              const restored = await postJson("/api/register", {
                username: mirror.username || name,
                password: pass,
                restoreTalents: mirror.talents || { earned: 0, alloc: {}, runs: 0 },
              });
              if (restored && restored.ok) {
                this.token = restored.token;
                this.user = restored.user;
                this.isOffline = false;
                try { localStorage.setItem(TOKEN_KEY, this.token); } catch (_) {}
                this.saveAccountMirror(this.user.username, pass, this.user.talents);
                return { ok: true, restored: true, token: restored.token, user: restored.user };
              }
            }
          }
          return data;
        } catch (_) {
          return { ok: false, message: "Erro ao conectar ao servidor." };
        }
      }

      const key = name.toLowerCase();
      const users = loadLocalUsers();
      const u = users[key];
      if (!u || u.passHash !== simpleHash(`enfos:${key}:${pass}`)) {
        return { ok: false, message: "Usuário ou senha incorretos." };
      }
      try { localStorage.setItem(LAST_USER_KEY, key); } catch (_) {}
      this.user = { username: u.username, talents: u.talents || { earned: 0, alloc: {}, runs: 0 }, bestSurvival: u.bestSurvival || null };
      this.isOffline = true;
      return { ok: true, user: this.user };
    }

    async saveTalents(talentsObj) {
      if (!this.user) return { ok: false, message: "Nenhuma conta conectada." };
      if (!this.isOffline && isServerMode() && this.token) {
        try {
          const data = await postJson("/api/save-talents", { token: this.token, alloc: talentsObj.alloc || {} });
          if (data && data.ok && data.talents) {
            this.user.talents = data.talents;
            this.updateMirrorTalents(data.talents);
            return { ok: true, talents: data.talents };
          }
          return data || { ok: false, message: "Falha ao salvar árvore." };
        } catch (_) {
          return { ok: false, message: "Erro de rede ao salvar árvore." };
        }
      }
      const key = this.user.username.toLowerCase();
      const users = loadLocalUsers();
      if (users[key]) {
        users[key].talents = {
          earned: talentsObj.earned || 0,
          runs: talentsObj.runs || 0,
          alloc: { ...(talentsObj.alloc || {}) },
        };
        saveLocalUsers(users);
        this.user.talents = users[key].talents;
      }
      return { ok: true, talents: this.user.talents };
    }

    async resetTalents() {
      if (!this.user) return { ok: false, message: "Nenhuma conta conectada." };
      if (!this.isOffline && isServerMode() && this.token) {
        try {
          const data = await postJson("/api/reset-talents", { token: this.token });
          if (data && data.ok && data.talents) {
            this.user.talents = data.talents;
            this.updateMirrorTalents(data.talents);
            return { ok: true, talents: data.talents };
          }
          return data || { ok: false, message: "Falha ao resetar." };
        } catch (_) {
          return { ok: false, message: "Erro de rede ao resetar." };
        }
      }
      const key = this.user.username.toLowerCase();
      const users = loadLocalUsers();
      if (users[key]) {
        users[key].talents = { ...(users[key].talents || { earned: 0, runs: 0 }), alloc: {} };
        saveLocalUsers(users);
        this.user.talents = users[key].talents;
      }
      return { ok: true, talents: this.user.talents };
    }

    saveAccountMirror(username, password, talents) {
      const key = String(username || "").trim().toLowerCase();
      if (!key) return;
      const m = loadMirror();
      m[key] = {
        username: String(username).trim(),
        passCheckHash: simpleHash(`enfos:${key}:${password}`),
        talents: {
          earned: (talents && talents.earned) || 0,
          runs: (talents && talents.runs) || 0,
          alloc: { ...((talents && talents.alloc) || {}) },
        },
      };
      saveMirror(m);
    }

    updateMirrorTalents(talents) {
      if (!this.user) return;
      const key = this.user.username.toLowerCase();
      const m = loadMirror();
      if (m[key]) {
        m[key].talents = {
          earned: (talents && talents.earned) || 0,
          runs: (talents && talents.runs) || 0,
          alloc: { ...((talents && talents.alloc) || {}) },
        };
        saveMirror(m);
      }
    }

    async syncEndgame(talentsObj, pushToServer = true) {
      if (!this.user || !talentsObj) return;
      const clean = {
        earned: talentsObj.earned || 0,
        runs: talentsObj.runs || 0,
        alloc: { ...(talentsObj.alloc || {}) },
      };
      this.user.talents = clean;
      if (this.isOffline) {
        const key = this.user.username.toLowerCase();
        const users = loadLocalUsers();
        if (users[key]) {
          users[key].talents = clean;
          saveLocalUsers(users);
        }
        return;
      }
      this.updateMirrorTalents(clean);
      if (pushToServer && isServerMode() && this.token) {
        try {
          const res = await postJson("/api/sync-talents", {
            token: this.token, earned: clean.earned, runs: clean.runs, alloc: clean.alloc,
          });
          if (res && res.ok && res.talents) {
            this.user.talents = res.talents;
            this.updateMirrorTalents(res.talents);
          }
        } catch (_) {}
      }
    }

    async syncLocalEndgame(talentsObj) {
      return this.syncEndgame(talentsObj, !this.isOffline);
    }

    async logout() {
      if (!this.isOffline && isServerMode() && this.token) {
        try { await postJson("/api/logout", { token: this.token }); } catch (_) {}
      }
      this.clearSession();
    }

    clearSession() {
      this.token = null;
      this.user = null;
      try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(LAST_USER_KEY);
      } catch (_) {}
    }
  }

  window.ENFOS.AuthClient = AuthClient;
})();
