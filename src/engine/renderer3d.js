window.ENFOS = window.ENFOS || {};

(function () {
  const { U } = window.ENFOS;
  const W = U.WORLD;
  const S = 0.1; // 10 logical px = 1m in Three.js world
  const WX = (x) => (x - 700) * S;
  const WZ = (y) => (y - 420) * S;

  class Renderer3D {
    constructor(canvas, minimapCanvas, overlayCanvas) {
      this.canvas = canvas;
      this.mini = minimapCanvas;
      this.mctx = minimapCanvas ? minimapCanvas.getContext("2d") : null;
      this.overlay = overlayCanvas;
      this.octx = overlayCanvas ? overlayCanvas.getContext("2d") : null;

      this.zoom = 1.0; // Mouse wheel zoom (0.68..1.38)
      this.cw = 1280;
      this.ch = 640;
      // "3d" = true 360-degree articulated 3D heroes (always face shooting direction!)
      // "sprite" = painted splash cutout sprites (faces camera + flips L/R)
      this.heroMode = "3d";

      // WebGLRenderer
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.94;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x0d180e).convertSRGBToLinear();
      this.scene.fog = new THREE.FogExp2(0x101d11, 0.0052);

      this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 1, 420);
      this.camLook = new THREE.Vector3(0, 0, 4);
      this.camPos = new THREE.Vector3(0, 74, 62);
      this.raycaster = new THREE.Raycaster();
      this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      this.tmpVec = new THREE.Vector3();
      this.tmpMouse = new THREE.Vector2();

      // Dynamic entity registries
      this.heroMeshes = new Map();
      this.enemyMeshes = new Map();
      this.summonMeshes = new Map();
      this.projMeshes = new Map();
      this.zoneMeshes = new Map();
      this.mineMeshes = new Map();
      this.runeMeshes = new Map();
      this.dynamicFx = [];

      // Shared materials/geometries cache
      this.shared = {};
      this.gameMode = "enfos";
      this.initSharedAssets();
      this.initVfxTextures();
      this.enfoEnv = new THREE.Group();
      this.enfoLights = new THREE.Group();
      this.survivalEnv = new THREE.Group();
      this.survivalEnv.visible = false;
      this.scene.add(this.enfoEnv, this.enfoLights, this.survivalEnv);
      this.buildLights();
      this.buildEnvironment();
      this.buildSurvivalEnvironment();
      this.buildTargetingCursor();
      this.buildAmbientMotes();

      this.canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.zoom = U.clamp(this.zoom + (e.deltaY > 0 ? 0.08 : -0.08), 0.66, 1.36);
      }, { passive: false });
    }

    initSharedAssets() {
      this.shared.box = new THREE.BoxGeometry(1, 1, 1);
      this.shared.cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
      this.shared.sphere = new THREE.SphereGeometry(1, 12, 10);
      this.shared.cone = new THREE.ConeGeometry(1, 1, 8);
      this.shared.oct = new THREE.OctahedronGeometry(1, 0);
      this.shared.ring = new THREE.TorusGeometry(1, 0.08, 6, 28);
      this.shared.ring.rotateX(Math.PI / 2);

      // Procedural stone masonry texture
      const sc = document.createElement("canvas");
      sc.width = 256; sc.height = 256;
      const sx = sc.getContext("2d");
      const r = U.seeded(777);
      sx.fillStyle = "#5f6459";
      sx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) {
        const off = ((y / 32) % 2) * 24;
        for (let x = -32; x < 288; x += 48) {
          const t = 86 + Math.floor(r() * 34);
          sx.fillStyle = `rgb(${t},${t + 2},${t - 6})`;
          sx.fillRect(x + off + 2, y + 2, 44, 28);
          sx.fillStyle = "rgba(255,255,255,0.06)";
          sx.fillRect(x + off + 2, y + 2, 44, 4);
        }
      }
      const stoneTex = new THREE.CanvasTexture(sc);
      stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
      stoneTex.encoding = THREE.sRGBEncoding;
      this.shared.stoneTex = stoneTex;

      const colLin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
      this.shared.stoneMat = new THREE.MeshStandardMaterial({
        map: stoneTex, bumpMap: stoneTex, bumpScale: 0.35, color: colLin(0x9a9c92), roughness: 0.9, metalness: 0.08,
      });
      this.shared.darkStoneMat = new THREE.MeshStandardMaterial({
        map: stoneTex, color: colLin(0x463d39), roughness: 0.94, metalness: 0.08,
      });
      this.shared.goldMat = new THREE.MeshStandardMaterial({
        color: colLin(0xd4a43b), roughness: 0.32, metalness: 0.82, emissive: colLin(0x261703),
      });
      this.shared.woodMat = new THREE.MeshStandardMaterial({
        color: colLin(0x52351d), roughness: 0.92, metalness: 0.04,
      });
      this.shared.shadowDiscMat = new THREE.MeshBasicMaterial({
        color: 0x0a1408, transparent: true, opacity: 0.42, depthWrite: false,
      });
      this.shared.shadowGeo = new THREE.CircleGeometry(1, 14);
      this.shared.shadowGeo.rotateX(-Math.PI / 2);
      this.shared.planeGeo = new THREE.PlaneGeometry(1, 1);
      this.shared.discGeo = new THREE.CircleGeometry(1, 36);
      this.shared.discGeo.rotateX(-Math.PI / 2);
      this.shared.unitCyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
      this.shared.meteorRockGeo = new THREE.DodecahedronGeometry(1, 0);
    }

    initVfxTextures() {
      const makeTex = (size, drawFn) => {
        const cv = document.createElement("canvas");
        cv.width = size; cv.height = size;
        drawFn(cv.getContext("2d"), size);
        const tex = new THREE.CanvasTexture(cv);
        tex.needsUpdate = true;
        return tex;
      };

      // 1. Silky Gaussian radial bloom glow sprite
      this.shared.glowTex = makeTex(128, (c, s) => {
        const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.18, "rgba(255,255,255,0.85)");
        g.addColorStop(0.45, "rgba(255,255,255,0.28)");
        g.addColorStop(0.75, "rgba(255,255,255,0.06)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.fillRect(0, 0, s, s);
      });

      // 2. Multi-arm electric/arcane spiral vortex texture
      this.shared.vortexTex = makeTex(256, (c, s) => {
        const cx = s / 2, cy = s / 2;
        c.clearRect(0, 0, s, s);
        const core = c.createRadialGradient(cx, cy, 4, cx, cy, cx * 0.96);
        core.addColorStop(0, "rgba(255,255,255,0.95)");
        core.addColorStop(0.16, "rgba(220,245,255,0.65)");
        core.addColorStop(0.45, "rgba(180,225,255,0.18)");
        core.addColorStop(1, "rgba(120,180,255,0)");
        c.fillStyle = core;
        c.beginPath(); c.arc(cx, cy, cx * 0.96, 0, Math.PI * 2); c.fill();

        const arms = 6;
        c.lineCap = "round";
        for (let a = 0; a < arms; a++) {
          const base = (a / arms) * Math.PI * 2;
          for (let pass = 0; pass < 2; pass++) {
            c.beginPath();
            for (let i = 0; i <= 42; i++) {
              const t = i / 42;
              const ang = base + t * 2.55 + pass * 0.1;
              const rad = 10 + t * (cx - 14);
              const px = cx + Math.cos(ang) * rad;
              const py = cy + Math.sin(ang) * rad;
              if (i === 0) c.moveTo(px, py);
              else c.lineTo(px, py);
            }
            c.strokeStyle = pass === 0 ? "rgba(255,255,255,0.45)" : "rgba(200,245,255,0.8)";
            c.lineWidth = pass === 0 ? 11 : 3.5;
            c.stroke();
          }
        }
        // Jagged outer plasma ticks
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2;
          const r1 = cx * (0.62 + (i % 3) * 0.08);
          const r2 = cx * 0.94;
          c.strokeStyle = "rgba(255,255,255,0.48)";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
          c.lineTo(cx + Math.cos(ang + 0.12) * r2, cy + Math.sin(ang + 0.12) * r2);
          c.stroke();
        }
      });

      // 3. Arcane rune mandala ring texture (for skill borders / sigils)
      this.shared.runeRingTex = makeTex(256, (c, s) => {
        const cx = s / 2, cy = s / 2;
        c.clearRect(0, 0, s, s);
        c.strokeStyle = "rgba(255,255,255,0.9)";
        c.lineWidth = 5;
        c.beginPath(); c.arc(cx, cy, cx - 12, 0, Math.PI * 2); c.stroke();
        c.lineWidth = 2.5;
        c.strokeStyle = "rgba(255,255,255,0.55)";
        c.beginPath(); c.arc(cx, cy, cx - 26, 0, Math.PI * 2); c.stroke();
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const long = i % 3 === 0;
          c.strokeStyle = long ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.48)";
          c.lineWidth = long ? 4 : 2;
          c.beginPath();
          c.moveTo(cx + Math.cos(a) * (cx - (long ? 34 : 26)), cy + Math.sin(a) * (cx - (long ? 34 : 26)));
          c.lineTo(cx + Math.cos(a) * (cx - 10), cy + Math.sin(a) * (cx - 10));
          c.stroke();
        }
        // Soft edge halo
        c.strokeStyle = "rgba(255,255,255,0.22)";
        c.lineWidth = 14;
        c.beginPath(); c.arc(cx, cy, cx - 14, 0, Math.PI * 2); c.stroke();
      });

      // 4. Snowflake / crystalline frost mandala
      this.shared.frostTex = makeTex(256, (c, s) => {
        const cx = s / 2, cy = s / 2;
        const g = c.createRadialGradient(cx, cy, 4, cx, cy, cx * 0.94);
        g.addColorStop(0, "rgba(255,255,255,0.5)");
        g.addColorStop(0.55, "rgba(180,235,255,0.22)");
        g.addColorStop(1, "rgba(140,220,255,0)");
        c.fillStyle = g;
        c.beginPath(); c.arc(cx, cy, cx * 0.94, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "rgba(255,255,255,0.85)";
        c.lineCap = "round";
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          c.lineWidth = 5;
          c.beginPath();
          c.moveTo(cx, cy);
          c.lineTo(cx + Math.cos(a) * (cx - 18), cy + Math.sin(a) * (cx - 18));
          c.stroke();
          for (const d of [0.42, 0.7]) {
            const bx = cx + Math.cos(a) * cx * d;
            const by = cy + Math.sin(a) * cx * d;
            c.lineWidth = 3;
            for (const dir of [-0.65, 0.65]) {
              c.beginPath();
              c.moveTo(bx, by);
              c.lineTo(bx + Math.cos(a + dir) * 28, by + Math.sin(a + dir) * 28);
              c.stroke();
            }
          }
        }
        c.lineWidth = 3;
        c.beginPath(); c.arc(cx, cy, cx - 22, 0, Math.PI * 2); c.stroke();
      });

      // 5. Turbulent fire / plague miasma disc
      this.shared.flameTex = makeTex(256, (c, s) => {
        const cx = s / 2, cy = s / 2;
        const r = U.seeded(919);
        const g = c.createRadialGradient(cx, cy, 4, cx, cy, cx * 0.95);
        g.addColorStop(0, "rgba(255,255,255,0.85)");
        g.addColorStop(0.42, "rgba(255,220,180,0.48)");
        g.addColorStop(0.75, "rgba(255,140,80,0.18)");
        g.addColorStop(1, "rgba(255,80,0,0)");
        c.fillStyle = g;
        c.beginPath(); c.arc(cx, cy, cx * 0.95, 0, Math.PI * 2); c.fill();
        for (let i = 0; i < 48; i++) {
          const ang = r() * Math.PI * 2;
          const dist = r() * (cx * 0.78);
          const rad = 14 + r() * 28;
          const bg = c.createRadialGradient(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 0, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, rad);
          bg.addColorStop(0, "rgba(255,255,255,0.34)");
          bg.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = bg;
          c.beginPath(); c.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, rad, 0, Math.PI * 2); c.fill();
        }
      });

      // 6. Soft shockwave expansion ring
      this.shared.waveRingTex = makeTex(128, (c, s) => {
        const cx = s / 2, cy = s / 2;
        const g = c.createRadialGradient(cx, cy, cx * 0.56, cx, cy, cx * 0.98);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(0.45, "rgba(255,255,255,0.22)");
        g.addColorStop(0.76, "rgba(255,255,255,0.95)");
        g.addColorStop(0.92, "rgba(255,255,255,0.35)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.beginPath(); c.arc(cx, cy, cx * 0.98, 0, Math.PI * 2); c.fill();
      });

      // 7. Storm cloud puff texture
      this.shared.cloudTex = makeTex(128, (c, s) => {
        const r = U.seeded(333);
        for (let i = 0; i < 10; i++) {
          const px = s * (0.28 + r() * 0.44);
          const py = s * (0.3 + r() * 0.4);
          const pr = s * (0.22 + r() * 0.22);
          const g = c.createRadialGradient(px, py, 2, px, py, pr);
          g.addColorStop(0, "rgba(255,255,255,0.65)");
          g.addColorStop(0.55, "rgba(180,205,235,0.28)");
          g.addColorStop(1, "rgba(80,100,140,0)");
          c.fillStyle = g;
          c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
        }
      });

      // 8. Sacred cathedral cross sigil (Cleric / Templar / Paladin!)
      this.shared.crossSigilTex = makeTex(256, (c, s) => {
        const cx = s / 2, cy = s / 2;
        c.clearRect(0, 0, s, s);
        const g = c.createRadialGradient(cx, cy, 6, cx, cy, cx * 0.94);
        g.addColorStop(0, "rgba(255,255,255,0.55)");
        g.addColorStop(0.6, "rgba(255,230,150,0.18)");
        g.addColorStop(1, "rgba(255,200,90,0)");
        c.fillStyle = g; c.beginPath(); c.arc(cx, cy, cx * 0.94, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "rgba(255,255,255,0.92)"; c.lineWidth = 5;
        c.beginPath(); c.arc(cx, cy, cx - 16, 0, Math.PI * 2); c.stroke();
        c.lineWidth = 2.5;
        c.beginPath(); c.arc(cx, cy, cx - 34, 0, Math.PI * 2); c.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          c.lineWidth = i % 2 === 0 ? 11 : 4;
          c.beginPath(); c.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14); c.lineTo(cx + Math.cos(a) * (cx - (i % 2 === 0 ? 22 : 46)), cy + Math.sin(a) * (cx - (i % 2 === 0 ? 22 : 46))); c.stroke();
        }
      });

      // 9. Harmonic musical mandala (Bard!)
      this.shared.musicTex = makeTex(256, (c, s) => {
        const cx = s / 2, cy = s / 2;
        c.clearRect(0, 0, s, s);
        for (const [r, lw, op] of [[cx - 14, 4, 0.9], [cx - 32, 2, 0.55], [cx - 50, 2, 0.45]]) {
          c.strokeStyle = `rgba(255,255,255,${op})`; c.lineWidth = lw;
          c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
        }
        c.strokeStyle = "rgba(255,255,255,0.88)"; c.lineWidth = 3.5;
        c.beginPath();
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          const r = cx - 42 + Math.sin(a * 8) * 11;
          if (i === 0) c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          else c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        c.closePath(); c.stroke();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          c.fillStyle = "rgba(255,255,255,0.9)";
          c.beginPath(); c.arc(cx + Math.cos(a) * (cx - 23), cy + Math.sin(a) * (cx - 23), 4.5, 0, Math.PI * 2); c.fill();
        }
      });

      // 10. Jagged magma / earthquake fracture disc (Geomancer / Meteor!)
      this.shared.crackTex = makeTex(256, (c, s) => {
        const cx = s / 2, cy = s / 2;
        const r = U.seeded(424);
        c.clearRect(0, 0, s, s);
        const g = c.createRadialGradient(cx, cy, 4, cx, cy, cx * 0.9);
        g.addColorStop(0, "rgba(255,255,255,0.75)");
        g.addColorStop(0.4, "rgba(255,210,140,0.32)");
        g.addColorStop(1, "rgba(255,150,50,0)");
        c.fillStyle = g; c.beginPath(); c.arc(cx, cy, cx * 0.9, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "rgba(255,255,255,0.92)"; c.lineCap = "round";
        for (let i = 0; i < 10; i++) {
          let ang = (i / 10) * Math.PI * 2 + (r() - 0.5) * 0.25;
          let px = cx, py = cy;
          c.lineWidth = 4.2; c.beginPath(); c.moveTo(px, py);
          for (let step = 1; step <= 5; step++) {
            ang += (r() - 0.5) * 0.45;
            px += Math.cos(ang) * 20; py += Math.sin(ang) * 20;
            c.lineTo(px, py);
          }
          c.stroke();
        }
      });

      // 11. Long directional streaking comet tail texture
      this.shared.streakTex = makeTex(128, (c, s) => {
        c.clearRect(0, 0, s, s);
        const g = c.createLinearGradient(s / 2, 0, s / 2, s);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(0.35, "rgba(255,255,255,0.55)");
        g.addColorStop(0.82, "rgba(255,255,255,0.95)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.beginPath(); c.ellipse(s / 2, s * 0.52, s * 0.16, s * 0.48, 0, 0, Math.PI * 2); c.fill();
      });
    }

    buildLights() {
      // Rich dramatic Dota 2 lighting (high contrast, zero chalky washout!)
      const hemi = new THREE.HemisphereLight(0x88b8e6, 0x1d2b16, 0.46);
      hemi.position.set(0, 80, 0);
      this.scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xffe6b8, 1.05);
      sun.position.set(-46, 82, 42);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 2048;
      sun.shadow.mapSize.height = 2048;
      sun.shadow.camera.near = 15;
      sun.shadow.camera.far = 210;
      const d = 72;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0005;
      this.scene.add(sun);

      // Subtle cool north rim backlight
      const rim = new THREE.DirectionalLight(0x5278cc, 0.28);
      rim.position.set(35, 34, -58);
      this.scene.add(rim);

      // Dynamic point lights for Enfo's landmarks (hidden in Survival mode!)
      this.brazierLights = [];
      for (const ob of W.OBSTACLES) {
        if (ob.kind === "brazier") {
          const pl = new THREE.PointLight(0xff8c2b, 2.2, 26, 1.4);
          pl.position.set(WX(ob.x), 5.2, WZ(ob.y));
          this.enfoLights.add(pl);
          this.brazierLights.push({ light: pl, phase: ob.x });
        }
      }

      const fLight = new THREE.PointLight(0x52ebff, 2.6, 30, 1.3);
      fLight.position.set(WX(W.FOUNTAIN.x), 4.8, WZ(W.FOUNTAIN.y));
      this.enfoLights.add(fLight);

      const mLight = new THREE.PointLight(0x60dcff, 1.8, 22, 1.5);
      mLight.position.set(WX(700), 8.2, WZ(268));
      this.enfoLights.add(mLight);

      this.portalLights = [];
      for (const p of W.PORTALS) {
        const pl = new THREE.PointLight(0xd94dff, 2.8, 28, 1.3);
        pl.position.set(WX(p.x), 5.5, WZ(p.y));
        this.enfoLights.add(pl);
        this.portalLights.push(pl);
      }

      // Reusable dynamic lights for dramatic spell illumination (lightning strikes, meteors, vortex!)
      this.spellLight1 = new THREE.PointLight(0x70dcff, 0, 48, 1.25);
      this.scene.add(this.spellLight1);
      this.spellLight2 = new THREE.PointLight(0xffaa44, 0, 44, 1.25);
      this.scene.add(this.spellLight2);
    }

    buildGroundTexture() {
      const tw = 1024, th = 1024;
      const cv = document.createElement("canvas");
      cv.width = tw; cv.height = th;
      const c = cv.getContext("2d");
      const rand = U.seeded(42077);
      const sx = (x) => (x / W.W) * tw;
      const sy = (y) => (y / W.H) * th;

      // Radiant-to-Dire terrain gradient
      const bg = c.createLinearGradient(0, 0, 0, th);
      bg.addColorStop(0, "#2b281f");
      bg.addColorStop(0.24, "#36502a");
      bg.addColorStop(0.55, "#426d34");
      bg.addColorStop(0.85, "#3b6530");
      bg.addColorStop(1, "#2d4c25");
      c.fillStyle = bg;
      c.fillRect(0, 0, tw, th);

      // Painterly dappled grass patches
      for (let i = 0; i < 650; i++) {
        const x = rand() * tw;
        const y = rand() * th;
        const rx = 18 + rand() * 54;
        const ry = rx * (0.65 + rand() * 0.25);
        const nf = U.clamp(y / (th * 0.42), 0, 1);
        c.fillStyle = rand() < 0.5
          ? `rgba(${Math.round(78 + nf * 32)}, ${Math.round(118 + nf * 34)}, ${Math.round(45 + nf * 14)}, ${0.15 + rand() * 0.14})`
          : `rgba(25, 45, 20, ${0.13 + rand() * 0.12})`;
        c.beginPath(); c.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2); c.fill();
      }

      // Corrupted Dire earth north around portals
      for (const p of W.PORTALS) {
        const dg = c.createRadialGradient(sx(p.x), sy(p.y + 18), 16, sx(p.x), sy(p.y + 42), 185);
        dg.addColorStop(0, "rgba(74, 30, 38, 0.92)");
        dg.addColorStop(0.45, "rgba(62, 42, 34, 0.68)");
        dg.addColorStop(1, "rgba(44, 48, 30, 0)");
        c.fillStyle = dg;
        c.beginPath(); c.ellipse(sx(p.x), sy(p.y + 42), 185, 165, 0, 0, Math.PI * 2); c.fill();
      }

      // Packed dirt lanes matching W.PATHS
      const drawLane = (pts, wPx, col) => {
        c.lineCap = "round";
        c.lineJoin = "round";
        c.strokeStyle = col;
        c.lineWidth = wPx;
        c.beginPath();
        c.moveTo(sx(pts[0].x), sy(pts[0].y));
        for (let i = 1; i < pts.length; i++) c.lineTo(sx(pts[i].x), sy(pts[i].y));
        c.stroke();
      };
      for (const pts of W.PATHS) drawLane(pts, 84, "rgba(40, 44, 24, 0.56)");
      for (const pts of W.PATHS) drawLane(pts, 70, "#6c5538");
      for (const pts of W.PATHS) drawLane(pts, 52, "#876d46");
      for (const pts of W.PATHS) drawLane(pts, 28, "rgba(176, 148, 100, 0.48)");

      // Pebbles & mossy flagstones along dirt road
      for (let i = 0; i < 380; i++) {
        const pts = W.PATHS[Math.floor(rand() * W.PATHS.length)];
        const seg = Math.floor(rand() * (pts.length - 1));
        const t = rand();
        const px = sx(U.lerp(pts[seg].x, pts[seg + 1].x, t)) + (rand() - 0.5) * 48;
        const py = sy(U.lerp(pts[seg].y, pts[seg + 1].y, t)) + (rand() - 0.5) * 40;
        const pr = 2.2 + rand() * 6;
        c.fillStyle = rand() < 0.55 ? `rgba(128,125,112,${0.32 + rand() * 0.25})` : `rgba(82,64,42,${0.35 + rand() * 0.2})`;
        c.beginPath(); c.ellipse(px, py, pr, pr * 0.72, rand() * Math.PI, 0, Math.PI * 2); c.fill();
      }

      // Central stone sanctuary rune plaza
      const cx = sx(700), cy = sy(468);
      const cg = c.createRadialGradient(cx, cy, 14, cx, cy, 118);
      cg.addColorStop(0, "#999a8c");
      cg.addColorStop(0.68, "#727568");
      cg.addColorStop(1, "rgba(76, 84, 67, 0)");
      c.fillStyle = cg;
      c.beginPath(); c.ellipse(cx, cy, 118, 128, 0, 0, Math.PI * 2); c.fill();

      c.strokeStyle = "rgba(242, 204, 106, 0.75)";
      c.lineWidth = 3;
      c.beginPath(); c.ellipse(cx, cy, 80, 96, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = "rgba(110, 224, 245, 0.55)";
      c.lineWidth = 2.2;
      c.beginPath(); c.ellipse(cx, cy, 56, 68, 0, 0, Math.PI * 2); c.stroke();

      // Grass blade micro details & tiny flowers
      for (let i = 0; i < 650; i++) {
        const gx = sx(W.LEFT + 8 + rand() * (W.RIGHT - W.LEFT - 16));
        const gy = sy(W.TOP + 80 + rand() * (W.BOTTOM - W.TOP - 95));
        c.strokeStyle = rand() < 0.5 ? "rgba(128,180,76,0.34)" : "rgba(38,70,28,0.42)";
        c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx - 2, gy - 5); c.stroke();
        if (rand() < 0.08 && gy > th * 0.35) {
          c.fillStyle = rand() < 0.65 ? "#f8eba8" : "#d9ecff";
          c.beginPath(); c.arc(gx + 1, gy - 3, 1.6, 0, Math.PI * 2); c.fill();
        }
      }

      const tex = new THREE.CanvasTexture(cv);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      return tex;
    }

    buildEnvironment() {
      const origScene = this.scene;
      this.scene = this.enfoEnv;
      try {
      const rand = U.seeded(8801);

      // 1. Main Ground Plane
      const groundTex = this.buildGroundTexture();
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(W.W * S, W.H * S),
        new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, metalness: 0.02 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      this.scene.add(ground);

      // Extended outer forest skirt so edges never show sky void
      const skirt = new THREE.Mesh(
        new THREE.PlaneGeometry(420, 320),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x132412).convertSRGBToLinear(), roughness: 1, metalness: 0 })
      );
      skirt.rotation.x = -Math.PI / 2;
      skirt.position.y = -0.15;
      skirt.receiveShadow = true;
      this.scene.add(skirt);

      // 2. Raised 3D Rock Cliff Borders (West, East, North Dire Ridge!)
      const cliffTopMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x284d21).convertSRGBToLinear(), roughness: 0.96 });
      const addCliffBlock = (x, y, z, sx, sy, sz, dark = false) => {
        const m = new THREE.Mesh(this.shared.box, dark ? this.shared.darkStoneMat : this.shared.stoneMat);
        m.position.set(x, sy / 2 - 0.1, z);
        m.scale.set(sx, sy, sz);
        m.castShadow = true;
        m.receiveShadow = true;
        this.scene.add(m);
        if (!dark) {
          const cap = new THREE.Mesh(this.shared.box, cliffTopMat);
          cap.position.set(x, sy + 0.15, z);
          cap.scale.set(sx + 0.4, 0.5, sz + 0.4);
          cap.receiveShadow = true;
          this.scene.add(cap);
        }
      };

      // Side cliffs
      for (let py = W.TOP - 15; py <= W.BOTTOM + 20; py += 72) {
        const hL = 3.2 + rand() * 2.2;
        addCliffBlock(WX(W.LEFT - 32), 0, WZ(py), 7.5 + rand() * 2, hL, 7.6 + rand() * 1.4, py < 230);
        const hR = 3.2 + rand() * 2.2;
        addCliffBlock(WX(W.RIGHT + 32), 0, WZ(py), 7.5 + rand() * 2, hR, 7.6 + rand() * 1.4, py < 230);
      }
      // North volcanic Dire wall
      for (let px = W.LEFT - 20; px <= W.RIGHT + 20; px += 66) {
        addCliffBlock(WX(px), 0, WZ(W.TOP - 32), 7.6, 5.2 + rand() * 3.2, 7.2, true);
      }

      // 3. Central 3D Ancient Monolith Ruin + Floating Glowing Crystal!
      const monX = WX(700), monZ = WZ(268);
      const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 5.9, 1.1, 10), this.shared.stoneMat);
      dais1.position.set(monX, 0.55, monZ); dais1.castShadow = true; dais1.receiveShadow = true;
      this.scene.add(dais1);
      const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.7, 1.1, 8), this.shared.stoneMat);
      dais2.position.set(monX, 1.5, monZ); dais2.castShadow = true; dais2.receiveShadow = true;
      this.scene.add(dais2);

      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.0, 7.4, 4), this.shared.stoneMat);
      obelisk.position.set(monX, 5.2, monZ); obelisk.rotation.y = Math.PI / 4;
      obelisk.castShadow = true; obelisk.receiveShadow = true;
      this.scene.add(obelisk);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.8, 4), this.shared.goldMat);
      tip.position.set(monX, 9.7, monZ); tip.rotation.y = Math.PI / 4;
      this.scene.add(tip);

      this.monolithCrystal = new THREE.Mesh(
        this.shared.oct,
        new THREE.MeshStandardMaterial({ color: 0x62ecff, emissive: 0x2ec8f0, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.4 })
      );
      this.monolithCrystal.position.set(monX, 11.8, monZ);
      this.monolithCrystal.scale.set(0.95, 1.45, 0.95);
      this.scene.add(this.monolithCrystal);

      // 4. Twin 3D Stone Torch Braziers
      this.brazierFlames = [];
      for (const ob of W.OBSTACLES) {
        if (ob.kind !== "brazier") continue;
        const bx = WX(ob.x), bz = WZ(ob.y);
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.2, 2.1, 8), this.shared.stoneMat);
        ped.position.set(bx, 1.05, bz); ped.castShadow = true; ped.receiveShadow = true;
        this.scene.add(ped);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1.7, 1.1, 8), this.shared.goldMat);
        bowl.position.set(bx, 2.4, bz); bowl.castShadow = true;
        this.scene.add(bowl);
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(1.45, 3.6, 7),
          new THREE.MeshBasicMaterial({ color: 0xffa638 })
        );
        flame.position.set(bx, 4.3, bz);
        this.scene.add(flame);
        const core = new THREE.Mesh(
          new THREE.ConeGeometry(0.75, 2.2, 6),
          new THREE.MeshBasicMaterial({ color: 0xfff59e })
        );
        core.position.set(bx, 4.1, bz);
        this.scene.add(core);
        this.brazierFlames.push({ flame, core, phase: ob.x });
      }

      // 5. Radiant 3D Fountain of Life (South Center!)
      const fx = WX(W.FOUNTAIN.x), fz = WZ(W.FOUNTAIN.y);
      const terrace = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 12.6, 0.7, 16), this.shared.stoneMat);
      terrace.position.set(fx, 0.35, fz); terrace.receiveShadow = true; terrace.castShadow = true;
      this.scene.add(terrace);
      const basinRim = new THREE.Mesh(
        new THREE.TorusGeometry(9.2, 1.05, 8, 24),
        this.shared.stoneMat
      );
      basinRim.rotation.x = Math.PI / 2;
      basinRim.position.set(fx, 1.05, fz);
      basinRim.castShadow = true; basinRim.receiveShadow = true;
      this.scene.add(basinRim);

      this.fountainWater = new THREE.Mesh(
        new THREE.CircleGeometry(8.9, 24),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(0x1680a6).convertSRGBToLinear(),
          emissive: new THREE.Color(0x0a4b68).convertSRGBToLinear(),
          emissiveIntensity: 0.65,
          roughness: 0.16, metalness: 0.42, transparent: true, opacity: 0.9,
        })
      );
      this.fountainWater.rotation.x = -Math.PI / 2;
      this.fountainWater.position.set(fx, 0.95, fz);
      this.scene.add(this.fountainWater);

      const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.4, 3.2, 6), this.shared.stoneMat);
      fPillar.position.set(fx, 2.0, fz); fPillar.castShadow = true;
      this.scene.add(fPillar);
      this.fountainGem = new THREE.Mesh(
        this.shared.oct,
        new THREE.MeshStandardMaterial({ color: 0x9cf7ff, emissive: 0x45e3ff, emissiveIntensity: 1.2, roughness: 0.1 })
      );
      this.fountainGem.position.set(fx, 4.6, fz);
      this.fountainGem.scale.set(0.95, 1.5, 0.95);
      this.scene.add(this.fountainGem);

      // 6. Radiant Sanctuary Gate (South!) — Twin Towers + Emerald Energy Seal!
      for (const px of [W.GATE_X - W.GATE_HALF_W, W.GATE_X + W.GATE_HALF_W]) {
        const tx = WX(px), tz = WZ(W.GATE_Y);
        const twr = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 8.2, 8), this.shared.stoneMat);
        twr.position.set(tx, 4.1, tz); twr.castShadow = true; twr.receiveShadow = true;
        this.scene.add(twr);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.9, 8), this.shared.goldMat);
        ring.position.set(tx, 7.6, tz);
        this.scene.add(ring);
        const gem = new THREE.Mesh(
          this.shared.oct,
          new THREE.MeshStandardMaterial({ color: 0x6bffa8, emissive: 0x22d972, emissiveIntensity: 1.0 })
        );
        gem.position.set(tx, 9.6, tz); gem.scale.set(0.95, 1.4, 0.95);
        this.scene.add(gem);
      }
      this.gateWall = new THREE.Mesh(
        new THREE.PlaneGeometry(W.GATE_HALF_W * 2 * S - 3.6, 3.8),
        new THREE.MeshBasicMaterial({ color: 0x52ffa6, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
      );
      this.gateWall.position.set(WX(W.GATE_X), 1.9, WZ(W.GATE_Y));
      this.scene.add(this.gateWall);

      // 7. Corrupted Dire Spawn Portals (North!)
      this.portalRings = [];
      for (const p of W.PORTALS) {
        const px = WX(p.x), pz = WZ(p.y);
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(4.6, 0.85, 8, 18, Math.PI),
          this.shared.darkStoneMat
        );
        arch.position.set(px, 0.4, pz);
        arch.castShadow = true;
        this.scene.add(arch);

        const swirl = new THREE.Mesh(
          new THREE.CircleGeometry(4.2, 22),
          new THREE.MeshBasicMaterial({ color: 0xb82be8, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
        );
        swirl.position.set(px, 2.8, pz);
        this.scene.add(swirl);

        const core = new THREE.Mesh(
          new THREE.TorusGeometry(3.4, 0.25, 6, 20),
          new THREE.MeshBasicMaterial({ color: 0xff6e99 })
        );
        core.position.set(px, 2.8, pz + 0.15);
        this.scene.add(core);
        this.portalRings.push({ swirl, core });
      }

      // 8. 3D Goblin Merchant Stall (Shop!) & Blacksmith Forge!
      this.buildMerchantStall(WX(268), WZ(678));
      this.buildForge(WX(1132), WZ(678));

      // 9. Dense 3D Dota 2 Pine & Oak Forest flanking the entire valley!
      const trunkMat = this.shared.woodMat;
      const pineMats = [
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x132e15).convertSRGBToLinear(), roughness: 0.94 }),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x1b401c).convertSRGBToLinear(), roughness: 0.92 }),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x255723).convertSRGBToLinear(), roughness: 0.9 }),
      ];
      const oakMats = [
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x1d4219).convertSRGBToLinear(), roughness: 0.9 }),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x2c6122).convertSRGBToLinear(), roughness: 0.88 }),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3f7a2c).convertSRGBToLinear(), roughness: 0.86 }),
      ];

      const addTree3D = (tx, tz, sc, pine) => {
        const g = new THREE.Group();
        g.position.set(tx, 0, tz);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * sc, 0.72 * sc, 3.8 * sc, 6), trunkMat);
        trunk.position.y = 1.9 * sc; trunk.castShadow = true;
        g.add(trunk);
        if (pine) {
          for (let k = 0; k < 3; k++) {
            const cone = new THREE.Mesh(new THREE.ConeGeometry((3.4 - k * 0.85) * sc, (4.4 - k * 0.6) * sc, 7), pineMats[k]);
            cone.position.y = (3.8 + k * 2.2) * sc;
            cone.rotation.y = rand() * Math.PI;
            cone.castShadow = true; cone.receiveShadow = true;
            g.add(cone);
          }
        } else {
          for (let k = 0; k < 3; k++) {
            const blob = new THREE.Mesh(new THREE.DodecahedronGeometry((2.4 + rand() * 0.8) * sc, 0), oakMats[k]);
            blob.position.set((rand() - 0.5) * 1.9 * sc, (4.8 + k * 0.9) * sc, (rand() - 0.5) * 1.9 * sc);
            blob.castShadow = true; blob.receiveShadow = true;
            g.add(blob);
          }
        }
        this.scene.add(g);
      };

      for (let py = 20; py <= W.H - 10; py += 66) {
        addTree3D(WX(38 + rand() * 48), WZ(py + rand() * 18), 0.95 + rand() * 0.35, rand() < 0.62);
        addTree3D(WX(114 + rand() * 28), WZ(py + 22 + rand() * 16), 0.82 + rand() * 0.3, rand() < 0.55);
        addTree3D(WX(W.RIGHT + 62 + rand() * 28), WZ(py + rand() * 18), 0.82 + rand() * 0.3, rand() < 0.58);
        addTree3D(WX(W.RIGHT + 122 + rand() * 48), WZ(py + 22 + rand() * 16), 0.95 + rand() * 0.38, rand() < 0.64);
      }
      // North back ridge dead/dark pines
      for (let px = W.LEFT - 80; px <= W.RIGHT + 80; px += 95) {
        if (Math.abs(px - 425) < 60 || Math.abs(px - 975) < 60) continue;
        addTree3D(WX(px + rand() * 20), WZ(18 + rand() * 12), 1.05 + rand() * 0.3, true);
      }
      // Decorative scattered mossy rocks along lane walls
      for (let i = 0; i < 18; i++) {
        const rx = i % 2 === 0 ? WX(W.LEFT + 18 + rand() * 22) : WX(W.RIGHT - 18 - rand() * 22);
        const rz = WZ(W.TOP + 80 + rand() * 540);
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + rand() * 0.9, 0), this.shared.stoneMat);
        rock.position.set(rx, 0.5, rz); rock.scale.set(1.2, 0.72, 1.0);
        rock.rotation.set(rand(), rand(), 0);
        rock.castShadow = true; rock.receiveShadow = true;
        this.scene.add(rock);
      }
      } finally {
        this.scene = origScene;
      }
    }

    buildSurvivalEnvironment() {
      const SW = U.SURVIVAL_WORLD;
      const g = this.survivalEnv;
      const rand = U.seeded(9941);

      // 1. Larger painted circular-arena glade texture!
      const tw = 1024, th = 1024;
      const cv = document.createElement("canvas");
      cv.width = tw; cv.height = th;
      const c = cv.getContext("2d");
      const sx = (x) => ((x - SW.MIN_X) / SW.W) * tw;
      const sy = (y) => ((y - SW.MIN_Y) / SW.H) * th;

      c.fillStyle = "#1d331d";
      c.fillRect(0, 0, tw, th);
      const rg = c.createRadialGradient(sx(700), sy(420), 60, sx(700), sy(420), 520);
      rg.addColorStop(0, "#4f6642");
      rg.addColorStop(0.55, "#36562e");
      rg.addColorStop(0.88, "#293e24");
      rg.addColorStop(1, "#1b281b");
      c.fillStyle = rg;
      c.fillRect(0, 0, tw, th);

      // Mossy grass patches across larger arena
      for (let i = 0; i < 900; i++) {
        const x = rand() * tw, y = rand() * th;
        const rx = 18 + rand() * 56, ry = rx * (0.65 + rand() * 0.25);
        c.fillStyle = rand() < 0.5 ? `rgba(76,120,52,${0.12 + rand() * 0.14})` : `rgba(22,38,18,${0.14 + rand() * 0.12})`;
        c.beginPath(); c.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2); c.fill();
      }

      // Cross packed stone-dirt trails connecting the 4 Rune Altars & Center!
      c.strokeStyle = "rgba(130, 108, 72, 0.52)";
      c.lineWidth = 42;
      c.lineCap = "round";
      for (const rs of SW.RUNE_SPOTS) {
        c.beginPath(); c.moveTo(sx(700), sy(420)); c.lineTo(sx(rs.x), sy(rs.y)); c.stroke();
      }
      // Outer combat ring trail
      c.strokeStyle = "rgba(142, 118, 82, 0.42)";
      c.lineWidth = 36;
      c.beginPath(); c.ellipse(sx(700), sy(420), 340, 290, 0, 0, Math.PI * 2); c.stroke();

      // Central ancient compass medallion (flat ground stone, zero obstacle!)
      const cg = c.createRadialGradient(sx(700), sy(420), 12, sx(700), sy(420), 110);
      cg.addColorStop(0, "#949788");
      cg.addColorStop(0.68, "#6a6e60");
      cg.addColorStop(1, "rgba(70,78,60,0)");
      c.fillStyle = cg;
      c.beginPath(); c.arc(sx(700), sy(420), 110, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "rgba(242, 204, 106, 0.7)"; c.lineWidth = 3;
      c.beginPath(); c.arc(sx(700), sy(420), 82, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = "rgba(110, 224, 245, 0.5)"; c.lineWidth = 2;
      c.beginPath(); c.arc(sx(700), sy(420), 54, 0, Math.PI * 2); c.stroke();

      // Corrupted dark aura around all 8 perimeter rifts
      for (const p of SW.PORTALS) {
        const dg = c.createRadialGradient(sx(p.x), sy(p.y), 10, sx(p.x), sy(p.y), 95);
        dg.addColorStop(0, "rgba(86, 28, 72, 0.85)");
        dg.addColorStop(0.55, "rgba(58, 28, 42, 0.45)");
        dg.addColorStop(1, "rgba(32, 34, 24, 0)");
        c.fillStyle = dg;
        c.beginPath(); c.arc(sx(p.x), sy(p.y), 95, 0, Math.PI * 2); c.fill();
      }

      const groundTex = new THREE.CanvasTexture(cv);
      groundTex.encoding = THREE.sRGBEncoding;
      groundTex.anisotropy = 4;

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(SW.W * S, SW.H * S),
        new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, metalness: 0.02 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(WX(SW.CENTER_X), 0, WZ(SW.CENTER_Y));
      ground.receiveShadow = true;
      g.add(ground);

      const skirt = new THREE.Mesh(
        new THREE.PlaneGeometry(460, 360),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x111f11).convertSRGBToLinear(), roughness: 1 })
      );
      skirt.rotation.x = -Math.PI / 2;
      skirt.position.y = -0.15;
      skirt.receiveShadow = true;
      g.add(skirt);

      // 2. 4 Strategic Glowing Runic Altars (NO collision! Pure landmarks for rune spawns!)
      this.survAltars = [];
      for (const rs of SW.RUNE_SPOTS) {
        const ax = WX(rs.x), az = WZ(rs.y);
        const disc = new THREE.Mesh(
          this.shared.discGeo,
          new THREE.MeshBasicMaterial({
            map: this.shared.runeRingTex, color: rs.color, transparent: true, opacity: 0.78,
            blending: THREE.AdditiveBlending, depthWrite: false,
          })
        );
        disc.scale.set(6.2, 1, 6.2);
        disc.position.set(ax, 0.24, az);
        g.add(disc);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.shared.glowTex, color: rs.color, transparent: true, opacity: 0.45,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        glow.scale.set(9.5, 9.5, 1);
        glow.position.set(ax, 1.4, az);
        g.add(glow);
        const pl = new THREE.PointLight(rs.color, 1.9, 26, 1.4);
        pl.position.set(ax, 4.0, az);
        g.add(pl);
        this.survAltars.push({ disc, glow, phase: rs.x + rs.y });
      }

      // 3. 4 Corner Stone Torch Braziers (matching SURVIVAL_WORLD.OBSTACLES!)
      this.survFlames = [];
      for (const ob of SW.OBSTACLES) {
        const bx = WX(ob.x), bz = WZ(ob.y);
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.2, 2.2, 8), this.shared.stoneMat);
        ped.position.set(bx, 1.1, bz); ped.castShadow = true; ped.receiveShadow = true;
        g.add(ped);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1.7, 1.1, 8), this.shared.goldMat);
        bowl.position.set(bx, 2.5, bz); bowl.castShadow = true;
        g.add(bowl);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.8, 7), new THREE.MeshBasicMaterial({ color: 0xffa638 }));
        flame.position.set(bx, 4.5, bz);
        g.add(flame);
        const pl = new THREE.PointLight(0xff8c2b, 2.3, 30, 1.3);
        pl.position.set(bx, 5.5, bz);
        g.add(pl);
        this.survFlames.push({ flame, light: pl, phase: ob.x * 0.7 + ob.y });
      }

      // 4. 8 Perimeter Spawn Rifts (2 on each of the 4 sides, facing center!)
      this.survPortals = [];
      for (const p of SW.PORTALS) {
        const px = WX(p.x), pz = WZ(p.y);
        const pg = new THREE.Group();
        pg.position.set(px, 0, pz);
        pg.rotation.y = Math.atan2(WX(SW.CENTER_X) - px, WZ(SW.CENTER_Y) - pz);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.85, 8, 18, Math.PI), this.shared.darkStoneMat);
        arch.position.y = 0.4; arch.castShadow = true;
        pg.add(arch);
        const swirl = new THREE.Mesh(
          new THREE.CircleGeometry(4.0, 22),
          new THREE.MeshBasicMaterial({ color: 0xc22be8, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
        );
        swirl.position.y = 2.7;
        pg.add(swirl);
        const core = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.24, 6, 18), new THREE.MeshBasicMaterial({ color: 0xff6e99 }));
        core.position.set(0, 2.7, 0.14);
        pg.add(core);
        const pl = new THREE.PointLight(0xd94dff, 2.2, 24, 1.3);
        pl.position.set(0, 4.5, 2.0);
        pg.add(pl);
        g.add(pg);
        this.survPortals.push({ swirl, core });
      }

      // 5. Outer dark stone cliffs & forest ringing ALL 4 sides (gaps at spawn rifts!)
      const isNearPortal = (wx, wy) => SW.PORTALS.some((p) => Math.hypot(wx - p.x, wy - p.y) < 100);
      const addWall = (x, y, sx, sy, sz) => {
        const m = new THREE.Mesh(this.shared.box, this.shared.darkStoneMat);
        m.position.set(WX(x), sy / 2 - 0.1, WZ(y));
        m.scale.set(sx, sy, sz);
        m.castShadow = true; m.receiveShadow = true;
        g.add(m);
      };
      for (let px = SW.LEFT - 20; px <= SW.RIGHT + 20; px += 80) {
        if (!isNearPortal(px, SW.TOP - 28)) addWall(px, SW.TOP - 28, 8.2, 4.8 + rand() * 2.2, 6.2);
        if (!isNearPortal(px, SW.BOTTOM + 28)) addWall(px, SW.BOTTOM + 28, 8.2, 4.2 + rand() * 1.8, 6.2);
      }
      for (let py = SW.TOP; py <= SW.BOTTOM; py += 80) {
        if (!isNearPortal(SW.LEFT - 28, py)) addWall(SW.LEFT - 28, py, 6.2, 4.6 + rand() * 2.2, 8.2);
        if (!isNearPortal(SW.RIGHT + 28, py)) addWall(SW.RIGHT + 28, py, 6.2, 4.6 + rand() * 2.2, 8.2);
      }
      const pineMats = [
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x132e15).convertSRGBToLinear(), roughness: 0.94 }),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x1e441e).convertSRGBToLinear(), roughness: 0.92 }),
      ];
      const addPine = (wx, wy, sc) => {
        const tg = new THREE.Group();
        tg.position.set(WX(wx), 0, WZ(wy));
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * sc, 0.72 * sc, 3.6 * sc, 6), this.shared.woodMat);
        tr.position.y = 1.8 * sc; tr.castShadow = true;
        tg.add(tr);
        for (let k = 0; k < 2; k++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry((3.5 - k * 1.0) * sc, 4.8 * sc, 7), pineMats[k]);
          cone.position.y = (3.8 + k * 2.6) * sc; cone.castShadow = true;
          tg.add(cone);
        }
        g.add(tg);
      };
      for (let px = SW.LEFT - 120; px <= SW.RIGHT + 120; px += 92) {
        if (!isNearPortal(px, SW.TOP - 95)) addPine(px + rand() * 20, SW.TOP - 95, 1.0 + rand() * 0.35);
        if (!isNearPortal(px, SW.BOTTOM + 95)) addPine(px + rand() * 20, SW.BOTTOM + 95, 1.0 + rand() * 0.35);
      }
      for (let py = SW.TOP - 40; py <= SW.BOTTOM + 40; py += 92) {
        if (!isNearPortal(SW.LEFT - 105, py)) addPine(SW.LEFT - 105, py + rand() * 20, 1.0 + rand() * 0.35);
        if (!isNearPortal(SW.RIGHT + 105, py)) addPine(SW.RIGHT + 105, py + rand() * 20, 1.0 + rand() * 0.35);
      }
    }

    setGameMode(mode) {
      this.gameMode = mode === "pvp" ? "pvp" : mode === "survival" ? "survival" : mode === "boss_rush" ? "boss_rush" : "enfos";
      const isOpen = this.gameMode !== "enfos";
      this.enfoEnv.visible = !isOpen;
      this.enfoLights.visible = !isOpen;
      this.survivalEnv.visible = isOpen;
    }

    buildMerchantStall(x, z) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.6, 5.4), this.shared.woodMat);
      deck.position.y = 0.3; deck.receiveShadow = true; deck.castShadow = true;
      g.add(deck);
      for (const px of [-4.2, 4.2]) {
        for (const pz of [-2.1, 2.1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 4.8, 6), this.shared.woodMat);
          post.position.set(px, 2.7, pz); post.castShadow = true;
          g.add(post);
        }
      }
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(6.8, 2.6, 4),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(0x7c1f1a).convertSRGBToLinear(), roughness: 0.8 })
      );
      roof.position.y = 6.1; roof.rotation.y = Math.PI / 4; roof.scale.set(1.12, 1, 0.72);
      roof.castShadow = true;
      g.add(roof);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 1.7), new THREE.MeshStandardMaterial({ color: 0x9c6e38, roughness: 0.9 }));
      crate.position.set(-2.4, 1.35, 0.6); crate.castShadow = true;
      g.add(crate);
      const goldPile = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), this.shared.goldMat);
      goldPile.position.set(2.2, 0.9, 0.5); goldPile.scale.set(1.2, 0.65, 1.0);
      g.add(goldPile);
      this.enfoEnv.add(g);
    }

    buildForge(x, z) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.6, 5.4), this.shared.stoneMat);
      pad.position.y = 0.3; pad.receiveShadow = true; pad.castShadow = true;
      g.add(pad);
      const kiln = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.2, 3.6, 8), this.shared.darkStoneMat);
      kiln.position.set(-2.0, 2.1, -0.5); kiln.castShadow = true;
      g.add(kiln);
      const fire = new THREE.Mesh(new THREE.SphereGeometry(1.05, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff8524 }));
      fire.position.set(-2.0, 1.9, 0.95);
      g.add(fire);
      const anvil = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 1.2), new THREE.MeshStandardMaterial({ color: 0x454e5c, metalness: 0.85, roughness: 0.35 }));
      anvil.position.set(2.2, 1.25, 0.4); anvil.castShadow = true;
      g.add(anvil);
      this.enfoEnv.add(g);
    }

    buildTargetingCursor() {
      this.targetRing = new THREE.Mesh(
        this.shared.discGeo,
        new THREE.MeshBasicMaterial({
          map: this.shared.runeRingTex, color: 0x70d8ff, transparent: true, opacity: 0.92,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        })
      );
      this.targetRing.position.y = 0.28;
      this.targetRing.visible = false;
      this.scene.add(this.targetRing);
    }

    buildAmbientMotes() {
      const count = 80;
      const pos = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const r = U.seeded(555);
      for (let i = 0; i < count; i++) {
        const x = WX(W.LEFT + r() * (W.RIGHT - W.LEFT));
        const z = WZ(W.TOP + r() * (W.BOTTOM - W.TOP));
        pos[i * 3] = x;
        pos[i * 3 + 1] = 1.2 + r() * 7.5;
        pos[i * 3 + 2] = z;
        const c = new THREE.Color(z < -14 ? 0xff7b42 : 0xf4ff9e);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      this.motesPts = new THREE.Points(
        geo,
        new THREE.PointsMaterial({ size: 0.72, vertexColors: true, transparent: true, opacity: 0.68, depthWrite: false })
      );
      this.scene.add(this.motesPts);
    }

    setHeroMode(mode) {
      if (this.heroMode === mode) return;
      this.heroMode = mode;
      for (const obj of this.heroMeshes.values()) {
        this.scene.remove(obj.group);
        this.disposeEntityDeep(obj.group);
      }
      this.heroMeshes.clear();
    }

    // ==================== 3D MODEL FACTORIES (True 360° 3D + Optional Painted Sprite) ====================
    createHeroMesh(h) {
      const dataUrl = this.heroMode === "sprite" && window.ENFOS.HERO_SPRITES && window.ENFOS.HERO_SPRITES[h.classId];
      if (!dataUrl) {
        const obj = window.ENFOS.Models3D.createHeroMesh3D(h, this.shared);
        // Add crisp glowing facing arrow chevron on ground selection ring!
        const arrow = new THREE.Mesh(
          new THREE.ConeGeometry(0.65, 1.35, 3),
          new THREE.MeshBasicMaterial({ color: h.isAlly ? 0x7cd4ff : 0x8dffaa })
        );
        arrow.rotation.x = Math.PI / 2;
        arrow.position.set(0, 0.24, 3.05);
        obj.rig.add(arrow);
        // Dedicated Aghanim sapphire/gold aura ring
        const aghRing = new THREE.Mesh(
          this.shared.ring,
          new THREE.MeshBasicMaterial({ color: 0x5ecfff, transparent: true, opacity: 0.78 })
        );
        aghRing.scale.set(3.25, 1, 3.25); aghRing.position.y = 0.18; aghRing.visible = false;
        obj.group.add(aghRing);
        obj.aghRing = aghRing;
        this.scene.add(obj.group);
        return obj;
      }

      const g = new THREE.Group();
      // Ground selection ring & soft shadow
      const selRing = new THREE.Mesh(
        this.shared.ring,
        new THREE.MeshBasicMaterial({ color: h.isAlly ? 0x52b8ff : 0x5eff88, transparent: true, opacity: 0.92 })
      );
      selRing.scale.set(2.7, 1, 2.7); selRing.position.y = 0.14;
      g.add(selRing);

      const aghRing = new THREE.Mesh(
        this.shared.ring,
        new THREE.MeshBasicMaterial({ color: 0x5ecfff, transparent: true, opacity: 0.78 })
      );
      aghRing.scale.set(3.25, 1, 3.25); aghRing.position.y = 0.18; aghRing.visible = false;
      g.add(aghRing);

      const sh = new THREE.Mesh(this.shared.shadowGeo, this.shared.shadowDiscMat);
      sh.scale.set(2.55, 1, 2.55); sh.position.y = 0.08;
      g.add(sh);

      // Painted HD-3D Volumetric Relief Sculpture (real front+back 3D thickness, lighting & silhouette shadow!)
      if (!this._spriteTexCache) this._spriteTexCache = new Map();
      if (!this._reliefCache) this._reliefCache = new Map();
      const size = 9.2;
      const seg = 16;

      const makeSideGeo = (flipY) => {
        const geo = new THREE.PlaneGeometry(size, size, seg, seg);
        geo.translate(0, size * 0.48, 0);
        if (flipY) geo.rotateY(Math.PI);
        return geo;
      };
      const frontGeo = makeSideGeo(false);
      const backGeo = makeSideGeo(true);
      const frontBase = new Float32Array(frontGeo.attributes.position.array);
      const backBase = new Float32Array(backGeo.attributes.position.array);

      const applyRelief = (grid) => {
        if (!grid) return;
        const { data, res } = grid;
        const sculpt = (geo, baseArr, dirSign) => {
          const pos = geo.attributes.position;
          const uv = geo.attributes.uv;
          for (let i = 0; i < pos.count; i++) {
            const u = uv.getX(i);
            const v = uv.getY(i);
            const gx = Math.min(res - 1, Math.max(0, Math.floor(u * (res - 1))));
            const gy = Math.min(res - 1, Math.max(0, Math.floor((1 - v) * (res - 1))));
            const hVal = data[gy * res + gx];
            const zPush = hVal > 0.005 ? (0.34 + hVal * 1.48) : 0;
            const bx = pos.getX(i);
            const by = pos.getY(i);
            baseArr[i * 3] = bx;
            baseArr[i * 3 + 1] = by;
            baseArr[i * 3 + 2] = zPush * dirSign;
            pos.setZ(i, zPush * dirSign);
          }
          pos.needsUpdate = true;
          geo.computeVertexNormals();
        };
        sculpt(frontGeo, frontBase, 1);
        sculpt(backGeo, backBase, -1);
      };

      const computeReliefGrid = (img) => {
        const res = 48;
        const cv = document.createElement("canvas");
        cv.width = res; cv.height = res;
        const cx = cv.getContext("2d");
        if (!cx || !cx.getImageData) return null;
        cx.drawImage(img, 0, 0, res, res);
        const px = cx.getImageData(0, 0, res, res).data;
        const n = res * res;
        const opaque = new Uint8Array(n);
        const lum = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const a = px[i * 4 + 3];
          opaque[i] = a > 28 ? 1 : 0;
          lum[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
        }
        // Smooth iterative distance-transform field from silhouette edge into body core!
        let dist = new Float32Array(n);
        for (let i = 0; i < n; i++) dist[i] = opaque[i] ? 1.0 : 0.0;
        const tmp = new Float32Array(n);
        for (let pass = 0; pass < 7; pass++) {
          for (let y = 0; y < res; y++) {
            for (let x = 0; x < res; x++) {
              const idx = y * res + x;
              if (!opaque[idx]) { tmp[idx] = 0; continue; }
              let minN = dist[idx];
              if (x > 0) minN = Math.min(minN, dist[idx - 1]); else minN = 0;
              if (x < res - 1) minN = Math.min(minN, dist[idx + 1]); else minN = 0;
              if (y > 0) minN = Math.min(minN, dist[idx - res]); else minN = 0;
              if (y < res - 1) minN = Math.min(minN, dist[idx + res]); else minN = 0;
              tmp[idx] = Math.min(1.0, minN + 0.16);
            }
          }
          dist.set(tmp);
        }
        // Combine smooth dome bulge + subtle luminance micro-relief + box blur!
        const out = new Float32Array(n);
        for (let y = 0; y < res; y++) {
          for (let x = 0; x < res; x++) {
            const idx = y * res + x;
            if (!opaque[idx]) { out[idx] = 0; continue; }
            let sum = 0, cnt = 0;
            for (let oy = -1; oy <= 1; oy++) {
              for (let ox = -1; ox <= 1; ox++) {
                const nx = x + ox, ny = y + oy;
                if (nx >= 0 && nx < res && ny >= 0 && ny < res) {
                  sum += dist[ny * res + nx]; cnt++;
                }
              }
            }
            const dSmooth = sum / cnt;
            out[idx] = Math.pow(dSmooth, 0.72) * 0.84 + lum[idx] * 0.16;
          }
        }
        return { data: out, res };
      };

      let tex = this._spriteTexCache.get(h.classId);
      const cachedRelief = this._reliefCache.get(h.classId);
      if (!tex) {
        const img = new Image();
        tex = new THREE.Texture(img);
        tex.encoding = THREE.sRGBEncoding;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        img.onload = () => {
          tex.needsUpdate = true;
          let grid = this._reliefCache.get(h.classId);
          if (!grid) {
            try { grid = computeReliefGrid(img); } catch (_) { grid = null; }
            if (grid) this._reliefCache.set(h.classId, grid);
          }
          applyRelief(grid);
        };
        img.src = dataUrl;
        this._spriteTexCache.set(h.classId, tex);
      } else if (cachedRelief) {
        applyRelief(cachedRelief);
      }

      const spMat = new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.12, roughness: 0.56, metalness: 0.14,
        emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 0.44,
        side: THREE.FrontSide,
      });
      const backMat = spMat.clone();
      const depthMat = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.15,
      });

      const frontMesh = new THREE.Mesh(frontGeo, spMat);
      frontMesh.castShadow = true;
      frontMesh.receiveShadow = true;
      frontMesh.customDepthMaterial = depthMat;
      const backMesh = new THREE.Mesh(backGeo, backMat);
      backMesh.castShadow = true;
      backMesh.customDepthMaterial = depthMat;

      // Solid dark-tinted inner extrusion rim slices seal the silhouette edges (zero paper-thin side profile!)
      const rimMat = new THREE.MeshBasicMaterial({
        map: tex, color: new THREE.Color(h.cls.capeColor || 0x26201c).multiplyScalar(0.55),
        alphaTest: 0.14, side: THREE.DoubleSide,
      });
      const coreGeo = new THREE.PlaneGeometry(size, size, 1, 1);
      coreGeo.translate(0, size * 0.48, 0);
      const coreSliceA = new THREE.Mesh(coreGeo, rimMat); coreSliceA.position.z = -0.1;
      const coreSliceB = new THREE.Mesh(coreGeo, rimMat); coreSliceB.position.z = 0;
      const coreSliceC = new THREE.Mesh(coreGeo, rimMat); coreSliceC.position.z = 0.1;

      const modelCluster = new THREE.Group();
      modelCluster.add(coreSliceA, coreSliceB, coreSliceC, frontMesh, backMesh);

      // Layered pivot hierarchy for smooth 3D figurine turn, velocity lean & camera pitch without skewing!
      const leanGroup = new THREE.Group();
      const pitchGroup = new THREE.Group();
      const turnPivot = new THREE.Group();
      pitchGroup.rotation.x = -0.56;
      turnPivot.add(modelCluster);
      pitchGroup.add(turnPivot);
      leanGroup.add(pitchGroup);
      g.add(leanGroup);

      // Subtle orbiting ambient class rune/embers around the painted hero
      const orbitGroup = new THREE.Group();
      orbitGroup.position.y = 2.8;
      const orbColor = h.cls.accent || "#ffe47a";
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const orb = new THREE.Mesh(this.shared.oct, new THREE.MeshBasicMaterial({ color: orbColor }));
        orb.scale.setScalar(0.28);
        orb.position.set(Math.cos(a) * 2.5, 0.3 + i * 0.3, Math.sin(a) * 2.5);
        orbitGroup.add(orb);
      }
      g.add(orbitGroup);

      // Real 3D Aura / Shield / Spin FX
      const shield = new THREE.Group();
      shield.position.y = 3.2; shield.visible = false;
      const shShell = new THREE.Mesh(
        new THREE.IcosahedronGeometry(3.6, 1),
        new THREE.MeshBasicMaterial({ color: 0xffe478, wireframe: true, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      const shRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.8, 0.12, 6, 32),
        new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      shRing.rotation.x = Math.PI / 2.25;
      shield.add(shShell, shRing);
      g.add(shield);

      const spinRing = new THREE.Mesh(
        this.shared.ring,
        new THREE.MeshBasicMaterial({ color: 0xff7a4d, transparent: true, opacity: 0.82 })
      );
      spinRing.scale.set(6.8, 1, 6.8); spinRing.position.y = 2.2; spinRing.visible = false;
      g.add(spinRing);

      const radRing = new THREE.Mesh(
        this.shared.ring,
        new THREE.MeshBasicMaterial({ color: 0xffe16b, transparent: true, opacity: 0.38 })
      );
      radRing.scale.set(20.5, 1, 20.5); radRing.position.y = 0.18; radRing.visible = false;
      g.add(radRing);

      // Crisp directional facing chevron arrow on ground ring pointing toward h.facing!
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 1.35, 3),
        new THREE.MeshBasicMaterial({ color: h.isAlly ? 0x7cd4ff : 0x8dffaa })
      );
      arrow.rotation.x = Math.PI / 2;
      const arrowPivot = new THREE.Group();
      arrow.position.set(0, 0.26, 3.25);
      arrowPivot.add(arrow);
      g.add(arrowPivot);

      this.scene.add(g);
      return {
        isPaintedSprite: true,
        group: g, selRing, sh, leanGroup, pitchGroup, turnPivot, modelCluster,
        frontGeo, backGeo, frontBase, backBase, planeGeo: frontGeo, basePos: frontBase, spriteSize: size,
        spMat, backMat, rimMat, orbitGroup, aghRing, arrowPivot, shield, spinRing, radRing,
        faceDir: 1, turnAng: 0, moveBlend: 0, vxSm: 0, vySm: 0, facingSm: h.facing || 0,
        trail: [], trailTimer: 0,
      };
    }

    createEnemyMesh(e) {
      const obj = window.ENFOS.Models3D.createEnemyMesh3D(e, this.shared);
      this.scene.add(obj.group);
      return obj;
    }

    createSummonMesh(s) {
      const obj = window.ENFOS.Models3D.createSummonMesh3D(s, this.shared);
      this.scene.add(obj.group);
      return obj;
    }

    // ==================== RESIZE & RAYCASTING ====================
    resize() {
      const parent = this.canvas.parentElement;
      const cw = parent.clientWidth || 1280;
      const ch = parent.clientHeight || 600;
      this.cw = cw;
      this.ch = ch;
      this.renderer.setSize(cw, ch, false);
      this.camera.aspect = cw / ch;
      this.camera.updateProjectionMatrix();

      if (this.overlay) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.overlay.width = Math.round(cw * dpr);
        this.overlay.height = Math.round(ch * dpr);
        this.overlay.style.width = `${cw}px`;
        this.overlay.style.height = `${ch}px`;
        if (this.octx) this.octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      this.tmpMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.tmpMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.tmpMouse, this.camera);
      const res = this.raycaster.ray.intersectPlane(this.groundPlane, this.tmpVec);
      if (!res) return { x: 700, y: 460 };
      return {
        x: res.x / S + 700,
        y: res.z / S + 420,
      };
    }

    projectToScreen(wx, wy, height = 0) {
      this.tmpVec.set(WX(wx), height, WZ(wy));
      this.tmpVec.project(this.camera);
      return {
        x: (this.tmpVec.x * 0.5 + 0.5) * this.cw,
        y: (-this.tmpVec.y * 0.5 + 0.5) * this.ch,
      };
    }

    // ==================== MAIN RENDER FRAME ====================
    render(game) {
      const t = game.time;
      const isSurv = game.gameMode === "survival" || game.gameMode === "boss_rush" || game.gameMode === "pvp";
      if (this.gameMode !== game.gameMode) this.setGameMode(game.gameMode);

      // Guard non-finite coordinates & self-heal camera so camLook can NEVER poison to NaN!
      const hxOk = game.hero && Number.isFinite(game.hero.x) && Number.isFinite(game.hero.y);
      const tx = hxOk ? (isSurv ? U.clamp(WX(game.hero.x) * 0.62, -48, 48) : U.clamp(WX(game.hero.x) * 0.28, -14, 14)) : 0;
      const tz = hxOk ? (isSurv ? U.clamp(WZ(game.hero.y) * 0.58, -32, 32) : U.clamp(WZ(game.hero.y) * 0.25, -8, 12)) : 2;
      if (!Number.isFinite(this.camLook.x)) this.camLook.x = tx;
      if (!Number.isFinite(this.camLook.z)) this.camLook.z = tz + (isSurv ? 0 : 1);
      this.camLook.x = U.lerp(this.camLook.x, tx, 0.08);
      this.camLook.z = U.lerp(this.camLook.z, tz + (isSurv ? 0 : 1), 0.08);
      const shakeVal = Number.isFinite(game.shake) && game.shake > 0 ? game.shake : 0;
      const shakeX = shakeVal > 0 ? U.rand(-shakeVal, shakeVal) * 0.14 : 0;
      const shakeY = shakeVal > 0 ? U.rand(-shakeVal, shakeVal) * 0.14 : 0;
      const zScale = isSurv ? this.zoom * 1.08 : this.zoom;
      this.camera.position.set(
        this.camLook.x + shakeX,
        74 * zScale + shakeY,
        this.camLook.z + 60 * zScale
      );
      this.camera.lookAt(this.camLook);

      // Animate world landmarks
      if (isSurv) {
        this.survAltars.forEach((a) => {
          a.disc.rotation.y = t * 1.1;
          a.glow.material.opacity = 0.34 + Math.sin(t * 2.8 + a.phase) * 0.14;
        });
        this.survFlames.forEach((f) => {
          const sc = 0.88 + Math.sin(t * 11 + f.phase) * 0.16;
          f.flame.scale.set(sc, sc * 1.08, sc);
          f.light.intensity = 2.0 + Math.sin(t * 12 + f.phase) * 0.5;
        });
        this.survPortals.forEach((p, idx) => {
          p.swirl.rotation.z = t * (idx % 2 === 0 ? 1.8 : -1.8);
          p.core.rotation.z = -t * 3;
        });
      } else {
        this.monolithCrystal.rotation.y = t * 1.4;
        this.monolithCrystal.position.y = 11.8 + Math.sin(t * 2.5) * 0.55;
        this.fountainGem.rotation.y = -t * 1.8;
        this.fountainGem.position.y = 4.6 + Math.sin(t * 3) * 0.35;
        this.fountainWater.material.emissiveIntensity = 0.48 + Math.sin(t * 3.5) * 0.14;
        this.gateWall.material.opacity = 0.18 + Math.sin(t * 3.5) * 0.08;
        this.portalRings.forEach((p, idx) => {
          p.swirl.rotation.z = t * (idx % 2 === 0 ? 1.8 : -1.8);
          p.core.rotation.z = -t * 3;
        });
        this.brazierFlames.forEach((f, idx) => {
          const sc = 0.88 + Math.sin(t * 11 + f.phase) * 0.16;
          f.flame.scale.set(sc, sc * 1.08, sc);
          f.core.scale.set(sc, sc, sc);
          this.brazierLights[idx].light.intensity = 2.0 + Math.sin(t * 12 + f.phase) * 0.5;
        });
      }
      this.motesPts.position.y = Math.sin(t * 0.8) * 0.7;

      // Clear previous frame's ephemeral 3D FX & rewind reusable pools (zero GC churn at 60 FPS!)
      this.beginFxFrame();
      this.spellLight1.intensity *= 0.72;
      this.spellLight2.intensity *= 0.74;

      // Sync ALL Heroes (supports 1..8 multiplayer heroes + optional AI ally!)
      const aliveH = new Set();
      const heroList = game.getAllHeroes ? game.getAllHeroes() : [game.hero, game.ally].filter(Boolean);
      for (const hh of heroList) {
        aliveH.add(hh.id);
        this.syncHero(hh, t);
      }
      for (const [id, obj] of this.heroMeshes) {
        if (!aliveH.has(id)) {
          this.scene.remove(obj.group);
          this.disposeEntityDeep(obj.group);
          this.heroMeshes.delete(id);
        }
      }

      // Sync Enemies
      const aliveE = new Set();
      for (const e of game.enemies) {
        aliveE.add(e.id);
        let obj = this.enemyMeshes.get(e.id);
        if (!obj) { obj = this.createEnemyMesh(e); this.enemyMeshes.set(e.id, obj); }
        obj.group.position.set(WX(e.x), 0, WZ(e.y));
        const edx = obj.prevX !== undefined ? e.x - obj.prevX : 0;
        const edy = obj.prevY !== undefined ? e.y - obj.prevY : 0;
        const eSpeed = Math.hypot(edx, edy);
        obj.prevX = e.x; obj.prevY = e.y;
        const isMoving = eSpeed > 0.15 && e.stunTimer <= 0 && e.rootTimer <= 0;
        obj.phase = (obj.phase || Math.random() * 6) + (isMoving ? Math.min(0.45, eSpeed * 0.08 + 0.12) : 0.04);

        // Spawn pop-in scale
        const pop = e.spawnGlow > 0 ? U.lerp(1, 0.25, e.spawnGlow / 0.45) : 1;
        obj.body.scale.setScalar(pop);
        obj.body.rotation.y = Math.atan2(Math.cos(e.facing), Math.sin(e.facing));
        const breath = Math.sin(t * 2.6 + e.id) * 0.03;

        if (e.kind === "crawler") {
          obj.body.position.y = Math.abs(Math.sin(obj.phase * 1.4)) * 0.14;
          obj.body.rotation.x = isMoving ? 0.08 : 0;
          if (obj.spiderLegs) {
            obj.spiderLegs.forEach((sl, idx) => {
              sl.lg.rotation.y = Math.sin(obj.phase * 1.8 + (idx % 2) * Math.PI) * (isMoving ? 0.34 : 0.05);
              sl.lg.rotation.z = Math.cos(obj.phase * 1.8 + (idx % 2) * Math.PI) * (isMoving ? 0.18 : 0.03) * sl.side;
            });
          }
        } else if (e.kind === "wolf") {
          obj.body.position.y = isMoving ? Math.abs(Math.sin(obj.phase)) * 0.36 : 0;
          obj.body.rotation.x = isMoving ? Math.sin(obj.phase * 2) * 0.1 : breath;
          const sw = isMoving ? Math.sin(obj.phase) * 0.72 : 0;
          if (obj.legL) obj.legL.rotation.x = sw;
          if (obj.legR) obj.legR.rotation.x = -sw;
        } else if (e.kind === "wraith") {
          obj.body.position.y = 0.75 + Math.sin(t * 3.4 + e.id) * 0.35;
          obj.body.rotation.x = isMoving ? 0.22 : Math.sin(t * 1.8 + e.id) * 0.06;
          if (obj.armL) obj.armL.rotation.x = -1.15 + Math.sin(t * 2.8 + e.id) * 0.16;
          if (obj.armR) obj.armR.rotation.x = -1.15 + Math.cos(t * 2.8 + e.id) * 0.16;
        } else {
          // Modern articulated humanoid stride + knee bend + lean + bounce!
          const sw = isMoving ? Math.sin(obj.phase) * 0.62 : 0;
          obj.body.position.y = isMoving ? Math.abs(Math.sin(obj.phase)) * 0.24 : 0;
          obj.body.rotation.x = (isMoving ? 0.14 : 0) - (e.hitFlash > 0 ? 0.18 : 0);
          obj.body.scale.y = pop * (1 + breath);
          if (obj.legL) obj.legL.rotation.x = sw;
          if (obj.legR) obj.legR.rotation.x = -sw;
          if (obj.kneeL) obj.kneeL.rotation.x = Math.max(0, -sw * 0.85);
          if (obj.kneeR) obj.kneeR.rotation.x = Math.max(0, sw * 0.85);
          if (obj.armL) obj.armL.rotation.x = isMoving ? -sw * 0.68 : -0.1 + breath * 2;
          if (obj.armR) obj.armR.rotation.x = isMoving ? sw * 0.68 : -0.12 - breath * 2;
        }
        if (obj.wingL && obj.wingR) {
          const flap = Math.sin(t * (isMoving ? 9.5 : 5.5) + e.id) * 0.42;
          obj.wingL.rotation.y = Math.PI - 0.35 + flap;
          obj.wingR.rotation.y = 0.35 - flap;
        }
        if (e.hitFlash > 0) obj.mat.emissive.setHex(0x888888);
        else if (e.slowTimer > 0) obj.mat.emissive.setHex(0x1b5a8a);
        else obj.mat.emissive.setHex(0x000000);
        obj.stunHalo.visible = e.stunTimer > 0;
        if (obj.bossRing) obj.bossRing.rotation.y = t * 1.4;
      }
      for (const [id, obj] of this.enemyMeshes) {
        if (!aliveE.has(id)) {
          this.scene.remove(obj.group);
          this.disposeEntityDeep(obj.group);
          this.enemyMeshes.delete(id);
        }
      }

      // Sync Summons
      const aliveS = new Set();
      for (const s of game.summons) {
        aliveS.add(s.id);
        let obj = this.summonMeshes.get(s.id);
        if (!obj) { obj = this.createSummonMesh(s); this.summonMeshes.set(s.id, obj); }
        obj.group.position.set(WX(s.x), 0, WZ(s.y));
        obj.group.rotation.y = Math.atan2(Math.cos(s.facing), Math.sin(s.facing));
        const sSwing = Math.sin(s.walkAnim) * 0.58;
        obj.group.position.y = Math.abs(Math.sin(s.walkAnim)) * 0.2;
        if (obj.legL) obj.legL.rotation.x = sSwing;
        if (obj.legR) obj.legR.rotation.x = -sSwing;
        if (obj.kneeL) obj.kneeL.rotation.x = Math.max(0, -sSwing * 0.8);
        if (obj.kneeR) obj.kneeR.rotation.x = Math.max(0, sSwing * 0.8);
        if (obj.armL) obj.armL.rotation.x = -0.35 - sSwing * 0.55;
        if (obj.armR) obj.armR.rotation.x = -0.35 + sSwing * 0.55;
        obj.mat.emissive.setHex(s.hitFlash > 0 ? 0x777777 : 0x000000);
      }
      for (const [id, obj] of this.summonMeshes) {
        if (!aliveS.has(id)) {
          this.scene.remove(obj.group);
          this.disposeEntityDeep(obj.group);
          this.summonMeshes.delete(id);
        }
      }

      // Sync Projectiles (glowing multi-layer projectiles with additive bloom halos + trails!)
      const aliveP = new Set();
      for (const p of game.projectiles) {
        const pid = p._pid || (p._pid = `p${Math.random()}`);
        aliveP.add(pid);
        let obj = this.projMeshes.get(pid);
        if (!obj) {
          obj = this.createProjVfx(p);
          this.scene.add(obj.group);
          this.projMeshes.set(pid, obj);
        }
        this.updateProjVfx(obj, p, t);
      }
      for (const [pid, obj] of this.projMeshes) {
        if (!aliveP.has(pid)) {
          this.scene.remove(obj.group);
          this.disposeGroupDeep(obj.group);
          this.projMeshes.delete(pid);
        }
      }

      // Sync Spell Zones (modern multi-layer animated 3D VFX!)
      const aliveZ = new Set();
      for (const z of game.zones) {
        const zid = z._zid || (z._zid = `z${Math.random()}`);
        aliveZ.add(zid);
        let obj = this.zoneMeshes.get(zid);
        if (!obj) {
          obj = this.createZoneVfx(z);
          this.scene.add(obj.group);
          this.zoneMeshes.set(zid, obj);
        }
        this.updateZoneVfx(obj, z, t);
      }
      for (const [zid, obj] of this.zoneMeshes) {
        if (!aliveZ.has(zid)) {
          this.scene.remove(obj.group);
          this.disposeGroupDeep(obj.group);
          this.zoneMeshes.delete(zid);
        }
      }

      // Sync Mines & Runes
      const aliveM = new Set();
      for (const m of game.mines) {
        const mid = m._mid || (m._mid = `m${Math.random()}`);
        aliveM.add(mid);
        let mesh = this.mineMeshes.get(mid);
        if (!mesh) {
          mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x454a54, emissive: 0xaa2b18, emissiveIntensity: 0.7 }));
          mesh.position.set(WX(m.x), 0.3, WZ(m.y));
          this.scene.add(mesh);
          this.mineMeshes.set(mid, mesh);
        }
      }
      for (const [mid, mesh] of this.mineMeshes) {
        if (!aliveM.has(mid)) {
          this.scene.remove(mesh);
          if (mesh.geometry) mesh.geometry.dispose();
          if (mesh.material) mesh.material.dispose();
          this.mineMeshes.delete(mid);
        }
      }

      const aliveR = new Set();
      for (const r of game.runes) {
        const rid = r._rid || (r._rid = `r${Math.random()}`);
        aliveR.add(rid);
        let mesh = this.runeMeshes.get(rid);
        if (!mesh) {
          mesh = new THREE.Mesh(this.shared.oct, new THREE.MeshStandardMaterial({ color: r.color, emissive: r.color, emissiveIntensity: 0.85, roughness: 0.15 }));
          mesh.scale.set(1.1, 1.65, 1.1);
          this.scene.add(mesh);
          this.runeMeshes.set(rid, mesh);
        }
        mesh.position.set(WX(r.x), 2.3 + Math.sin(r.t * 4) * 0.65, WZ(r.y));
        mesh.rotation.y = t * 2.4;
      }
      for (const [rid, mesh] of this.runeMeshes) {
        if (!aliveR.has(rid)) {
          this.scene.remove(mesh);
          if (mesh.material) mesh.material.dispose();
          this.runeMeshes.delete(rid);
        }
      }

      // Targeting preview ring (rotating crisp arcane sigil!)
      if (game.pendingSkill !== null && game.hero && game.hero.alive) {
        const ab = game.hero.cls.abilities[game.pendingSkill];
        const tr = (ab.radius || 55) * S;
        this.targetRing.visible = true;
        this.targetRing.scale.set(tr, 1, tr);
        this.targetRing.rotation.y = t * 1.4;
        this.targetRing.material.color.set(game.hero.cls.color || "#70d8ff");
        this.targetRing.position.set(WX(game.mouseWorld.x), 0.28, WZ(game.mouseWorld.y));
      } else {
        this.targetRing.visible = false;
      }

      // Build ephemeral modern 3D VFX (volumetric branching lightning, beams, shockwaves, bloom sparks!)
      let litLightning = false;
      let litFire = false;
      let skyBoltCount = 0;
      for (const b of game.beams) {
        const a = Math.max(0, b.t / b.maxT);
        const x1 = WX(b.x1), z1 = WZ(b.y1), x2 = WX(b.x2), z2 = WZ(b.y2);

        if (b.meteorTrail) {
          // Real tumbling 3D blazing meteor rock descending from the sky!
          const v1 = new THREE.Vector3(x2 - 11, 36, z2 - 13);
          const v2 = new THREE.Vector3(x2, 1.0, z2);
          const prog = U.clamp(1 - a * 0.78, 0, 1);
          const cur = new THREE.Vector3().lerpVectors(v1, v2, prog);
          const col = b.color || 0xff6622;
          this.addSegBeam(v1, cur, 1.85 * a, col, a * 0.42);
          this.addSegBeam(v1, cur, 0.65 * a, 0xffefaa, a * 0.85);
          const rock = new THREE.Mesh(
            this.shared.meteorRockGeo || this.shared.oct,
            new THREE.MeshStandardMaterial({ color: 0x3b2218, emissive: col, emissiveIntensity: 1.6, roughness: 0.7 })
          );
          rock.position.copy(cur);
          rock.scale.setScalar(2.1 * (0.6 + a * 0.55));
          rock.rotation.set(t * 9, t * 7, t * 5);
          this.scene.add(rock); this.dynamicFx.push(rock);
          const coma = new THREE.Mesh(
            this.shared.oct,
            new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: a * 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          coma.position.copy(cur); coma.scale.setScalar(2.6 * a);
          this.scene.add(coma); this.dynamicFx.push(coma);
          this.addGlowSprite(cur.x, cur.y, cur.z, 11 * a + 2, col, a * 0.92);
          this.addGlowSprite(x2, 1.3, z2, 13 * a, col, a * 0.78);
          if (!litFire) {
            litFire = true;
            this.spellLight2.position.set(x2, 6, z2);
            this.spellLight2.color.set(col);
            this.spellLight2.intensity = Math.max(this.spellLight2.intensity, 5.2 * a);
          }
        } else if (b.skyBolt && b.bolt) {
          // Real SKY-TO-GROUND branching volumetric lightning bolt (Stormlord R, capped for 60 FPS on huge hordes!)
          const vTop = new THREE.Vector3(x2 + (Math.sin(b.seed || 1) * 2.5), 36, z2 + (Math.cos(b.seed || 1) * 2.5));
          const vBot = new THREE.Vector3(x2, 0.6, z2);
          if (skyBoltCount < 20 || b.w >= 10) {
            skyBoltCount += 1;
            this.drawVolumetricLightning(vTop, vBot, b.w >= 10 ? 0.56 : 0.36, b.color || 0x6ad6ff, a, (b.seed || 1) + Math.floor(t * 28) * 1.7, b.w >= 10 ? 3 : 2);
            this.addGlowSprite(x2, 1.6, z2, (b.w >= 10 ? 11 : 6.8) * a, 0xa8f0ff, a * 0.85);
            this.addGlowSprite(vTop.x, 30, vTop.z, 10 * a, 0x8cd8ff, a * 0.55);
          } else {
            this.addSegBeam(vTop, vBot, 0.24 * a, b.color || 0x6ad6ff, a * 0.72);
            this.addGlowSprite(x2, 1.6, z2, 4.8 * a, 0xc8f4ff, a * 0.65);
          }
          if (!litLightning) {
            litLightning = true;
            this.spellLight1.position.set(x2, 8.5, z2);
            this.spellLight1.color.setHex(0x88dcff);
            this.spellLight1.intensity = Math.max(this.spellLight1.intensity, 5.2 * a);
          }
        } else if (b.skyBolt) {
          // Archer Starfall diagonal celestial spear!
          const vTop = new THREE.Vector3(x2 - 5.5, 29, z2 - 5.5);
          const vBot = new THREE.Vector3(x2, 0.8, z2);
          this.addSegBeam(vTop, vBot, 0.42 * a, b.color || 0x9be2ff, a * 0.5);
          this.addSegBeam(vTop, vBot, 0.16 * a, 0xffffff, a * 0.95);
          this.addGlowSprite(x2, 1.4, z2, 5.5 * a, 0xd8f4ff, a * 0.85);
        } else if (b.bolt || b.dashBolt) {
          // Horizontal volumetric branching Chain Lightning / Lightning Dash!
          const v1 = new THREE.Vector3(x1, 2.7, z1);
          const v2 = new THREE.Vector3(x2, 2.7, z2);
          this.drawVolumetricLightning(v1, v2, b.dashBolt ? 0.5 : 0.34, b.color || 0x6ad6ff, a, (b.seed || 1) + Math.floor(t * 32) * 2.1, b.dashBolt ? 3 : 2);
          this.addGlowSprite(x1, 2.7, z1, (b.dashBolt ? 7.5 : 4.2) * a, 0x99eeff, a * 0.72);
          this.addGlowSprite(x2, 2.7, z2, (b.dashBolt ? 8.5 : 5.4) * a, 0xffffff, a * 0.85);
          if (!litLightning) {
            litLightning = true;
            this.spellLight1.position.set(x2, 6, z2);
            this.spellLight1.color.setHex(0x6ad6ff);
            this.spellLight1.intensity = Math.max(this.spellLight1.intensity, (b.dashBolt ? 4.4 : 3.2) * a);
          }
        } else {
          // Crisp dual-core energy beam (Railgun / Assassin Slash / etc.)
          const v1 = new THREE.Vector3(x1, 2.6, z1);
          const v2 = new THREE.Vector3(x2, 2.6, z2);
          this.addSegBeam(v1, v2, Math.max(0.14, b.w * 0.05) * a, b.color || 0xffffff, a * 0.58);
          this.addSegBeam(v1, v2, Math.max(0.06, b.w * 0.02) * a, 0xffffff, a * 0.95);
          this.addGlowSprite(x2, 2.6, z2, (b.w * 0.5 + 1.8) * a, b.color || 0xffffff, a * 0.72);
        }
      }

      // Soft glowing expanding shockwave discs + crisp outer energy rings (pooled!)
      for (const rg of game.rings) {
        const a = Math.max(0, rg.t / rg.maxT);
        const rad = rg.r * S;
        const disc = this.takeWaveDisc();
        disc.material.color.set(rg.color);
        disc.material.opacity = a * 0.85;
        disc.scale.set(rad, 1, rad);
        disc.position.set(WX(rg.x), 0.34, WZ(rg.y));

        const rim = this.takeRingMesh();
        rim.material.color.set(rg.color);
        rim.material.opacity = a * 0.72;
        rim.scale.set(rad * 0.92, 0.6, rad * 0.92);
        rim.position.set(WX(rg.x), 0.42 + (1 - a) * 1.4, WZ(rg.y));

        if (rg.r >= 115) {
          const crown = this.takeBeamMesh();
          crown.material.color.set(rg.color);
          crown.material.opacity = a * 0.34;
          crown.position.set(WX(rg.x), 1.8 * a, WZ(rg.y));
          crown.scale.set(rad * 0.88, 3.6 * a, rad * 0.88);
          crown.quaternion.identity();
        }
      }

      // Elongated directional additive spark/shard streaks (pooled, zero material allocs!)
      const pCount = Math.min(game.particles.length, 65);
      for (let i = 0; i < pCount; i++) {
        const pt = game.particles[i];
        const a = Math.max(0, pt.t / pt.maxT);
        const speed = Math.hypot(pt.vx || 0, pt.vy || 0);
        if (speed > 20) {
          const len = U.clamp(speed * 0.032 * a, 0.5, 3.2);
          const ang = Math.atan2(pt.vx, pt.vy);
          const st = this.takeBeamMesh();
          st.material.color.set(pt.color);
          st.material.opacity = a * 0.9;
          st.position.set(WX(pt.x), 2.0 + (1 - a) * 2.6, WZ(pt.y));
          st.scale.set(Math.max(0.08, pt.r * 0.05), len, Math.max(0.08, pt.r * 0.05));
          st.rotation.set(Math.PI / 2, 0, -ang);
        } else {
          const sz = pt.r * 0.32 * (0.65 + a * 0.55);
          this.addGlowSprite(WX(pt.x), 2.1 + (1 - a) * 2.8, WZ(pt.y), sz, pt.color, a * 0.85);
        }
      }

      this.endFxFrame();

      // Render WebGL Scene
      this.renderer.render(this.scene, this.camera);

      // Render crisp projected 2D overlay (HP/MP bars, damage numbers, Boss names, move click ripple!)
      this.renderOverlay(game);
      this.drawMinimap(game);
    }

    resetScene() {
      const clearMap = (map, disposeFn) => {
        for (const obj of map.values()) {
          const node = obj.group || obj;
          if (node) {
            this.scene.remove(node);
            if (disposeFn) disposeFn(node);
          }
        }
        map.clear();
      };
      clearMap(this.heroMeshes, (n) => this.disposeEntityDeep(n));
      clearMap(this.enemyMeshes, (n) => this.disposeEntityDeep(n));
      clearMap(this.summonMeshes, (n) => this.disposeEntityDeep(n));
      clearMap(this.projMeshes, (n) => this.disposeGroupDeep(n));
      clearMap(this.zoneMeshes, (n) => this.disposeGroupDeep(n));
      for (const mesh of this.mineMeshes.values()) {
        this.scene.remove(mesh);
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) mesh.material.dispose();
      }
      this.mineMeshes.clear();
      for (const mesh of this.runeMeshes.values()) {
        this.scene.remove(mesh);
        if (mesh.material) mesh.material.dispose();
      }
      this.runeMeshes.clear();
      this.beginFxFrame();
      this.endFxFrame();
      if (this.camLook) this.camLook.set(0, 0, 2);
      if (this.spellLight1) this.spellLight1.intensity = 0;
      if (this.spellLight2) this.spellLight2.intensity = 0;
    }

    syncHero(h, t) {
      if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y)) return;
      let obj = this.heroMeshes.get(h.id);
      if (!obj) { obj = this.createHeroMesh(h); this.heroMeshes.set(h.id, obj); }
      obj.group.visible = h.alive;
      if (!h.alive) return;

      const titanScale = (h.buffs.titanRage ? 1.38 : 1) * 1.24;
      const dt = obj.lastT !== undefined ? U.clamp(t - obj.lastT, 0.001, 0.06) : (1 / 60);
      obj.lastT = t;

      const rawDx = obj.prevX !== undefined ? h.x - obj.prevX : 0;
      const rawDy = obj.prevY !== undefined ? h.y - obj.prevY : 0;
      const rawStep = Math.hypot(rawDx, rawDy);
      obj.prevX = h.x; obj.prevY = h.y;

      // Guard blink/respawn teleports from spiking velocity/lean
      const rvx = rawStep > 120 ? 0 : rawDx / dt;
      const rvy = rawStep > 120 ? 0 : rawDy / dt;
      const vAlpha = 1 - Math.exp(-13 * dt);
      obj.vxSm = U.lerp(obj.vxSm || 0, rvx, vAlpha);
      obj.vySm = U.lerp(obj.vySm || 0, rvy, vAlpha);
      const spdSm = Math.hypot(obj.vxSm, obj.vySm);

      // Continuous eased moveBlend (0 idle -> 1 sprint): eliminates stiff start/stop snapping!
      const moveTarget = h.dash ? 1.0 : U.clamp((spdSm - 8) / 145, 0, 1);
      obj.moveBlend = U.lerp(obj.moveBlend || 0, moveTarget, 1 - Math.exp(-10 * dt));
      const mb = obj.moveBlend;

      // Smooth frame-rate-independent stride phase driven by real speed
      const strideHz = h.dash ? 17.5 : 6.4 + Math.min(8.2, spdSm * 0.032);
      obj.phase = (obj.phase || 0) + dt * strideHz * Math.max(0.08, mb);

      // Smooth shortest-angle facing interpolation (never snaps on quick turns!)
      if (obj.facingSm === undefined) obj.facingSm = h.facing;
      const fDelta = Math.atan2(Math.sin(h.facing - obj.facingSm), Math.cos(h.facing - obj.facingSm));
      obj.facingSm += fDelta * (1 - Math.exp(-16 * dt));

      // Local visual action triggers (punchy full-duration curves in BOTH solo & 20 Hz online!)
      const rawAtk = h.attackAnim || 0;
      const rawCast = h.castAnim || 0;
      const rawHit = h.hitFlash || 0;
      if (rawAtk > (obj.prevAtk || 0) + 0.12 || (rawAtk > 0.8 && (obj.atkVis || 0) < 0.25)) {
        obj.atkVis = 1.0;
        obj.atkCombo = obj.atkCombo ? 0 : 1; // Alternate hands for dual-blade/monk/heavy combos!
      }
      if (rawCast > (obj.prevCast || 0) + 0.12 || (rawCast > 0.8 && (obj.castVis || 0) < 0.25)) obj.castVis = 1.0;
      if (rawHit > (obj.prevHit || 0) + 0.12 || (rawHit > 0.8 && (obj.hitVis || 0) < 0.2)) obj.hitVis = 1.0;
      obj.prevAtk = rawAtk; obj.prevCast = rawCast; obj.prevHit = rawHit;
      const isBow = h.classId === "archer" || h.classId === "ranger";
      const isGun = h.classId === "sniper" || h.classId === "artillerist";
      const isDual = h.classId === "assassin" || h.classId === "monk";
      const isMelee = h.cls.rangeType === "melee";
      const isHeavyMelee = isMelee && !isDual;
      obj.atkVis = Math.max(0, (obj.atkVis || 0) - dt * (isDual ? 3.2 : isBow ? 2.4 : 2.75));
      obj.castVis = Math.max(0, (obj.castVis || 0) - dt * 1.95);
      obj.hitVis = Math.max(0, (obj.hitVis || 0) - dt * 4.2); // Calm brief flash only — ZERO shaking!
      const atkV = obj.atkVis;
      const castV = obj.castVis;
      const hitV = obj.hitVis;
      // 3-phase Attack curve: anticipation (-0.65) -> explosive strike (+1.35) -> cushioned settle (0)
      let atkSwing = 0;
      if (atkV > 0.72) {
        atkSwing = -0.65 * Math.sin(((1 - atkV) / 0.28) * Math.PI * 0.5);
      } else if (atkV > 0.35) {
        const p = (0.72 - atkV) / 0.37;
        atkSwing = U.lerp(-0.65, 1.35, 1 - Math.pow(1 - p, 2));
      } else if (atkV > 0) {
        const p = atkV / 0.35;
        atkSwing = 1.35 * p * p;
      }
      const castArc = castV > 0 ? Math.sin(castV * Math.PI) : 0;
      const fxX = WX(h.x), fxZ = WZ(h.y);
      const fCos = Math.cos(obj.facingSm), fSin = Math.sin(obj.facingSm);
      const weaponY = (isBow || isGun ? 3.95 : 4.15);

      obj.group.position.set(fxX, 0, fxZ);

      // Shared dramatic Spell Cast & Attack VFX (aligned at weapon/hand height — NEVER at the legs!)
      if (castV > 0.04) {
        const cCol = h.cls.color || "#80e0ff";
        const castDisc = new THREE.Mesh(
          this.shared.discGeo,
          new THREE.MeshBasicMaterial({
            map: this.shared.runeRingTex, color: cCol, transparent: true, opacity: castV * 0.9,
            blending: THREE.AdditiveBlending, depthWrite: false,
          })
        );
        const cr = (3.2 + (1 - castV) * 3.0) * titanScale;
        castDisc.scale.set(cr, 1, cr);
        castDisc.rotation.y = t * 5.2;
        castDisc.position.set(fxX, 0.28, fxZ);
        this.scene.add(castDisc);
        this.dynamicFx.push(castDisc);
        // Rising additive spell energy pillar wrapping the hero!
        const pillar = this.takeBeamMesh();
        pillar.material.color.set(h.cls.accent || cCol);
        pillar.material.opacity = castArc * 0.34;
        pillar.position.set(fxX, 4.2 * castArc + 1.2, fxZ);
        pillar.scale.set(2.45 * titanScale * (0.75 + (1 - castV) * 0.5), 9.5 * castArc, 2.45 * titanScale * (0.75 + (1 - castV) * 0.5));
        pillar.quaternion.identity();
        // Blazing hand/staff spell burst projecting forward at exact shoulder/staff height!
        this.addGlowSprite(fxX + fCos * 2.5 * titanScale, 4.2 + castArc * 1.1, fxZ + fSin * 2.5 * titanScale, (4.4 + castArc * 3.2) * titanScale, h.cls.accent || 0xffffff, castArc * 0.92);
        this.addGlowSprite(fxX, 3.9 + castArc * 1.0, fxZ, 5.8 * castArc * titanScale, cCol, castArc * 0.48);
      }
      if (!isMelee && atkV > 0.28 && atkV < 0.72) {
        // Crisp bow/rifle/staff discharge flare at exact weapon height!
        const shotF = Math.sin(((atkV - 0.28) / 0.44) * Math.PI);
        const mx = fxX + fCos * (isGun ? 3.8 : 2.9) * titanScale;
        const mz = fxZ + fSin * (isGun ? 3.8 : 2.9) * titanScale;
        this.addGlowSprite(mx, weaponY, mz, (isGun ? 3.8 : isBow ? 2.6 : 3.4) * shotF * titanScale, h.cls.accent || 0xffffff, shotF * 0.9);
        const sRing = this.takeRingMesh();
        sRing.material.color.set(h.cls.accent || 0xffffff);
        sRing.material.opacity = shotF * 0.68;
        sRing.position.set(mx, weaponY, mz);
        sRing.scale.set(0.75 + (1 - shotF) * 1.6, 0.75 + (1 - shotF) * 1.6, 0.75 + (1 - shotF) * 1.6);
      }
      if (isMelee && atkV > 0.24 && atkV < 0.76) {
        const slF = Math.sin(((atkV - 0.24) / 0.52) * Math.PI);
        const swingFlip = obj.atkCombo ? -1 : 1;
        const yaw = Math.atan2(fCos, fSin) - Math.PI * 0.42 + (1 - slF) * 0.35 * swingFlip;
        const arcGeo = new THREE.TorusGeometry(4.4 * titanScale, 0.36 * slF, 5, 18, Math.PI * 0.86);
        arcGeo.rotateX(Math.PI / 2);
        const arc = new THREE.Mesh(
          arcGeo,
          new THREE.MeshBasicMaterial({
            color: h.cls.accent, transparent: true, opacity: slF * 0.95,
            blending: THREE.AdditiveBlending, depthWrite: false,
          })
        );
        arc.userData.tempGeo = true;
        arc.position.set(fxX, 3.0, fxZ);
        arc.rotation.y = yaw;
        this.scene.add(arc);
        this.dynamicFx.push(arc);
        const innerGeo = new THREE.TorusGeometry(4.4 * titanScale, 0.14 * slF, 4, 18, Math.PI * 0.76);
        innerGeo.rotateX(Math.PI / 2);
        const inner = new THREE.Mesh(
          innerGeo,
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: slF, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        inner.userData.tempGeo = true;
        inner.position.set(fxX, 3.04, fxZ);
        inner.rotation.y = yaw + 0.08;
        this.scene.add(inner);
        this.dynamicFx.push(inner);
        this.addGlowSprite(fxX + fCos * 3.8 * titanScale, 3.1, fxZ + fSin * 3.8 * titanScale, 3.0 * slF * titanScale, h.cls.accent || 0xffffff, slF * 0.85);
      }

      // Subtle grounded dust/energy footstep puffs behind moving heroes (pooled sprites, zero GC!)
      if (!obj.trail) { obj.trail = []; obj.trailTimer = 0; }
      obj.trailTimer = (obj.trailTimer || 0) - dt;
      if (mb > 0.32 && obj.trailTimer <= 0) {
        obj.trailTimer = h.dash ? 0.035 : 0.085;
        if (obj.trail.length >= 6) obj.trail.shift();
        obj.trail.push({ x: fxX, z: fxZ, age: 0, maxAge: h.dash ? 0.28 : 0.38 });
      }
      for (let i = obj.trail.length - 1; i >= 0; i--) {
        const tr = obj.trail[i];
        tr.age += dt;
        if (tr.age >= tr.maxAge) { obj.trail.splice(i, 1); continue; }
        const lf = 1 - tr.age / tr.maxAge;
        this.addGlowSprite(tr.x, 0.35 + (1 - lf) * 0.45, tr.z, (1.1 + (1 - lf) * 1.65) * titanScale, h.dash ? h.cls.accent : "#d8e6c8", lf * (h.dash ? 0.65 : 0.28));
      }

      // Painted HD-3D Relief Sculpture — expressive Attack, Cast, Spin, Hit & Run animations!
      if (obj.isPaintedSprite) {
        const cosF = Math.cos(obj.facingSm);
        if (Math.abs(cosF) > 0.2) obj.faceDir = cosF >= 0 ? 1 : -1;
        // Rapid 3D spin during Whirlwind, otherwise smooth 3D turn (0 = right, PI = left)
        if (h.spinTimer > 0) {
          obj.turnAng = (obj.turnAng || 0) + dt * 16;
        } else {
          const turnTarget = obj.faceDir >= 0 ? 0 : Math.PI;
          const tCur = ((obj.turnAng || 0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          let tDelta = turnTarget - tCur;
          if (tDelta > Math.PI) tDelta -= Math.PI * 2;
          if (tDelta < -Math.PI) tDelta += Math.PI * 2;
          obj.turnAng = tCur + tDelta * (1 - Math.exp(-16 * dt));
        }
        obj.turnPivot.rotation.y = obj.turnAng;

        const breath = Math.sin(t * 2.8 + h.id) * (0.026 + 0.012 * (1 - mb));
        const strideArc = Math.abs(Math.sin(obj.phase));
        const hop = strideArc * 0.62 * mb + Math.abs(Math.sin(obj.turnAng)) * 0.2 + castArc * 1.75 + (atkSwing > 0 && isMelee ? atkSwing * 0.32 : 0);
        const atkStretch = isMelee ? atkSwing * 0.16 : -Math.max(0, atkSwing) * 0.09;
        const squash = Math.cos(obj.phase * 2) * 0.048 * mb;

        // Lunge forward cleanly on melee strike, gentle recoil on ranged shot — ZERO hit shaking/knockback!
        const lungeAmt = isMelee ? atkSwing * 1.55 : isBow ? -Math.max(0, atkSwing) * 0.22 : -Math.max(0, atkSwing) * 0.42;
        const lungeX = lungeAmt * fCos;
        const lungeZ = lungeAmt * fSin;

        // Calm smooth directional lean (zero trembling on hit!)
        const leanVx = U.clamp(obj.vxSm / 250, -1.0, 1.0);
        const leanVy = U.clamp(obj.vySm / 250, -1.0, 1.0);
        obj.leanGroup.position.set(lungeX, hop, lungeZ);
        obj.leanGroup.rotation.z = -leanVx * 0.16 * mb
          + Math.sin(t * 1.6 + h.id) * 0.025 * (1 - mb)
          - atkSwing * fCos * (isMelee ? 0.32 : isBow ? 0.08 : 0.13);
        obj.pitchGroup.rotation.x = -0.56
          + leanVy * 0.13 * mb
          + atkSwing * fSin * (isMelee ? 0.22 : 0.08)
          - castArc * 0.2;

        // Expressive squash & stretch on the whole 3D relief cluster!
        if (obj.modelCluster) {
          obj.modelCluster.scale.set(
            titanScale * (1 - breath * 0.45 - atkStretch * 0.5 - squash * 0.85 + castArc * 0.1),
            titanScale * (1 + breath + atkStretch + squash + castArc * 0.14),
            titanScale * (1 + breath * 0.35 + castArc * 0.22)
          );
        }

        // Organic cloth/hair/stride/attack/cast vertex deformation on BOTH front & back relief shells!
        if (obj.frontGeo && obj.backGeo && obj.frontBase && obj.backBase) {
          const sz = obj.spriteSize || 9.2;
          const windFreq = 3.2 + mb * 6.8 + castArc * 8;
          const windAmp = 0.09 + mb * 0.34 + castArc * 0.32;
          const turnSign = Math.cos(obj.turnAng) >= 0 ? 1 : -1;
          const deform = (geo, base) => {
            const posAttr = geo.attributes.position;
            const arr = posAttr.array;
            for (let i = 0; i < base.length; i += 3) {
              const bx = base[i];
              const by = base[i + 1];
              const bz = base[i + 2];
              const v = U.clamp(by / sz, 0, 1);
              const u = bx / (sz * 0.5);
              const torsoMask = Math.sin(v * Math.PI);
              const footStep = Math.sin(obj.phase) * mb * (1 - v) * (1 - v) * 0.42;
              const shoulderSway = Math.sin(obj.phase) * mb * torsoMask * 0.18;
              const clothMask = Math.max(0, 1 - Math.abs(v - 0.32) * 1.65) * 0.45 + Math.pow(Math.abs(u), 1.35) * 0.38;
              const windWave = Math.sin(t * windFreq - v * 4.4 + u * 1.6 + h.id) * windAmp * clothMask;
              const dragZ = U.clamp(-leanVy * 0.45, -0.38, 0.38) * v * mb;
              const atkShear = atkSwing * (v * v) * (isMelee ? 1.45 : -0.45) * fCos * turnSign;
              const castLiftEdge = castArc * Math.abs(u) * v * 0.45;
              const zWave = U.clamp(windWave + dragZ, -0.22, 0.22);
              arr[i] = bx * (1 + breath * torsoMask + castArc * 0.06 * v) + footStep + shoulderSway + atkShear;
              arr[i + 1] = by * (1 + breath * 0.45 * v) + castLiftEdge;
              arr[i + 2] = bz + zWave;
            }
            posAttr.needsUpdate = true;
          };
          deform(obj.frontGeo, obj.frontBase);
          deform(obj.backGeo, obj.backBase);
        }

        // Dynamic ground shadow & selection ring respond smoothly to leap/cast!
        if (obj.sh) {
          const shS = 2.55 * (1 - Math.min(0.36, hop * 0.15));
          obj.sh.scale.set(shS, 1, shS);
        }
        if (obj.selRing) {
          const sr = 2.7 + Math.sin(t * 3.2 + h.id) * 0.08 + mb * 0.14 + castArc * 0.5;
          obj.selRing.scale.set(sr, 1, sr);
        }

        // Lit color & emissive glow on hit / titan rage / cast / strike!
        const tintHex = hitV > 0.2 ? 0xff9e9e : h.buffs.titanRage ? 0xff8c7a : castV > 0.15 ? 0xdcf6ff : atkV > 0.45 ? 0xfff4d4 : 0xffffff;
        const emInt = hitV > 0.2 ? 1.05 : castV > 0.15 ? 0.88 : atkV > 0.45 ? 0.65 : 0.44;
        obj.spMat.color.setHex(tintHex);
        obj.spMat.emissiveIntensity = emInt;
        if (obj.backMat) {
          obj.backMat.color.setHex(tintHex);
          obj.backMat.emissiveIntensity = emInt;
        }

        // Orbiting class runes surge outward and accelerate dramatically during magic casts!
        obj.orbitGroup.rotation.y = t * (1.85 + castArc * 7.5 + (h.spinTimer > 0 ? 9 : 0));
        obj.orbitGroup.position.y = 2.8 + Math.sin(t * 2.5) * 0.28 + castArc * 1.65;
        obj.orbitGroup.scale.setScalar(1 + castArc * 0.52);
        if (obj.arrowPivot) obj.arrowPivot.rotation.y = Math.atan2(fCos, fSin);
        obj.aghRing.visible = (h.aghLevel || 0) > 0;
        if (obj.aghRing.visible) {
          obj.aghRing.material.color.setHex(h.aghLevel >= 3 ? 0xffdf66 : 0x52c8ff);
          obj.aghRing.rotation.y = -t * 1.2;
        }
        obj.shield.visible = h.shield > 0;
        if (obj.shield.visible) obj.shield.rotation.y = t * 1.4;
        obj.spinRing.visible = h.spinTimer > 0;
        if (obj.spinRing.visible) obj.spinRing.rotation.y = t * 14;
        obj.radRing.visible = h.stats.burnAura > 0;
        return;
      }

      obj.rig.scale.setScalar(titanScale);
      obj.rig.rotation.y = h.spinTimer > 0 ? t * 18 : Math.atan2(fCos, fSin);

      // Calm velocity-blended stance (NO hit shaking/jerking on damage!)
      const breath = Math.sin(t * 2.7 + h.id) * 0.03;
      const walkSwing = Math.sin(obj.phase) * 0.72 * mb;
      obj.rig.position.y = Math.abs(Math.sin(obj.phase)) * 0.3 * mb + castArc * 0.75;
      obj.rig.rotation.x = 0.16 * mb + (isMelee ? atkSwing * 0.18 : 0) - castArc * 0.14;

      // Archetype-specific Anatomical Limb Animations for ALL 20 Heroes!
      const comboSign = obj.atkCombo ? -1 : 1;
      if (obj.bowArrow) {
        const drawPhase = isBow && atkV > 0.38;
        obj.bowArrow.visible = drawPhase;
        if (drawPhase) {
          const pull = U.clamp((atkV - 0.38) / 0.62, 0, 1);
          obj.bowArrow.position.set(0, 0.06, -0.55 * Math.sin(pull * Math.PI * 0.6));
        }
      }

      if (isBow) {
        // Archer & Ranger: authentic bow stance! Left arm raises bow straight ahead; Right arm pulls bowstring back to cheek!
        const aimW = atkV > 0 ? 1.0 : U.lerp(0.55, 0.2, mb);
        const drawPull = atkV > 0.42 ? Math.sin(((1 - (atkV - 0.42) / 0.58)) * Math.PI * 0.5) : 0;
        const releaseSnap = atkV > 0 && atkV <= 0.42 ? (atkV / 0.42) : 0;
        if (obj.upper) {
          obj.upper.rotation.y = U.lerp(0.18, 0.52, aimW) + Math.sin(obj.phase) * 0.08 * mb;
          obj.upper.scale.y = 1 + breath;
        }
        if (obj.head) {
          obj.head.rotation.y = -U.lerp(0.18, 0.48, aimW);
          obj.head.rotation.x = castArc > 0.05 ? -0.26 * castArc : -0.05;
        }
        if (obj.armL) obj.armL.rotation.set(castArc > 0.05 ? -1.7 * castArc : -U.lerp(0.45, 1.38, aimW), 0.12 * aimW, 0);
        if (obj.elbowL) obj.elbowL.rotation.set(U.lerp(-0.25, -0.1, aimW), 0, 0);
        if (obj.armR) {
          if (castArc > 0.05) obj.armR.rotation.set(-1.75 * castArc, 0, 0);
          else obj.armR.rotation.set(-U.lerp(0.4, 1.25, aimW) + drawPull * 0.55 - releaseSnap * 0.18, -drawPull * 0.42, drawPull * 0.26);
        }
        if (obj.elbowR) obj.elbowR.rotation.set(-0.45 - drawPull * 1.15 + releaseSnap * 0.35, 0, 0);
        if (obj.wpPivot) obj.wpPivot.rotation.set(0, 0, 0);
      } else if (isGun) {
        // Sniper & Artillerist: two-handed braced aim + crisp horizontal/upward recoil kickback!
        const kick = atkV > 0.25 && atkV < 0.72 ? Math.sin(((atkV - 0.25) / 0.47) * Math.PI) : 0;
        if (obj.upper) {
          obj.upper.rotation.y = 0.22 + Math.sin(obj.phase) * 0.06 * mb;
          obj.upper.rotation.x = -kick * 0.14;
          obj.upper.scale.y = 1 + breath;
        }
        if (obj.head) obj.head.rotation.set(castArc > 0.05 ? -0.24 * castArc : -0.04, -0.2, 0);
        if (obj.armL) obj.armL.rotation.set(castArc > 0.05 ? -1.65 * castArc : -1.05 - kick * 0.28, 0.35, 0);
        if (obj.elbowL) obj.elbowL.rotation.set(-0.45, 0, 0);
        if (obj.armR) obj.armR.rotation.set(castArc > 0.05 ? -1.75 * castArc : -1.18 - kick * 0.38, -0.1, 0);
        if (obj.elbowR) obj.elbowR.rotation.set(-0.32 - kick * 0.25, 0, 0);
        if (obj.wpPivot) obj.wpPivot.rotation.set(-kick * 0.28, 0, 0);
      } else if (isDual) {
        // Assassin & Monk: fast alternating Left / Right combo strikes!
        const activeR = obj.atkCombo === 0;
        if (obj.upper) {
          obj.upper.rotation.y = atkSwing * 0.72 * comboSign + Math.sin(obj.phase) * 0.16 * mb;
          obj.upper.rotation.x = 0.1 * mb;
          obj.upper.scale.y = 1 + breath;
        }
        if (obj.head) obj.head.rotation.set(castArc > 0.05 ? -0.26 * castArc : -0.1 * mb, -atkSwing * 0.3 * comboSign, 0);
        if (obj.armL) {
          const strikeL = !activeR && atkV > 0 ? atkSwing : 0;
          obj.armL.rotation.set(castArc > 0.05 ? -1.65 * castArc : (!activeR && atkV > 0 ? -1.45 * Math.max(-0.4, strikeL) : U.lerp(-0.35, -walkSwing * 0.65, mb)), 0, !activeR && atkV > 0 ? strikeL * 0.32 : 0);
        }
        if (obj.armR) {
          const strikeR = activeR && atkV > 0 ? atkSwing : 0;
          obj.armR.rotation.set(castArc > 0.05 ? -1.8 * castArc : (activeR && atkV > 0 ? -1.45 * Math.max(-0.4, strikeR) : U.lerp(-0.35, walkSwing * 0.65, mb)), 0, activeR && atkV > 0 ? -strikeR * 0.32 : 0);
        }
        if (obj.elbowL) obj.elbowL.rotation.set(!activeR && atkV > 0 ? -0.15 : -0.45, 0, 0);
        if (obj.elbowR) obj.elbowR.rotation.set(activeR && atkV > 0 ? -0.15 : -0.45, 0, 0);
        if (obj.wpPivot) obj.wpPivot.rotation.set(activeR && atkV > 0 ? atkSwing * 0.78 : 0, 0, 0);
        if (obj.offPivot) obj.offPivot.rotation.set(!activeR && atkV > 0 ? atkSwing * 0.78 : 0, 0, 0);
      } else if (isHeavyMelee) {
        // Paladin, Barbarian, Templar, Viking: overhead cleave/slam + shield brace!
        if (obj.upper) {
          obj.upper.rotation.y = atkSwing * -0.78 * comboSign + Math.sin(obj.phase) * 0.14 * mb;
          obj.upper.rotation.x = 0.05 * mb;
          obj.upper.scale.y = 1 + breath;
        }
        if (obj.head) obj.head.rotation.set(castArc > 0.05 ? -0.3 * castArc : -0.08 * mb, 0, 0);
        if (obj.armL) obj.armL.rotation.set(castArc > 0.05 ? -1.65 * castArc : U.lerp(-0.52, -0.35 - walkSwing * 0.4, mb), 0.25, 0);
        if (obj.elbowL) obj.elbowL.rotation.set(-0.55, 0, 0);
        if (obj.armR) {
          if (castArc > 0.05) obj.armR.rotation.set(-1.9 * castArc, 0, 0);
          else if (atkV > 0) obj.armR.rotation.set(-1.15 - atkSwing * 0.72, -atkSwing * 0.38 * comboSign, atkSwing * 0.28 * comboSign);
          else obj.armR.rotation.set(U.lerp(-0.22, walkSwing * 0.52, mb), 0, 0);
        }
        if (obj.elbowR) obj.elbowR.rotation.set(atkV > 0 ? -0.25 : -0.32, 0, 0);
        if (obj.wpPivot) obj.wpPivot.rotation.set(atkV > 0 ? atkSwing * 0.92 : 0, 0, 0);
      } else {
        // All 10 Mages, Druids & Supports: staff held upright, thrusts forward on attack, both arms skyward on cast!
        const thrust = atkV > 0 ? Math.sin(atkV * Math.PI) : 0;
        if (obj.upper) {
          obj.upper.rotation.y = -thrust * 0.36 + Math.sin(obj.phase) * 0.1 * mb;
          obj.upper.rotation.x = thrust * 0.12;
          obj.upper.scale.y = 1 + breath + castArc * 0.06;
        }
        if (obj.head) obj.head.rotation.set(castArc > 0.05 ? -0.32 * castArc : (-0.08 * mb + Math.sin(t * 1.6) * 0.04 * (1 - mb)), 0, 0);
        if (obj.armL) obj.armL.rotation.set(castArc > 0.05 ? -1.78 * castArc : U.lerp(-0.24 + breath * 1.6, -walkSwing * 0.48, mb) - thrust * 0.55, 0, castArc * -0.2);
        if (obj.elbowL) obj.elbowL.rotation.set(U.lerp(-0.32, -0.45, mb), 0, 0);
        if (obj.armR) {
          if (castArc > 0.05) obj.armR.rotation.set(-1.95 * castArc, 0, castArc * 0.18);
          else if (atkV > 0) obj.armR.rotation.set(-0.68 - thrust * 0.92, 0, 0);
          else obj.armR.rotation.set(U.lerp(-0.38 - breath * 1.4, -0.22 + walkSwing * 0.35, mb), 0, 0);
        }
        if (obj.elbowR) obj.elbowR.rotation.set(atkV > 0 ? -0.18 : -0.42, 0, 0);
        if (obj.wpPivot) obj.wpPivot.rotation.set(thrust * 0.48 + castArc * 0.28, 0, 0);
      }

      if (obj.legL) obj.legL.rotation.x = walkSwing;
      if (obj.legR) obj.legR.rotation.x = -walkSwing;
      if (obj.kneeL) obj.kneeL.rotation.x = Math.max(0, -walkSwing * 0.92);
      if (obj.kneeR) obj.kneeR.rotation.x = Math.max(0, walkSwing * 0.92);

      if (obj.cape) obj.cape.rotation.x = U.lerp(0.14, 0.48, mb) + castArc * 0.52 + Math.sin(t * U.lerp(3.2, 9.2, mb)) * U.lerp(0.08, 0.14, mb);
      if (obj.extraOrb) {
        obj.extraOrb.rotation.y = t * (2.8 + castArc * 8);
        obj.extraOrb.rotation.x = t * (1.6 + castArc * 5);
      }
      if (obj.handOrb) {
        obj.handOrb.rotation.y = -t * 3.4;
        const hs = 0.85 + Math.sin(t * 5) * 0.22 + castArc * 0.65;
        obj.handOrb.scale.setScalar(hs);
      }
      if (obj.orbitGroup) {
        obj.orbitGroup.rotation.y = t * (1.65 + castArc * 7);
        obj.orbitGroup.position.y = 2.0 + Math.sin(t * 2.4) * 0.22 + castArc * 0.9;
      }

      if (h.classId === "stormlord") {
        // Subtle crackling ambient electric arcs orbiting Stormlord!
        const tick = Math.floor(t * 14);
        const a1 = tick * 1.9 + h.id;
        const vA = new THREE.Vector3(fxX + Math.cos(a1) * 2.3, 2.8, fxZ + Math.sin(a1) * 2.3);
        const vB = new THREE.Vector3(fxX + Math.cos(a1 + 2.4) * 2.3, 3.9, fxZ + Math.sin(a1 + 2.4) * 2.3);
        if (Math.sin(t * 9) > 0.1 || castV > 0.05) {
          this.drawVolumetricLightning(vA, vB, 0.11, 0x70e0ff, castV > 0.05 ? 0.92 : 0.45, tick, 0);
        }
      }

      obj.bodyMat.emissive.setHex(hitV > 0.25 ? 0x442020 : 0x000000);
      if (obj.aghRing) {
        obj.aghRing.visible = (h.aghLevel || 0) > 0;
        if (obj.aghRing.visible) {
          obj.aghRing.material.color.setHex(h.aghLevel >= 3 ? 0xffdf66 : 0x52c8ff);
          obj.aghRing.rotation.y = -t * 1.2;
        }
      }
      obj.shield.visible = h.shield > 0;
      if (obj.shield.visible) obj.shield.rotation.y = t * 1.4;
      obj.spinRing.visible = h.spinTimer > 0;
      if (obj.spinRing.visible) obj.spinRing.rotation.y = t * 14;
      obj.radRing.visible = h.stats.burnAura > 0;
    }

    // ==================== MODERN VFX HELPERS (Pooled Zero-GC Glow, Lightning, Safe Entity Dispose) ====================
    ensureFxPools() {
      if (this._fxPoolsReady) return;
      this._fxPoolsReady = true;
      this._fxSpritePool = []; this._fxSpriteUsed = 0;
      this._fxBeamPool = []; this._fxBeamUsed = 0;
      this._fxWavePool = []; this._fxWaveUsed = 0;
      this._fxRingPool = []; this._fxRingUsed = 0;
      this._tmpDir = new THREE.Vector3();
      this._tmpUp = new THREE.Vector3(0, 1, 0);
      this._sharedGeoSet = new Set();
      this._sharedMatSet = new Set();
      for (const v of Object.values(this.shared || {})) {
        if (v && v.isBufferGeometry) this._sharedGeoSet.add(v);
        if (v && v.isMaterial) this._sharedMatSet.add(v);
      }
    }

    beginFxFrame() {
      this.ensureFxPools();
      for (const m of this.dynamicFx) {
        this.scene.remove(m);
        if (m.userData && m.userData.tempGeo && m.geometry) m.geometry.dispose();
        if (m.material) m.material.dispose();
      }
      this.dynamicFx.length = 0;
      this._fxSpriteUsed = 0;
      this._fxBeamUsed = 0;
      this._fxWaveUsed = 0;
      this._fxRingUsed = 0;
    }

    endFxFrame() {
      for (let i = this._fxSpriteUsed; i < this._fxSpritePool.length; i++) this._fxSpritePool[i].visible = false;
      for (let i = this._fxBeamUsed; i < this._fxBeamPool.length; i++) this._fxBeamPool[i].visible = false;
      for (let i = this._fxWaveUsed; i < this._fxWavePool.length; i++) this._fxWavePool[i].visible = false;
      for (let i = this._fxRingUsed; i < this._fxRingPool.length; i++) this._fxRingPool[i].visible = false;
    }

    takeBeamMesh() {
      this.ensureFxPools();
      if (this._fxBeamUsed >= this._fxBeamPool.length) {
        const m = new THREE.Mesh(
          this.shared.unitCyl,
          new THREE.MeshBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 1,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })
        );
        this.scene.add(m);
        this._fxBeamPool.push(m);
      }
      const mesh = this._fxBeamPool[this._fxBeamUsed++];
      mesh.visible = true;
      return mesh;
    }

    takeWaveDisc() {
      this.ensureFxPools();
      if (this._fxWaveUsed >= this._fxWavePool.length) {
        const m = new THREE.Mesh(
          this.shared.discGeo,
          new THREE.MeshBasicMaterial({
            map: this.shared.waveRingTex, color: 0xffffff, transparent: true,
            opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false,
          })
        );
        this.scene.add(m);
        this._fxWavePool.push(m);
      }
      const mesh = this._fxWavePool[this._fxWaveUsed++];
      mesh.visible = true;
      return mesh;
    }

    takeRingMesh() {
      this.ensureFxPools();
      if (this._fxRingUsed >= this._fxRingPool.length) {
        const m = new THREE.Mesh(
          this.shared.ring,
          new THREE.MeshBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 1,
            blending: THREE.AdditiveBlending, depthWrite: false,
          })
        );
        this.scene.add(m);
        this._fxRingPool.push(m);
      }
      const mesh = this._fxRingPool[this._fxRingUsed++];
      mesh.visible = true;
      return mesh;
    }

    disposeEntityDeep(group) {
      this.ensureFxPools();
      const disposedGeo = new Set();
      const disposedMat = new Set();
      group.traverse((child) => {
        if (child.geometry && !this._sharedGeoSet.has(child.geometry) && !disposedGeo.has(child.geometry)) {
          disposedGeo.add(child.geometry);
          child.geometry.dispose();
        }
        const mats = Array.isArray(child.material) ? child.material : (child.material ? [child.material] : []);
        for (const mat of mats) {
          if (!this._sharedMatSet.has(mat) && !disposedMat.has(mat) && !(child.userData && child.userData.sharedMat)) {
            disposedMat.add(mat);
            mat.dispose();
          }
        }
      });
    }

    disposeGroupDeep(group) {
      group.traverse((child) => {
        if (child.userData && child.userData.tempGeo && child.geometry) child.geometry.dispose();
        if (child.material && !child.userData.sharedMat) child.material.dispose();
      });
    }

    addGlowSprite(x, y, z, size, color, opacity) {
      this.ensureFxPools();
      if (this._fxSpriteUsed >= this._fxSpritePool.length) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.shared.glowTex, color: 0xffffff, transparent: true, opacity: 1,
            blending: THREE.AdditiveBlending, depthWrite: false,
          })
        );
        this.scene.add(sp);
        this._fxSpritePool.push(sp);
      }
      const sp = this._fxSpritePool[this._fxSpriteUsed++];
      sp.visible = true;
      sp.material.color.set(color);
      sp.material.opacity = opacity;
      sp.position.set(x, y, z);
      sp.scale.set(size, size, 1);
      return sp;
    }

    addSegBeam(v1, v2, radius, color, opacity) {
      this.ensureFxPools();
      this._tmpDir.subVectors(v2, v1);
      const len = this._tmpDir.length();
      if (len < 0.05) return;
      const cyl = this.takeBeamMesh();
      cyl.material.color.set(color);
      cyl.material.opacity = opacity;
      cyl.position.addVectors(v1, v2).multiplyScalar(0.5);
      cyl.scale.set(radius, len, radius);
      this._tmpDir.divideScalar(len);
      cyl.quaternion.setFromUnitVectors(this._tmpUp, this._tmpDir);
    }

    drawVolumetricLightning(v1, v2, baseW, color, alpha, seed, forks = 2) {
      const rand = U.seeded(Math.floor(seed * 131 + 17));
      const len = v1.distanceTo(v2);
      const segs = U.clamp(Math.round(len / 4.2), 4, 9);
      const jitter = U.clamp(len * 0.085, 0.7, 2.8);
      const pts = [v1.clone()];
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        const p = new THREE.Vector3().lerpVectors(v1, v2, f);
        p.x += (rand() - 0.5) * jitter * 2;
        p.y += (rand() - 0.5) * jitter * 0.9;
        p.z += (rand() - 0.5) * jitter * 2;
        pts.push(p);
      }
      pts.push(v2.clone());

      for (let i = 0; i < pts.length - 1; i++) {
        // Outer electric halo + blazing pure-white inner filament!
        this.addSegBeam(pts[i], pts[i + 1], baseW * (0.8 + alpha * 0.5), color, alpha * 0.62);
        this.addSegBeam(pts[i], pts[i + 1], baseW * 0.34, 0xffffff, Math.min(1, alpha * 1.15));
      }
      // Side-branching electric forks
      for (let k = 0; k < forks; k++) {
        const startIdx = 1 + Math.floor(rand() * Math.max(1, pts.length - 2));
        const pA = pts[startIdx];
        const pM = new THREE.Vector3(
          pA.x + (rand() - 0.5) * jitter * 2.2,
          pA.y - (v1.y > v2.y + 8 ? 2.4 + rand() * 3.0 : (rand() - 0.5) * 1.8),
          pA.z + (rand() - 0.5) * jitter * 2.2
        );
        const pB = new THREE.Vector3(
          pM.x + (rand() - 0.5) * jitter * 1.8,
          pM.y - (v1.y > v2.y + 8 ? 2.0 + rand() * 2.5 : (rand() - 0.5) * 1.4),
          pM.z + (rand() - 0.5) * jitter * 1.8
        );
        this.addSegBeam(pA, pM, baseW * 0.42, color, alpha * 0.55);
        this.addSegBeam(pM, pB, baseW * 0.24, 0xe8fbff, alpha * 0.48);
      }
    }

    createProjVfx(p) {
      const g = new THREE.Group();
      const baseCol = p.color || "#9be8ff";
      const addMat = (col, op, tex = null) => new THREE.MeshBasicMaterial({
        color: col, map: tex, transparent: true, opacity: op,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const addTrailCone = (r, len, col, op) => {
        const tg = new THREE.ConeGeometry(r, len, 10, 1, true);
        tg.rotateX(-Math.PI / 2);
        tg.translate(0, 0, -len * 0.52);
        const m = new THREE.Mesh(tg, addMat(col, op, this.shared.streakTex));
        m.userData.tempGeo = true;
        return m;
      };
      const addFlatStreak = (w, len, col, op) => {
        const pg = new THREE.PlaneGeometry(w, len);
        pg.rotateX(-Math.PI / 2);
        pg.translate(0, 0, -len * 0.5);
        const m = new THREE.Mesh(pg, addMat(col, op, this.shared.streakTex));
        m.userData.tempGeo = true;
        return m;
      };

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.shared.glowTex, color: baseCol, transparent: true, opacity: 0.65,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      const coreR = p.r * S * 0.5 + 0.28;
      halo.scale.setScalar(coreR * 4.6);
      g.add(halo);

      let body = null;
      let spinner = null;
      if (p.kind === "arrow" || p.kind === "lance" || p.kind === "bullet") {
        const len = p.kind === "lance" ? 4.8 : p.kind === "bullet" ? 2.6 : 3.4;
        const grp = new THREE.Group();
        const tipGeo = new THREE.ConeGeometry(p.kind === "lance" ? 0.5 : 0.24, len * 0.5, 6);
        tipGeo.rotateX(Math.PI / 2);
        const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        tip.position.z = len * 0.25; tip.userData.tempGeo = true;
        grp.add(tip);
        if (p.kind === "lance") {
          const ringGeo = new THREE.TorusGeometry(0.82, 0.08, 5, 14);
          const rM = new THREE.Mesh(ringGeo, addMat(baseCol, 0.85));
          rM.position.z = -0.3; rM.userData.tempGeo = true;
          grp.add(rM);
          spinner = rM;
        }
        grp.add(addTrailCone(p.kind === "lance" ? 0.72 : 0.34, len * 1.9, baseCol, 0.72));
        grp.add(addFlatStreak(p.kind === "lance" ? 1.8 : 0.9, len * 2.5, baseCol, 0.62));
        body = grp; g.add(grp);
      } else if (p.kind === "hammer" || p.kind === "frost_axe") {
        body = new THREE.Group();
        const isAxe = p.kind === "frost_axe";
        const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.8, 6), this.shared.woodMat);
        hdl.userData.tempGeo = true; hdl.userData.sharedMat = true;
        body.add(hdl);
        if (isAxe) {
          const bGeo = new THREE.ConeGeometry(1.15, 2.0, 4);
          bGeo.rotateZ(Math.PI / 2); bGeo.scale(1, 0.32, 1.35);
          const blade1 = new THREE.Mesh(bGeo, new THREE.MeshStandardMaterial({ color: 0xc8f4ff, emissive: 0x45c4ff, emissiveIntensity: 1.1, metalness: 0.75, roughness: 0.2 }));
          blade1.position.set(0.65, 0.85, 0); blade1.userData.tempGeo = true;
          const blade2 = blade1.clone(); blade2.position.x = -0.65; blade2.rotation.z = Math.PI;
          body.add(blade1, blade2);
        } else {
          const hGeo = new THREE.CylinderGeometry(0.58, 0.58, 1.95, 6);
          hGeo.rotateZ(Math.PI / 2);
          const head = new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({ color: 0xffe48a, emissive: 0xd4961a, emissiveIntensity: 1.0, metalness: 0.78, roughness: 0.22 }));
          head.position.y = 1.05; head.userData.tempGeo = true;
          body.add(head);
        }
        const arcG = new THREE.TorusGeometry(1.65, 0.14, 5, 16, Math.PI * 1.4);
        arcG.rotateX(Math.PI / 2);
        const arc = new THREE.Mesh(arcG, addMat(baseCol, 0.78));
        arc.userData.tempGeo = true; g.add(arc);
        spinner = arc;
        g.add(body);
        g.add(addFlatStreak(1.6, 5.2, baseCol, 0.52));
        halo.scale.setScalar(5.0);
      } else if (p.kind === "holy_shield") {
        body = new THREE.Group();
        const shG = new THREE.CylinderGeometry(1.45, 0.85, 0.34, 6);
        const shM = new THREE.Mesh(shG, new THREE.MeshStandardMaterial({ color: 0xdcf0ff, emissive: 0x5ea2ff, emissiveIntensity: 1.0, metalness: 0.82, roughness: 0.2 }));
        shM.userData.tempGeo = true; body.add(shM);
        const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 1.8), new THREE.MeshBasicMaterial({ color: 0xffe87a }));
        cross1.userData.tempGeo = true;
        const cross2 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 0.32), new THREE.MeshBasicMaterial({ color: 0xffe87a }));
        cross2.userData.tempGeo = true;
        body.add(cross1, cross2);
        const rGeo = new THREE.TorusGeometry(1.8, 0.1, 5, 20); rGeo.rotateX(Math.PI / 2);
        const rM = new THREE.Mesh(rGeo, addMat(0xffe87a, 0.82)); rM.userData.tempGeo = true;
        g.add(body, rM, addFlatStreak(2.2, 5.5, baseCol, 0.55));
        spinner = rM;
        halo.scale.setScalar(5.2);
      } else if (p.kind === "fireball" || p.kind === "chaos_bolt" || p.kind === "mortar_shell") {
        // Sculpted comet projectile with spinning helical rings & roaring flame cone tail (zero plain ball!)
        const isChaos = p.kind === "chaos_bolt";
        const isMortar = p.kind === "mortar_shell";
        const grp = new THREE.Group();
        const coreGeo = isMortar ? new THREE.CylinderGeometry(coreR * 0.72, coreR * 0.85, coreR * 2.1, 8) : new THREE.OctahedronGeometry(coreR * 0.95, 1);
        if (isMortar) coreGeo.rotateX(Math.PI / 2);
        const coreMat = isMortar
          ? new THREE.MeshStandardMaterial({ color: 0x383c45, emissive: 0xff6a1a, emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.3 })
          : new THREE.MeshBasicMaterial({ color: isChaos ? 0xffd1f0 : 0xfff3b5 });
        const core = new THREE.Mesh(coreGeo, coreMat);
        core.userData.tempGeo = true; grp.add(core);

        const spinGrp = new THREE.Group();
        for (let i = 0; i < 2; i++) {
          const rg = new THREE.TorusGeometry(coreR * (1.35 + i * 0.32), 0.12, 5, 16);
          const rm = new THREE.Mesh(rg, addMat(baseCol, 0.82));
          rm.rotation.set(i === 0 ? Math.PI / 3 : -Math.PI / 3, i * 1.1, 0);
          rm.userData.tempGeo = true;
          spinGrp.add(rm);
        }
        grp.add(spinGrp);
        spinner = spinGrp;
        grp.add(addTrailCone(coreR * 1.25, coreR * 6.5, baseCol, 0.72));
        grp.add(addTrailCone(coreR * 0.65, coreR * 4.4, 0xffffff, 0.78));
        body = grp; g.add(grp);
        halo.scale.setScalar(coreR * 6.4);
      } else if (p.kind === "palm_wave" || p.kind === "music_wave" || p.kind === "leaf") {
        // Horizontal slicing glowing crescent blade / razor leaf!
        const grp = new THREE.Group();
        const isLeaf = p.kind === "leaf";
        const arcR = isLeaf ? 1.05 : 2.35;
        const arcGeo = new THREE.TorusGeometry(arcR, isLeaf ? 0.18 : 0.28, 5, 18, Math.PI * 0.82);
        arcGeo.rotateX(Math.PI / 2);
        arcGeo.rotateY(-Math.PI * 0.91);
        const arc = new THREE.Mesh(arcGeo, addMat(baseCol, 0.92));
        arc.userData.tempGeo = true;
        const coreArcG = new THREE.TorusGeometry(arcR, isLeaf ? 0.08 : 0.11, 4, 18, Math.PI * 0.72);
        coreArcG.rotateX(Math.PI / 2); coreArcG.rotateY(-Math.PI * 0.86);
        const coreArc = new THREE.Mesh(coreArcG, addMat(0xffffff, 0.95));
        coreArc.userData.tempGeo = true;
        grp.add(arc, coreArc, addFlatStreak(arcR * 1.8, isLeaf ? 3.2 : 5.4, baseCol, 0.56));
        body = grp; g.add(grp);
        halo.scale.setScalar(isLeaf ? 3.2 : 5.2);
      } else if (p.kind === "stone_spike" || p.kind === "frost") {
        // Faceted cluster of 3 crystalline icicle / granite spikes with rotating ring!
        const grp = new THREE.Group();
        const isIce = p.kind === "frost";
        const matC = new THREE.MeshStandardMaterial({
          color: isIce ? 0xd9f8ff : 0xb89b72,
          emissive: isIce ? 0x45c4ff : 0x7d5c28,
          emissiveIntensity: isIce ? 1.0 : 0.55,
          roughness: isIce ? 0.15 : 0.82,
        });
        const spG = new THREE.ConeGeometry(isIce ? 0.36 : 0.58, isIce ? 3.2 : 3.8, 5);
        spG.rotateX(Math.PI / 2);
        const mainSp = new THREE.Mesh(spG, matC); mainSp.userData.tempGeo = true;
        grp.add(mainSp);
        for (const ox of [-0.45, 0.45]) {
          const side = new THREE.Mesh(spG, matC);
          side.scale.set(0.58, 0.58, 0.72);
          side.position.set(ox, 0, -0.45);
          grp.add(side);
        }
        const rg = new THREE.TorusGeometry(0.85, 0.08, 4, 14);
        const rm = new THREE.Mesh(rg, addMat(baseCol, 0.8)); rm.userData.tempGeo = true;
        grp.add(rm, addTrailCone(0.6, 4.4, baseCol, 0.52));
        spinner = rm; body = grp; g.add(grp);
      } else if (p.kind === "dagger") {
        const grp = new THREE.Group();
        const geo = new THREE.ConeGeometry(0.32, 2.8, 4);
        geo.rotateX(Math.PI / 2);
        const blade = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe6ffd1 }));
        blade.userData.tempGeo = true;
        grp.add(blade, addFlatStreak(1.2, 4.2, baseCol, 0.65));
        body = grp; g.add(grp);
      } else {
        // Gyroscopic arcane core (bolt / orb / light_ray / fallback — zero plain balls!)
        const grp = new THREE.Group();
        const core = new THREE.Mesh(this.shared.oct, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        core.scale.set(coreR * 0.75, coreR * 0.75, coreR * 1.45);
        grp.add(core);
        const spinGrp = new THREE.Group();
        const r1 = new THREE.Mesh(new THREE.TorusGeometry(coreR * 1.35, 0.09, 5, 16), addMat(baseCol, 0.9));
        r1.userData.tempGeo = true;
        const r2 = new THREE.Mesh(new THREE.TorusGeometry(coreR * 1.05, 0.07, 4, 14), addMat(0xffffff, 0.85));
        r2.rotation.x = Math.PI / 2; r2.userData.tempGeo = true;
        spinGrp.add(r1, r2);
        grp.add(spinGrp, addTrailCone(coreR * 0.85, coreR * 5.8, baseCol, 0.65));
        spinner = spinGrp; body = grp; g.add(grp);
        halo.scale.setScalar(coreR * 5.2);
      }

      return { group: g, body, spinner, halo, kind: p.kind };
    }

    updateProjVfx(obj, p, t) {
      const py = (p.kind === "arrow" || p.kind === "lance" || p.kind === "bullet")
        ? 3.95
        : (p.kind === "hammer" || p.kind === "frost_axe" || p.kind === "mortar_shell")
          ? 4.35
          : 4.15;
      obj.group.position.set(WX(p.x), py, WZ(p.y));
      const ang = Math.atan2(p.vx, p.vy);
      obj.group.rotation.y = ang;
      if (p.kind === "hammer" || p.kind === "frost_axe") {
        obj.body.rotation.x = t * 18;
      } else if (p.kind === "holy_shield") {
        obj.body.rotation.y = t * 14;
      } else if (p.kind === "fireball" || p.kind === "chaos_bolt") {
        const s = 0.92 + Math.sin(t * 28 + p.x) * 0.14;
        obj.halo.scale.setScalar((p.r * S * 0.5 + 0.28) * 6.4 * s);
      } else if (p.kind === "leaf") {
        obj.body.rotation.z = Math.sin(t * 20) * 0.35;
      }
      if (obj.spinner) {
        obj.spinner.rotation.z = t * 16;
        obj.spinner.rotation.y = t * 10;
      }
    }

    createZoneVfx(z) {
      const g = new THREE.Group();
      const rad = (z.r || 150) * S;
      g.position.set(WX(z.x), 0, WZ(z.y));
      const addDisc = (tex, color, opacity, radiusScale = 1, y = 0.24) => {
        const m = new THREE.Mesh(
          this.shared.discGeo,
          new THREE.MeshBasicMaterial({
            map: tex, color, transparent: true, opacity,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })
        );
        m.scale.set(rad * radiusScale, 1, rad * radiusScale);
        m.position.y = y;
        g.add(m);
        return m;
      };
      const addRingBand = (rBot, rTop, h, color, opacity, tex = null) => {
        const geo = new THREE.CylinderGeometry(rTop, rBot, h, 28, 1, true);
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
          map: tex, color, transparent: true, opacity,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }));
        m.userData.tempGeo = true;
        g.add(m);
        return m;
      };

      const data = { group: g, kind: z.kind, rad, parts: {} };

      if (z.kind === "vortex") {
        // STORMLORD W: Magnetic Vortex — Swirling dual spirals, glowing core, rising cyclone rings & crackling arcs!
        data.parts.outerRune = addDisc(this.shared.runeRingTex, 0x4fc8ff, 0.9, 1.04, 0.24);
        data.parts.spiralA = addDisc(this.shared.vortexTex, 0x2ba8ff, 0.85, 0.98, 0.28);
        data.parts.spiralB = addDisc(this.shared.vortexTex, 0xd8f4ff, 0.65, 0.72, 0.34);
        data.parts.coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.shared.glowTex, color: 0x70e2ff, transparent: true, opacity: 0.92,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        data.parts.coreGlow.position.set(0, 2.2, 0);
        data.parts.coreGlow.scale.set(rad * 0.88, rad * 0.88, 1);
        g.add(data.parts.coreGlow);
        data.parts.coreOrb = new THREE.Mesh(
          this.shared.oct,
          new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending })
        );
        data.parts.coreOrb.position.y = 2.6;
        data.parts.coreOrb.scale.set(1.3, 2.1, 1.3);
        g.add(data.parts.coreOrb);
        // Rising energy funnel rings
        data.parts.rings = [];
        for (let i = 0; i < 4; i++) {
          const rm = new THREE.Mesh(
            this.shared.ring,
            new THREE.MeshBasicMaterial({
              color: i % 2 === 0 ? 0x58d0ff : 0xdbf4ff, transparent: true, opacity: 0.7,
              blending: THREE.AdditiveBlending, depthWrite: false,
            })
          );
          g.add(rm);
          data.parts.rings.push(rm);
        }
        // Subtle swirling plasma orbs pulled inward
        data.parts.orbs = [];
        for (let i = 0; i < 10; i++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.shared.glowTex, color: i % 2 === 0 ? 0x78e8ff : 0xffe885,
            transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
          }));
          sp.scale.set(2.0, 2.0, 1);
          g.add(sp);
          data.parts.orbs.push({ sp, seed: i * 0.628 });
        }
        // Ground electric vortex light
        const pl = new THREE.PointLight(0x45c4ff, 3.2, rad * 2.2, 1.3);
        pl.position.y = 4.2;
        g.add(pl);
        data.parts.light = pl;
      } else if (z.kind === "thunder_storm") {
        // STORMLORD R: Dark glowing overhead thunderclouds across the entire arena!
        g.position.set(0, 0, 0);
        data.parts.clouds = [];
        const r = U.seeded(808);
        for (let i = 0; i < 16; i++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.shared.cloudTex, color: i % 3 === 0 ? 0x4b74b8 : 0x1e2c4a,
            transparent: true, opacity: 0.62, depthWrite: false,
          }));
          const cx = (r() - 0.5) * 90;
          const cz = (r() - 0.5) * 58 - 4;
          sp.position.set(cx, 25 + r() * 8, cz);
          const sc = 26 + r() * 18;
          sp.scale.set(sc, sc * 0.65, 1);
          g.add(sp);
          data.parts.clouds.push({ sp, baseX: cx, baseOp: 0.45 + r() * 0.25, speed: (r() - 0.5) * 4 });
        }
      } else if (z.kind === "flame_pillar") {
        data.parts.sigil = addDisc(this.shared.runeRingTex, 0xff7722, 0.85, 1.0, 0.22);
        data.parts.lava = addDisc(this.shared.flameTex, 0xff4512, 0.88, 0.94, 0.27);
        data.parts.lava.visible = false;
        data.parts.colOuter = addRingBand(rad * 0.85, rad * 0.32, 22, 0xff5a18, 0.65, this.shared.flameTex);
        data.parts.colOuter.position.y = 11; data.parts.colOuter.visible = false;
        data.parts.colInner = addRingBand(rad * 0.48, rad * 0.14, 24, 0xfff099, 0.78);
        data.parts.colInner.position.y = 12; data.parts.colInner.visible = false;
      } else if (z.kind === "meteor_shower") {
        data.parts.sigil = addDisc(this.shared.crackTex, z.color || 0xff6b24, 0.92, 1.02, 0.24);
        data.parts.scorch = addDisc(this.shared.flameTex, z.color || 0xd63a14, 0.58, 0.92, 0.22);
        const pl = new THREE.PointLight(z.color || 0xff6622, 3.0, rad * 2.2, 1.3);
        pl.position.y = 5; g.add(pl); data.parts.light = pl;
      } else if (z.kind === "blizzard") {
        data.parts.mandala = addDisc(this.shared.frostTex, 0x8ce8ff, 0.92, 1.0, 0.26);
        data.parts.swirl = addDisc(this.shared.vortexTex, 0xdcf7ff, 0.55, 0.86, 0.32);
        data.parts.spikes = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const sg = new THREE.ConeGeometry(rad * 0.08, rad * 0.35, 5);
          const sm = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xd9f8ff, emissive: 0x3dbbff, emissiveIntensity: 0.95, roughness: 0.15 }));
          sm.userData.tempGeo = true;
          sm.position.set(Math.cos(a) * rad * 0.65, rad * 0.14, Math.sin(a) * rad * 0.65);
          sm.rotation.set((i % 2 === 0 ? 0.2 : -0.2), a, 0.18);
          g.add(sm); data.parts.spikes.push(sm);
        }
        data.parts.flakes = [];
        for (let i = 0; i < 14; i++) {
          const fg = new THREE.ConeGeometry(0.45, 2.5, 4);
          const fm = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
          fm.userData.tempGeo = true;
          fm.rotation.x = Math.PI;
          g.add(fm);
          data.parts.flakes.push({ sp: fm, seed: i * 1.37 });
        }
      } else if (z.kind === "holy_pillar") {
        const col = z.color || 0xffe47a;
        data.parts.sigil = addDisc(this.shared.crossSigilTex, col, 0.96, 1.05, 0.28);
        data.parts.outerBeam = addRingBand(rad * 0.65, rad * 0.44, 42, col, 0.58);
        data.parts.outerBeam.position.y = 21;
        data.parts.innerBeam = addRingBand(rad * 0.32, rad * 0.22, 44, 0xffffff, 0.9);
        data.parts.innerBeam.position.y = 22;
        data.parts.flare = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.shared.glowTex, color: col, transparent: true, opacity: 0.95,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        data.parts.flare.position.y = 1.8;
        data.parts.flare.scale.set(rad * 1.6, rad * 1.6, 1);
        g.add(data.parts.flare);
        const pl = new THREE.PointLight(col, 5.0, rad * 2.5, 1.2);
        pl.position.y = 6; g.add(pl); data.parts.light = pl;
      } else if (z.kind === "sanctuary") {
        // CLERIC R: Sacred Cathedral Sanctuary — cross sigil, 4 towering light pillars, rising golden halos!
        const col = z.color || 0xffe478;
        data.parts.sigil = addDisc(this.shared.crossSigilTex, col, 0.95, 1.05, 0.26);
        data.parts.rune = addDisc(this.shared.runeRingTex, 0xffffff, 0.72, 0.9, 0.3);
        data.parts.pillars = [];
        for (let i = 0; i < 4; i++) {
          const p = addRingBand(rad * 0.08, rad * 0.06, 26, col, 0.52);
          p.position.y = 13; g.add(p); data.parts.pillars.push(p);
        }
        data.parts.rings = [];
        for (let i = 0; i < 3; i++) {
          const rm = new THREE.Mesh(this.shared.ring, new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffffff : col, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
          g.add(rm); data.parts.rings.push(rm);
        }
        const pl = new THREE.PointLight(col, 3.8, rad * 2.4, 1.2);
        pl.position.y = 7; g.add(pl); data.parts.light = pl;
      } else if (z.kind === "symphony") {
        // BARD R: Harmonic Symphony Stage — pulsing music mandala, rising golden beat waves & orbiting prisms!
        const col = z.color || 0xff78dc;
        data.parts.sigil = addDisc(this.shared.musicTex, col, 0.95, 1.04, 0.26);
        data.parts.inner = addDisc(this.shared.runeRingTex, 0xffe07a, 0.78, 0.78, 0.3);
        data.parts.rings = [];
        for (let i = 0; i < 4; i++) {
          const rm = new THREE.Mesh(this.shared.ring, new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? col : 0xffe07a, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false }));
          g.add(rm); data.parts.rings.push(rm);
        }
        data.parts.notes = [];
        for (let i = 0; i < 6; i++) {
          const nm = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.2, 5, 12), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe07a : 0xff9ee0, blending: THREE.AdditiveBlending }));
          nm.userData.tempGeo = true; g.add(nm); data.parts.notes.push(nm);
        }
        const pl = new THREE.PointLight(col, 3.6, rad * 2.3, 1.2);
        pl.position.y = 5; g.add(pl); data.parts.light = pl;
      } else if (z.kind === "consecration") {
        // TEMPLAR W: Radiant sacred floor sigil + rising light waves!
        const col = z.color || 0xffe47a;
        data.parts.sigil = addDisc(this.shared.crossSigilTex, col, 0.92, 1.0, 0.26);
        data.parts.rune = addDisc(this.shared.runeRingTex, 0x8cc4ff, 0.72, 0.88, 0.3);
        data.parts.rings = [];
        for (let i = 0; i < 2; i++) {
          const rm = new THREE.Mesh(this.shared.ring, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
          g.add(rm); data.parts.rings.push(rm);
        }
      } else if (z.kind === "quake") {
        // GEOMANCER R: Earthquake fracture disc + 10 erupting 3D granite spikes!
        const col = z.color || 0xd9b87a;
        data.parts.crack = addDisc(this.shared.crackTex, col, 0.95, 1.05, 0.26);
        data.parts.rune = addDisc(this.shared.runeRingTex, 0xffaa33, 0.72, 0.95, 0.3);
        data.parts.spikes = [];
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const sg = new THREE.ConeGeometry(rad * 0.085, rad * 0.42, 5);
          const sm = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0x8a7252, emissive: 0xb57c24, emissiveIntensity: 0.55, roughness: 0.85 }));
          sm.userData.tempGeo = true;
          const dist = rad * (i % 2 === 0 ? 0.42 : 0.78);
          sm.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
          sm.rotation.set((i % 2 === 0 ? 0.18 : -0.18), a, 0.15);
          g.add(sm); data.parts.spikes.push({ sm, i });
        }
      } else if (z.kind === "starfall") {
        data.parts.sigil = addDisc(this.shared.frostTex, z.color || 0x9ef0ff, 0.82, 1.02, 0.24);
        data.parts.swirl = addDisc(this.shared.runeRingTex, z.color || 0xd8f6ff, 0.72, 0.82, 0.28);
      } else if (z.kind === "roots") {
        const col = z.color || 0x58e66e;
        data.parts.sigil = addDisc(this.shared.runeRingTex, col, 0.82, 1.0, 0.24);
        data.parts.vines = [];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const vGeo = z.shred
            ? new THREE.ConeGeometry(rad * 0.075, rad * 0.28, 5)
            : new THREE.TorusGeometry(rad * 0.28, 0.32, 5, 12, Math.PI * 0.9);
          const v = new THREE.Mesh(vGeo, new THREE.MeshStandardMaterial({ color: z.shred ? 0x8a7252 : 0x2a6620, emissive: z.shred ? 0x5e4218 : 0x0e330b, roughness: 0.85 }));
          v.userData.tempGeo = true;
          v.position.set(Math.cos(a) * rad * 0.55, z.shred ? rad * 0.12 : 0.2, Math.sin(a) * rad * 0.55);
          v.rotation.y = -a + Math.PI / 2;
          g.add(v);
          data.parts.vines.push(v);
        }
      } else if (z.kind === "nature_storm") {
        data.parts.spiralA = addDisc(this.shared.vortexTex, z.color || 0x54eb72, 0.85, 1.04, 0.26);
        data.parts.spiralB = addDisc(this.shared.runeRingTex, 0xdfff85, 0.78, 0.92, 0.32);
        data.parts.rings = [];
        for (let i = 0; i < 3; i++) {
          const rm = new THREE.Mesh(
            this.shared.ring,
            new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x6dff8c : 0xe4ff8c, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          g.add(rm);
          data.parts.rings.push(rm);
        }
      } else if (z.kind === "plague") {
        const col = z.color || 0x2dff9c;
        data.parts.miasma = addDisc(this.shared.flameTex, col, 0.76, 1.0, 0.25);
        data.parts.sigil = addDisc(this.shared.runeRingTex, col, 0.82, 0.96, 0.29);
        data.parts.wisps = [];
        for (let i = 0; i < 10; i++) {
          const wm = new THREE.Mesh(this.shared.oct, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending }));
          wm.scale.set(0.75, 1.35, 0.75);
          g.add(wm);
          data.parts.wisps.push({ sp: wm, seed: i * 1.1 });
        }
      } else if (z.kind === "boss_telegraph") {
        data.parts.border = addDisc(this.shared.runeRingTex, z.color || 0xff3b52, 0.95, 1.0, 0.24);
        data.parts.fill = addDisc(this.shared.glowTex, z.color || 0xff3b52, 0.55, 0.3, 0.28);
      } else {
        data.parts.sigil = addDisc(this.shared.runeRingTex, z.color || 0xffaa33, 0.8, 1.0, 0.24);
      }

      return data;
    }

    updateZoneVfx(obj, z, t) {
      const p = obj.parts;
      const rad = obj.rad;
      const fade = Math.min(1, z.dur / Math.min(0.65, z.maxDur * 0.35 + 0.01));

      if (obj.kind === "vortex") {
        p.outerRune.rotation.y = t * 1.3;
        p.outerRune.material.opacity = fade * (0.72 + Math.sin(t * 9) * 0.18);
        p.spiralA.rotation.y = t * 4.2;
        p.spiralA.material.opacity = fade * 0.88;
        p.spiralB.rotation.y = -t * 6.8;
        p.spiralB.material.opacity = fade * 0.65;
        p.coreOrb.rotation.y = t * 8;
        p.coreOrb.rotation.x = t * 5;
        const pulse = 1 + Math.sin(t * 16) * 0.22;
        p.coreGlow.scale.set(rad * 0.86 * pulse, rad * 0.86 * pulse, 1);
        p.coreGlow.material.opacity = fade * 0.92;
        p.light.intensity = fade * (2.6 + Math.sin(t * 22) * 0.9);
        p.rings.forEach((rm, idx) => {
          const cyc = ((t * 1.4 + idx * 0.25) % 1);
          const sc = rad * (1.0 - cyc * 0.72);
          rm.position.y = 0.35 + cyc * 7.2;
          rm.scale.set(sc, 0.65, sc);
          rm.material.opacity = fade * Math.sin(cyc * Math.PI) * 0.78;
        });
        p.orbs.forEach((o) => {
          const cyc = ((t * 0.9 + o.seed) % 1);
          const ang = o.seed * 6 + t * 5.2 + cyc * 3.5;
          const dist = rad * (1.0 - cyc * 0.85);
          o.sp.position.set(Math.cos(ang) * dist, 0.9 + cyc * 3.4, Math.sin(ang) * dist);
          o.sp.material.opacity = fade * Math.sin(cyc * Math.PI) * 0.95;
        });
        // Real crackling 3D electric arcs snapping from vortex rim into the center!
        if (fade > 0.15) {
          const vCenter = new THREE.Vector3(WX(z.x), 2.5, WZ(z.y));
          for (let a = 0; a < 3; a++) {
            const ang = Math.floor(t * 16) * 2.1 + a * 2.1;
            const vRim = new THREE.Vector3(
              WX(z.x) + Math.cos(ang) * rad * 0.92,
              0.9 + ((a * 1.7 + t * 5) % 2.4),
              WZ(z.y) + Math.sin(ang) * rad * 0.92
            );
            this.drawVolumetricLightning(vRim, vCenter, 0.18, a % 2 === 0 ? 0x62d8ff : 0xffffff, fade * 0.82, Math.floor(t * 20) + a * 11, 1);
          }
        }
      } else if (obj.kind === "thunder_storm") {
        const flash = Math.sin(t * 19) > 0.7 ? 0.25 : 0;
        p.clouds.forEach((c) => {
          c.sp.position.x = c.baseX + Math.sin(t * 0.4 + c.speed) * 4;
          c.sp.material.opacity = fade * (c.baseOp + flash * 0.4);
          if (flash > 0 && Math.abs(c.speed) > 1.0) c.sp.material.color.setHex(0x9be2ff);
          else c.sp.material.color.setHex(c.baseOp > 0.56 ? 0x263858 : 0x3b5b92);
        });
      } else if (obj.kind === "flame_pillar") {
        const erupted = z.delay <= 0;
        p.sigil.rotation.y = t * 2.8;
        p.sigil.material.opacity = fade * (erupted ? 0.7 : 0.95);
        p.lava.visible = erupted;
        p.colOuter.visible = erupted;
        p.colInner.visible = erupted;
        if (erupted) {
          p.lava.rotation.y = -t * 2.2;
          p.lava.material.opacity = fade * 0.82;
          const flick = 0.88 + Math.sin(t * 24) * 0.16;
          p.colOuter.scale.set(flick, Math.min(1, fade * 1.4), flick);
          p.colOuter.rotation.y = t * 5;
          p.colOuter.material.opacity = fade * 0.58;
          p.colInner.scale.set(flick * 0.95, Math.min(1, fade * 1.5), flick * 0.95);
          p.colInner.material.opacity = fade * 0.78;
        }
      } else if (obj.kind === "meteor_shower") {
        p.sigil.rotation.y = t * 1.2;
        p.sigil.material.opacity = fade * 0.9;
        p.scorch.rotation.y = -t * 0.8;
        p.scorch.material.opacity = fade * 0.55;
        if (p.light) p.light.intensity = fade * (2.6 + Math.sin(t * 14) * 0.8);
      } else if (obj.kind === "blizzard") {
        p.mandala.rotation.y = t * 1.1;
        p.mandala.material.opacity = fade * 0.85;
        p.swirl.rotation.y = -t * 3.8;
        p.swirl.material.opacity = fade * 0.58;
        if (p.spikes) {
          p.spikes.forEach((sm, i) => {
            const rise = Math.min(1, fade * 3);
            sm.scale.set(rise, rise * (0.9 + Math.sin(t * 5 + i) * 0.14), rise);
          });
        }
        p.flakes.forEach((f) => {
          const cyc = ((t * 1.5 + f.seed) % 1);
          const ang = f.seed * 4 + t * 2.8;
          const d = rad * (0.2 + (f.seed % 0.72));
          f.sp.position.set(Math.cos(ang) * d, 16 * (1 - cyc), Math.sin(ang) * d);
          f.sp.rotation.y = t * 6;
          f.sp.material.opacity = fade * Math.sin(cyc * Math.PI) * 0.9;
        });
      } else if (obj.kind === "holy_pillar") {
        const life = Math.max(0, z.dur / z.maxDur);
        p.sigil.rotation.y = t * 1.8;
        p.sigil.material.opacity = life * 0.95;
        p.outerBeam.scale.set(0.65 + (1 - life) * 0.55, 1, 0.65 + (1 - life) * 0.55);
        p.outerBeam.material.opacity = life * 0.62;
        p.innerBeam.material.opacity = life * 0.9;
        p.flare.scale.set(rad * (1.2 + (1 - life) * 0.8), rad * (1.2 + (1 - life) * 0.8), 1);
        p.flare.material.opacity = life * 0.92;
        p.light.intensity = life * 5.2;
      } else if (obj.kind === "sanctuary") {
        p.sigil.rotation.y = t * 0.7;
        p.sigil.material.opacity = fade * 0.92;
        p.rune.rotation.y = -t * 1.6;
        p.rune.material.opacity = fade * 0.7;
        p.pillars.forEach((pl, i) => {
          const a = (i / 4) * Math.PI * 2 + t * 0.85;
          pl.position.set(Math.cos(a) * rad * 0.76, 13, Math.sin(a) * rad * 0.76);
          pl.material.opacity = fade * (0.45 + Math.sin(t * 6 + i) * 0.12);
        });
        p.rings.forEach((rm, idx) => {
          const cyc = ((t * 0.95 + idx * 0.33) % 1);
          rm.position.y = 0.5 + cyc * 9.5;
          rm.scale.set(rad * (0.9 - cyc * 0.15), 0.7, rad * (0.9 - cyc * 0.15));
          rm.material.opacity = fade * Math.sin(cyc * Math.PI) * 0.76;
        });
        p.light.intensity = fade * 3.6;
      } else if (obj.kind === "symphony") {
        p.sigil.rotation.y = t * 1.3;
        p.sigil.material.opacity = fade * 0.9;
        p.inner.rotation.y = -t * 2.5;
        p.inner.material.opacity = fade * 0.75;
        p.rings.forEach((rm, idx) => {
          const cyc = ((t * 1.6 + idx * 0.25) % 1);
          rm.position.y = 0.4 + cyc * 5.5;
          rm.scale.set(rad * (0.35 + cyc * 0.75), 0.65, rad * (0.35 + cyc * 0.75));
          rm.material.opacity = fade * Math.sin(cyc * Math.PI) * 0.85;
        });
        p.notes.forEach((nm, i) => {
          const a = (i / 6) * Math.PI * 2 + t * 2.1;
          nm.position.set(Math.cos(a) * rad * 0.68, 2.2 + Math.sin(t * 6 + i) * 1.6, Math.sin(a) * rad * 0.68);
          nm.rotation.set(t * 3, a, t * 2);
        });
        p.light.intensity = fade * (3.2 + Math.sin(t * 12) * 0.8);
      } else if (obj.kind === "consecration") {
        p.sigil.rotation.y = t * 0.8;
        p.sigil.material.opacity = fade * 0.88;
        p.rune.rotation.y = -t * 1.5;
        p.rune.material.opacity = fade * 0.68;
        p.rings.forEach((rm, idx) => {
          const cyc = ((t * 1.2 + idx * 0.5) % 1);
          rm.position.y = 0.4 + cyc * 4.2;
          rm.scale.set(rad * (0.75 + cyc * 0.25), 0.6, rad * (0.75 + cyc * 0.25));
          rm.material.opacity = fade * Math.sin(cyc * Math.PI) * 0.72;
        });
      } else if (obj.kind === "quake") {
        p.crack.rotation.y = t * 0.2;
        p.crack.material.opacity = fade * 0.92;
        p.rune.rotation.y = -t * 1.1;
        p.rune.material.opacity = fade * 0.65;
        p.spikes.forEach(({ sm, i }) => {
          const pulse = Math.abs(Math.sin(t * 5.2 + i * 0.7));
          const h = Math.min(1, fade * 3) * (0.55 + pulse * 0.75);
          sm.scale.set(1, h, 1);
          sm.position.y = h * rad * 0.16;
        });
      } else if (obj.kind === "starfall") {
        p.sigil.rotation.y = t * 1.5;
        p.sigil.material.opacity = fade * 0.75;
        p.swirl.rotation.y = -t * 2.8;
        p.swirl.material.opacity = fade * 0.65;
      } else if (obj.kind === "roots") {
        p.sigil.rotation.y = t * 0.9;
        p.sigil.material.opacity = fade * 0.75;
        p.vines.forEach((v, i) => {
          const rise = Math.min(1, fade * 3.5);
          v.scale.set(rise, rise * (0.95 + Math.sin(t * 4 + i) * 0.08), rise);
        });
      } else if (obj.kind === "nature_storm") {
        p.spiralA.rotation.y = t * 3.6;
        p.spiralA.material.opacity = fade * 0.85;
        p.spiralB.rotation.y = -t * 4.8;
        p.spiralB.material.opacity = fade * 0.72;
        p.rings.forEach((rm, idx) => {
          const cyc = ((t * 1.15 + idx * 0.33) % 1);
          rm.position.y = 0.4 + cyc * 6.5;
          rm.scale.set(rad * (0.85 + cyc * 0.25), 0.6, rad * (0.85 + cyc * 0.25));
          rm.material.opacity = fade * Math.sin(cyc * Math.PI) * 0.72;
        });
      } else if (obj.kind === "plague") {
        p.miasma.rotation.y = t * 0.7;
        p.miasma.material.opacity = fade * 0.68;
        p.sigil.rotation.y = -t * 1.2;
        p.sigil.material.opacity = fade * 0.7;
        p.wisps.forEach((w) => {
          const cyc = ((t * 0.6 + w.seed) % 1);
          const ang = w.seed * 3 + t * 0.8;
          w.sp.position.set(Math.cos(ang) * rad * 0.62, 0.8 + cyc * 4.8, Math.sin(ang) * rad * 0.62);
          w.sp.material.opacity = fade * Math.sin(cyc * Math.PI) * 0.55;
        });
      } else if (obj.kind === "boss_telegraph") {
        const prog = 1 - z.dur / z.maxDur;
        p.border.rotation.y = t * 2.5;
        p.fill.scale.set(rad * (0.15 + prog * 0.85), 1, rad * (0.15 + prog * 0.85));
        p.fill.material.opacity = 0.25 + prog * 0.6;
      }
    }

    renderOverlay(game) {
      const ctx = this.octx;
      if (!ctx) return;
      ctx.clearRect(0, 0, this.cw, this.ch);

      // Click move marker
      if (game.moveMarker) {
        const mm = game.moveMarker;
        const p = this.projectToScreen(mm.x, mm.y, 0.2);
        const f = mm.t / 0.45;
        ctx.strokeStyle = U.hexAlpha(mm.color, f);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, (1 - f) * 26 + 8, ((1 - f) * 26 + 8) * 0.58, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // World signage (subtle Dota 2 style)
      ctx.font = "900 10px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(0,0,0,0.85)"; ctx.lineWidth = 3;
      if (game.gameMode === "survival" || game.gameMode === "boss_rush" || game.gameMode === "pvp") {
        for (const rs of U.SURVIVAL_WORLD.RUNE_SPOTS) {
          const rp = this.projectToScreen(rs.x, rs.y, 4.4);
          ctx.strokeText("RUNA", rp.x, rp.y);
          ctx.fillStyle = rs.color; ctx.fillText("RUNA", rp.x, rp.y);
        }
      } else {
        const shopPos = this.projectToScreen(268, 678, 7.6);
        ctx.strokeText("MERCADOR [B]", shopPos.x, shopPos.y);
        ctx.fillStyle = "#ffe6a6"; ctx.fillText("MERCADOR [B]", shopPos.x, shopPos.y);
      }

      // Projected Hero HP/MP bars, Player Nicknames & Co-op Fallen Ally Revive Circle!
      const heroList = game.getAllHeroes ? game.getAllHeroes() : [game.hero, game.ally].filter(Boolean);
      for (const h of heroList) {
        if (!h) continue;
        if (!h.alive) {
          if (game.isMultiplayer && game.gameMode !== "pvp" && !h.isAlly) {
            const rp = this.projectToScreen(h.deathX || h.x, h.deathY || h.y, 0.8);
            const prog = Math.min(1, (h.reviveProgress || 0) / 5);
            ctx.save();
            ctx.strokeStyle = prog > 0 ? "rgba(122, 255, 200, 0.9)" : "rgba(255, 112, 138, 0.82)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, 24, 0, Math.PI * 2);
            ctx.stroke();
            if (prog > 0) {
              ctx.strokeStyle = "#ffe47a";
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.arc(rp.x, rp.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
              ctx.stroke();
            }
            ctx.font = "900 10px 'Segoe UI', sans-serif";
            ctx.textAlign = "center";
            ctx.strokeStyle = "rgba(0,0,0,0.92)"; ctx.lineWidth = 3;
            const lbl = prog > 0
              ? `REVIVENDO ${Math.max(0, 5 - (h.reviveProgress || 0)).toFixed(1)}s`
              : `✚ ${h.name || "ALIADO"} (${Math.max(1, Math.ceil(h.respawnTimer || 0))}s)`;
            ctx.strokeText(lbl, rp.x, rp.y - 30);
            ctx.fillStyle = prog > 0 ? "#8affcc" : "#ff9eb0";
            ctx.fillText(lbl, rp.x, rp.y - 30);
            ctx.restore();
          }
          continue;
        }
        const titanS = h.buffs && h.buffs.titanRage ? 1.38 : 1;
        const barH = this.heroMode === "sprite"
          ? 10.6 * titanS
          : (h.classId === "druid" ? 9.6 : 8.2) * titanS;
        const barZOffset = this.heroMode === "sprite" ? -28 * titanS : 0;
        const p = this.projectToScreen(h.x, h.y + barZOffset, barH);
        const bw = 54;
        const by = p.y - 14;
        const isMe = h === game.hero;
        ctx.fillStyle = "#0b0f0c";
        ctx.fillRect(p.x - bw / 2 - 1, by - 1, bw + 2, 12);
        ctx.fillStyle = game.gameMode === "pvp"
          ? (h.team === 0 ? "#4da6ff" : "#ff5468")
          : (isMe ? "#44db5e" : "#46a6ff");
        ctx.fillRect(p.x - bw / 2, by, bw * Math.max(0, h.hp / h.stats.maxHp), 6);
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(p.x - bw / 2, by, bw * Math.max(0, h.hp / h.stats.maxHp), 2);
        ctx.fillStyle = "#3f9cff";
        ctx.fillRect(p.x - bw / 2, by + 7, bw * Math.max(0, h.mp / h.stats.maxMp), 3);
        if (game.isMultiplayer && h.name) {
          ctx.font = "900 10px 'Segoe UI', sans-serif";
          ctx.textAlign = "center";
          ctx.strokeStyle = "rgba(0,0,0,0.9)"; ctx.lineWidth = 3;
          ctx.strokeText(h.name, p.x, by - 6);
          ctx.fillStyle = isMe ? "#b8ff9e" : "#9ce0ff";
          ctx.fillText(h.name, p.x, by - 6);
        }
      }

      // Projected Enemy HP bars & Boss Names
      for (const e of game.enemies) {
        const p = this.projectToScreen(e.x, e.y, (e.r / 15) * (e.boss ? 5.1 : 4.2));
        const bw = e.boss ? 92 : Math.max(28, e.r * 1.9);
        const bh = e.boss ? 8 : 5;
        ctx.fillStyle = "#0c0e0c";
        ctx.fillRect(p.x - bw / 2 - 1, p.y - 1, bw + 2, bh + 2);
        ctx.fillStyle = e.boss ? "#ff4757" : e.armorShred > 0 ? "#ff9f43" : "#e84142";
        ctx.fillRect(p.x - bw / 2, p.y, bw * Math.max(0, e.hp / e.maxHp), bh);
        if (e.boss) {
          ctx.font = "900 12px 'Segoe UI', sans-serif";
          ctx.strokeStyle = "rgba(0,0,0,0.92)"; ctx.lineWidth = 3.5;
          ctx.strokeText(e.name, p.x, p.y - 10);
          ctx.fillStyle = "#fff0bf"; ctx.fillText(e.name, p.x, p.y - 10);
        }
      }

      // Projected Floating Combat Text
      ctx.textBaseline = "middle";
      for (const tx of game.texts) {
        const p = this.projectToScreen(tx.x, tx.y, 4.6 + (1 - tx.t / tx.maxT) * 3.5);
        ctx.globalAlpha = Math.min(1, tx.t / (tx.maxT * 0.45));
        ctx.font = `900 ${tx.size}px "Segoe UI", sans-serif`;
        ctx.strokeStyle = "rgba(0,0,0,0.9)"; ctx.lineWidth = 3.4;
        ctx.strokeText(tx.text, p.x, p.y);
        ctx.fillStyle = tx.color; ctx.fillText(tx.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
    }

    drawMinimap(game) {
      const m = this.mctx;
      if (!m) return;
      const mw = this.mini.width, mh = this.mini.height;
      const isSurv = game.gameMode === "survival" || game.gameMode === "boss_rush" || game.gameMode === "pvp";
      const world = isSurv ? U.SURVIVAL_WORLD : W;
      const ox = world.MIN_X || 0;
      const oy = world.MIN_Y || 0;
      const sx = mw / world.W, sy = mh / world.H;
      const mx = (x) => (x - ox) * sx;
      const my = (y) => (y - oy) * sy;

      m.fillStyle = "#142614"; m.fillRect(0, 0, mw, mh);
      m.fillStyle = isSurv ? "#2d4c2a" : "#365e2d";
      m.fillRect(mx(world.LEFT), my(world.TOP), (world.RIGHT - world.LEFT) * sx, (world.BOTTOM - world.TOP) * sy);
      if (isSurv) {
        m.strokeStyle = "rgba(155, 130, 88, 0.55)"; m.lineWidth = 2;
        m.beginPath();
        m.ellipse(mx(world.CENTER_X), my(world.CENTER_Y), 340 * sx, 290 * sy, 0, 0, Math.PI * 2);
        m.stroke();
        // Fixed Rune Altar markers
        for (const rs of world.RUNE_SPOTS) {
          m.strokeStyle = rs.color; m.lineWidth = 1.4;
          m.beginPath(); m.arc(mx(rs.x), my(rs.y), 4.5, 0, Math.PI * 2); m.stroke();
        }
      } else {
        m.strokeStyle = "#8a6d45"; m.lineWidth = 4; m.lineCap = "round"; m.lineJoin = "round";
        for (const pts of W.PATHS) {
          m.beginPath(); m.moveTo(mx(pts[0].x), my(pts[0].y));
          for (let i = 1; i < pts.length; i++) m.lineTo(mx(pts[i].x), my(pts[i].y));
          m.stroke();
        }
      }
      m.fillStyle = "#7a8072";
      for (const ob of world.OBSTACLES) { m.beginPath(); m.arc(mx(ob.x), my(ob.y), Math.max(2, ob.r * sx), 0, Math.PI * 2); m.fill(); }
      m.fillStyle = "#d95aff";
      for (const p of world.PORTALS) { m.beginPath(); m.arc(mx(p.x), my(p.y), isSurv ? 3.2 : 4.2, 0, Math.PI * 2); m.fill(); }
      if (!isSurv) {
        m.fillStyle = "#48d6f5";
        m.beginPath(); m.arc(mx(W.FOUNTAIN.x), my(W.FOUNTAIN.y), 5, 0, Math.PI * 2); m.fill();
      }
      for (const r of game.runes) { m.fillStyle = r.color; m.fillRect(mx(r.x) - 2.5, my(r.y) - 2.5, 5, 5); }
      for (const e of game.enemies) {
        m.fillStyle = e.boss ? "#ffe866" : "#ff4252";
        m.beginPath(); m.arc(mx(e.x), my(e.y), e.boss ? 4.2 : 2.1, 0, Math.PI * 2); m.fill();
      }
      const mmHeroes = game.getAllHeroes ? game.getAllHeroes() : [game.hero, game.ally].filter(Boolean);
      for (const hh of mmHeroes) {
        if (!hh || !hh.alive || hh === game.hero) continue;
        m.fillStyle = game.gameMode === "pvp" ? (hh.team === 0 ? "#4da6ff" : "#ff5468") : "#52b8ff";
        m.beginPath(); m.arc(mx(hh.x), my(hh.y), 3.4, 0, Math.PI * 2); m.fill();
      }
      if (game.hero && game.hero.alive) {
        m.fillStyle = "#fff59e"; m.strokeStyle = "#000"; m.lineWidth = 1.2;
        m.beginPath(); m.arc(mx(game.hero.x), my(game.hero.y), 4, 0, Math.PI * 2); m.fill(); m.stroke();
      }
    }
  }

  window.ENFOS.Renderer3D = Renderer3D;
})();
