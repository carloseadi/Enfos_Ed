(function () {
  const { AudioEngine, GameEngine, AuthClient, NetClient, VoiceChat, Renderer, Renderer3D, UIController } = window.ENFOS;

  const canvas = document.getElementById("game-canvas");
  const overlay = document.getElementById("overlay-canvas");
  const minimap = document.getElementById("minimap-canvas");

  const audio = new AudioEngine();
  const game = new GameEngine(audio);
  const auth = AuthClient ? new AuthClient() : null;
  const net = NetClient ? new NetClient(game) : null;
  const voice = net && VoiceChat ? new VoiceChat(net) : null;

  // Prefer true WebGL 3D (Three.js Dota 2 style), gracefully fallback to 2.5D Canvas if WebGL unavailable
  let renderer;
  try {
    if (window.THREE && Renderer3D) {
      renderer = new Renderer3D(canvas, minimap, overlay);
      console.log("[Santuário de Enfo] WebGL 3D ativo (Three.js)");
    } else {
      throw new Error("THREE unavailable");
    }
  } catch (err) {
    console.warn("[Santuário de Enfo] WebGL indisponível, usando fallback 2D:", err);
    if (overlay) overlay.style.display = "none";
    renderer = new Renderer(canvas, minimap);
  }

  const ui = new UIController(game, renderer, net, voice, auth);

  window.addEventListener("resize", () => renderer.resize());
  renderer.resize();

  // Canvas Input (routes seamlessly to server in Multiplayer mode!)
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("mousemove", (e) => {
    if ((e.buttons & 2) === 0) game.rmbHeld = false;
    game.mouseScreen.x = e.clientX;
    game.mouseScreen.y = e.clientY;
    const wp = renderer.screenToWorld(e.clientX, e.clientY);
    game.mouseWorld.x = wp.x;
    game.mouseWorld.y = wp.y;
  });
  canvas.addEventListener("mousedown", (e) => {
    audio.unlock();
    const wp = renderer.screenToWorld(e.clientX, e.clientY);
    game.mouseWorld.x = wp.x;
    game.mouseWorld.y = wp.y;
    if (net && net.inMatch) {
      if (e.button === 2) {
        game.rmbHeld = true;
        if (game.pendingSkill !== null || game.attackMovePending) {
          game.pendingSkill = null;
          game.attackMovePending = false;
        } else {
          net.sendCmd({ type: "rmb", x: wp.x, y: wp.y });
          game.moveMarker = { x: wp.x, y: wp.y, t: 0.45, color: "#68f092" };
        }
      } else if (e.button === 0) {
        if (game.pendingSkill !== null) {
          const idx = game.pendingSkill;
          game.pendingSkill = null;
          net.sendCmd({ type: "cast", idx, x: wp.x, y: wp.y });
        } else if (game.attackMovePending) {
          game.attackMovePending = false;
          net.sendCmd({ type: "attackMove", x: wp.x, y: wp.y });
        }
      }
      return;
    }
    if (e.button === 2) {
      game.rmbHeld = true;
      game.handleRightClick(wp.x, wp.y);
    } else if (e.button === 0) {
      game.handleLeftClick(wp.x, wp.y);
    }
  });
  window.addEventListener("mouseup", (e) => {
    if (e.button === 2) game.rmbHeld = false;
  });

  // Keyboard Input
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
      e.preventDefault();
    }
    audio.unlock();
    if (net && net.inMatch) {
      const k = e.key.toLowerCase();
      if (k === "b") { game.shopOpen = !game.shopOpen; if (game.shopOpen) game.rmbHeld = false; return; }
      if (k === "escape") {
        if (game.shopOpen) game.shopOpen = false;
        else if (game.pendingSkill !== null) game.pendingSkill = null;
        else if (game.attackMovePending) game.attackMovePending = false;
        else net.sendCmd({ type: "pause" });
        return;
      }
      if (k === "p") { net.sendCmd({ type: "pause" }); return; }
      if (k === " ") { net.sendCmd({ type: "skipWave" }); return; }
      if (k === "a") { game.attackMovePending = true; game.pendingSkill = null; return; }
      if (k === "s") { net.sendCmd({ type: "stop" }); return; }
      if (k === "g") { net.sendCmd({ type: "upgradeAgh" }); return; }
      if (k === "m" && voice) { voice.toggleMic(); return; }
      const sIdx = ["q", "w", "e", "r"].indexOf(k);
      if (sIdx >= 0 && game.hero && game.hero.alive) {
        const ab = game.hero.cls.abilities[sIdx];
        if (ab.target === "self") net.sendCmd({ type: "cast", idx: sIdx, x: game.hero.x, y: game.hero.y });
        else net.sendCmd({ type: "cast", idx: sIdx, x: game.mouseWorld.x, y: game.mouseWorld.y });
        return;
      }
      if (k >= "1" && k <= "6") {
        net.sendCmd({ type: "useItem", slotIdx: parseInt(k, 10) - 1 });
        return;
      }
      return;
    }
    game.handleKeyDown(e.key);
  });
  window.addEventListener("keyup", (e) => game.handleKeyUp(e.key));

  // Clear stuck keys/buttons on blur
  window.addEventListener("blur", () => {
    game.keys = {};
    game.rmbHeld = false;
  });

  // Main Animation Loop
  let last = performance.now();
  let hudAcc = 0;
  let holdMoveAcc = 0;

  function loop(now) {
    const dt = (now - last) / 1000;
    last = now;

    if (net && net.inMatch) {
      net.stepVisuals(dt);
      if (game.rmbHeld && game.state === "playing" && !game.shopOpen) {
        holdMoveAcc += dt;
        if (holdMoveAcc >= 0.07) {
          holdMoveAcc = 0;
          net.sendCmd({ type: "rmb", x: game.mouseWorld.x, y: game.mouseWorld.y });
        }
      }
      if (game.moveMarker) {
        game.moveMarker.t -= dt;
        if (game.moveMarker.t <= 0) game.moveMarker = null;
      }
    } else if (game.state === "playing") {
      game.update(dt);
    }

    if (game.state !== "menu") {
      renderer.render(game);
      hudAcc += dt;
      if (hudAcc >= 0.06) {
        hudAcc = 0;
        ui.sync(false);
      }
    }
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
