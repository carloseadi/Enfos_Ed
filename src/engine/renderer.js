window.ENFOS = window.ENFOS || {};

(function () {
  const { U } = window.ENFOS;
  const W = U.WORLD;

  class Renderer {
    constructor(canvas, minimapCanvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.mini = minimapCanvas;
      this.mctx = minimapCanvas ? minimapCanvas.getContext("2d") : null;

      this.view = { scale: 1, ox: 0, oy: 0, cw: 1400, ch: 840 };
      this.terrain = document.createElement("canvas");
      this.terrain.width = W.W;
      this.terrain.height = W.H;

      // Ambient drifting pollen/fireflies (Radiant south) & embers (Dire north)
      const r = U.seeded(9123);
      this.motes = Array.from({ length: 48 }, () => ({
        x: W.LEFT + r() * (W.RIGHT - W.LEFT),
        y: W.TOP + r() * (W.BOTTOM - W.TOP),
        s: 0.4 + r() * 0.9,
        p: r() * Math.PI * 2,
        r: 1.5 + r() * 2.2,
      }));

      this.bakeTerrain();
    }

    resize() {
      const parent = this.canvas.parentElement;
      const cw = parent.clientWidth || 1280;
      const ch = parent.clientHeight || 600;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
      this.canvas.style.width = `${cw}px`;
      this.canvas.style.height = `${ch}px`;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scale = Math.min(cw / W.W, ch / W.H);
      this.view = {
        scale,
        ox: (cw - W.W * scale) / 2,
        oy: (ch - W.H * scale) / 2,
        cw,
        ch,
      };
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - this.view.ox) / this.view.scale,
        y: (sy - this.view.oy) / this.view.scale,
      };
    }

    // ==================== PRE-BAKED DOTA 2 / WC3 ENFO'S TERRAIN ====================
    bakeTerrain() {
      const c = this.terrain.getContext("2d");
      const rand = U.seeded(42077);

      // 1. Rich sunlit Radiant-to-Dire grassland gradient
      const bg = c.createLinearGradient(0, 0, 0, W.H);
      bg.addColorStop(0, "#272b1e");    // Dire-corrupted north ash-olive
      bg.addColorStop(0.22, "#324d29"); // Transitional moss
      bg.addColorStop(0.55, "#3f6933"); // Lush Dota 2 / WC3 meadow green
      bg.addColorStop(0.85, "#39612f"); // Radiant emerald
      bg.addColorStop(1, "#2a4923");
      c.fillStyle = bg;
      c.fillRect(0, 0, W.W, W.H);

      // 2. Painterly dappled grass blotches
      for (let i = 0; i < 440; i++) {
        const x = rand() * W.W;
        const y = rand() * W.H;
        const rx = 20 + rand() * 58;
        const ry = rx * (0.62 + rand() * 0.28);
        const northFade = U.clamp(y / 320, 0, 1);
        const col = rand() < 0.48
          ? `rgba(${Math.round(80 + northFade * 30)}, ${Math.round(120 + northFade * 30)}, ${Math.round(48 + northFade * 12)}, ${0.14 + rand() * 0.14})`
          : `rgba(26, 48, 22, ${0.12 + rand() * 0.14})`;
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        c.fill();
      }

      // 3. Corrupted Dire cracked soil around northern Spawn Portals
      for (const p of W.PORTALS) {
        const dg = c.createRadialGradient(p.x, p.y + 18, 22, p.x, p.y + 42, 235);
        dg.addColorStop(0, "rgba(68, 32, 36, 0.9)");
        dg.addColorStop(0.45, "rgba(58, 42, 34, 0.65)");
        dg.addColorStop(0.8, "rgba(44, 48, 30, 0.25)");
        dg.addColorStop(1, "rgba(44, 48, 30, 0)");
        c.fillStyle = dg;
        c.beginPath();
        c.ellipse(p.x, p.y + 42, 235, 165, 0, 0, Math.PI * 2);
        c.fill();
      }

      // 4. Grass blade tufts & tiny sunlit wildflowers
      for (let i = 0; i < 380; i++) {
        const gx = W.LEFT + 12 + rand() * (W.RIGHT - W.LEFT - 24);
        const gy = W.TOP + 90 + rand() * (W.BOTTOM - W.TOP - 110);
        c.strokeStyle = rand() < 0.5 ? "rgba(128, 178, 78, 0.36)" : "rgba(38, 72, 29, 0.42)";
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(gx, gy); c.lineTo(gx - 3, gy - 6);
        c.moveTo(gx + 2, gy); c.lineTo(gx + 4, gy - 7);
        c.stroke();
        if (rand() < 0.085 && gy > 290) {
          c.fillStyle = rand() < 0.6 ? "#f7eba6" : "#d9ecff";
          c.beginPath(); c.arc(gx + 1, gy - 4, 1.9, 0, Math.PI * 2); c.fill();
        }
      }

      // 5. Natural Packed-Dirt & Cobblestone Causeways (Dota 2 Enfo's lanes!)
      const drawLane = (pts, width, col) => {
        c.lineCap = "round";
        c.lineJoin = "round";
        c.strokeStyle = col;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
        c.stroke();
      };
      for (const pts of W.PATHS) drawLane(pts, 112, "rgba(42, 46, 26, 0.55)");
      for (const pts of W.PATHS) drawLane(pts, 94, "#665238");
      for (const pts of W.PATHS) drawLane(pts, 72, "#7f6845");
      for (const pts of W.PATHS) drawLane(pts, 40, "rgba(162, 136, 92, 0.44)");

      // Scattered pebbles & weathered paving stones along the dirt lanes
      for (let i = 0; i < 260; i++) {
        const pts = W.PATHS[Math.floor(rand() * W.PATHS.length)];
        const seg = Math.floor(rand() * (pts.length - 1));
        const t = rand();
        const px = U.lerp(pts[seg].x, pts[seg + 1].x, t) + (rand() - 0.5) * 70;
        const py = U.lerp(pts[seg].y, pts[seg + 1].y, t) + (rand() - 0.5) * 44;
        const pr = 3 + rand() * 8.5;
        c.fillStyle = rand() < 0.55
          ? `rgba(122, 120, 108, ${0.28 + rand() * 0.25})`
          : `rgba(82, 64, 42, ${0.32 + rand() * 0.2})`;
        c.beginPath();
        c.ellipse(px, py, pr, pr * 0.65, rand() * Math.PI, 0, Math.PI * 2);
        c.fill();
      }

      // 6. Central Sunken Stone Sanctuary Plaza (cracked mossy flagstones!)
      const cx = 700, cy = 468;
      c.fillStyle = "rgba(26, 36, 20, 0.56)";
      c.beginPath(); c.ellipse(cx, cy + 4, 152, 122, 0, 0, Math.PI * 2); c.fill();
      const cg = c.createRadialGradient(cx, cy - 10, 18, cx, cy, 146);
      cg.addColorStop(0, "#8d8e80");
      cg.addColorStop(0.65, "#6f7266");
      cg.addColorStop(1, "#4c5443");
      c.fillStyle = cg;
      c.beginPath(); c.ellipse(cx, cy, 142, 112, 0, 0, Math.PI * 2); c.fill();

      c.save();
      c.beginPath(); c.ellipse(cx, cy, 140, 110, 0, 0, Math.PI * 2); c.clip();
      for (let y = cy - 115; y < cy + 120; y += 26) {
        const off = (Math.floor(y / 26) % 2) * 18;
        for (let x = cx - 150; x < cx + 150; x += 34) {
          const tint = 98 + Math.floor(rand() * 24);
          c.fillStyle = `rgba(${tint},${tint + 2},${tint - 8},0.35)`;
          c.fillRect(x + off + 1, y + 1, 32, 24);
          c.strokeStyle = "rgba(42, 46, 36, 0.45)";
          c.lineWidth = 1.3;
          c.strokeRect(x + off, y, 34, 26);
        }
      }
      c.restore();

      c.strokeStyle = "rgba(235, 200, 112, 0.56)";
      c.lineWidth = 3;
      c.beginPath(); c.ellipse(cx, cy, 108, 84, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = "rgba(130, 218, 238, 0.4)";
      c.lineWidth = 2;
      c.beginPath(); c.ellipse(cx, cy, 78, 60, 0, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * 78, cy + Math.sin(a) * 60);
        c.lineTo(cx + Math.cos(a) * 108, cy + Math.sin(a) * 84);
        c.strokeStyle = "rgba(235, 200, 112, 0.45)";
        c.stroke();
      }

      // 7. Southern Radiant Fountain Terrace (stepped sandstone + bright spring!)
      const f = W.FOUNTAIN;
      c.fillStyle = "rgba(16, 32, 16, 0.48)";
      c.beginPath(); c.ellipse(f.x + 8, f.y + 12, f.r + 36, f.r * 0.85 + 24, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#8e8875";
      c.beginPath(); c.ellipse(f.x, f.y + 6, f.r + 28, f.r * 0.82 + 16, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#bfb089";
      c.lineWidth = 3;
      c.stroke();

      c.fillStyle = "#5c594e";
      c.beginPath(); c.arc(f.x, f.y + 4, f.r + 12, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#a8a18c";
      c.beginPath(); c.arc(f.x, f.y, f.r + 10, 0, Math.PI * 2); c.fill();
      const fg = c.createRadialGradient(f.x - 18, f.y - 18, 10, f.x, f.y, f.r);
      fg.addColorStop(0, "#85f4ff");
      fg.addColorStop(0.5, "#28a2d1");
      fg.addColorStop(1, "#0f4e6e");
      c.fillStyle = fg;
      c.beginPath(); c.arc(f.x, f.y, f.r - 1, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "rgba(255, 240, 175, 0.55)";
      c.lineWidth = 2;
      c.beginPath(); c.arc(f.x, f.y, 26, 0, Math.PI * 2); c.stroke();

      // 8. Sanctuary Gate Stone Terrace (bottom)
      c.fillStyle = "#5e6257";
      c.fillRect(W.GATE_X - W.GATE_HALF_W - 14, W.GATE_Y - 12, (W.GATE_HALF_W + 14) * 2, 48);
      c.fillStyle = "#7e8274";
      c.fillRect(W.GATE_X - W.GATE_HALF_W, W.GATE_Y - 10, W.GATE_HALF_W * 2, 36);
      c.strokeStyle = "#deb85c";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(W.GATE_X - W.GATE_HALF_W, W.GATE_Y - 4);
      c.lineTo(W.GATE_X + W.GATE_HALF_W, W.GATE_Y - 4);
      c.stroke();

      // 9. Merchant Stall (Shop) & Blacksmith Forge
      this.drawPropStall(c, 268, 678);
      this.drawPropForge(c, 1132, 678);

      // 10. 2.5D Extruded Rock Cliff Side Walls
      this.drawCliffWall(c, W.LEFT - 34, W.TOP - 16, 36, W.BOTTOM - W.TOP + 34, "left", rand);
      this.drawCliffWall(c, W.RIGHT - 2, W.TOP - 16, 36, W.BOTTOM - W.TOP + 34, "right", rand);
      // North retaining wall (dark volcanic Dire cliff!)
      c.fillStyle = "#2b2725";
      c.fillRect(W.LEFT - 36, W.TOP - 42, W.RIGHT - W.LEFT + 72, 46);
      c.fillStyle = "#4a423c";
      c.fillRect(W.LEFT - 36, W.TOP - 42, W.RIGHT - W.LEFT + 72, 18);
      for (let x = W.LEFT - 20; x < W.RIGHT + 20; x += 28) {
        c.fillStyle = rand() < 0.5 ? "#38322f" : "#544a43";
        c.fillRect(x, W.TOP - 24, 26, 22);
      }

      // Gate Pillar Posts (2.5D beveled towers)
      for (const px of [W.GATE_X - W.GATE_HALF_W, W.GATE_X + W.GATE_HALF_W]) {
        c.fillStyle = "rgba(0,0,0,0.42)";
        c.fillRect(px - 16, W.GATE_Y - 22, 46, 56);
        c.fillStyle = "#4f544e";
        c.fillRect(px - 20, W.GATE_Y - 12, 40, 38);
        c.fillStyle = "#8f9284";
        c.fillRect(px - 22, W.GATE_Y - 30, 44, 22);
        c.strokeStyle = "#deb658";
        c.lineWidth = 2;
        c.strokeRect(px - 22, W.GATE_Y - 30, 44, 22);
        c.fillStyle = "#62f5a6";
        c.beginPath(); c.arc(px, W.GATE_Y - 19, 6, 0, Math.PI * 2); c.fill();
      }

      // 11. 2.5D Central Monolith / Ruin Obelisk & Brazier Pillars
      for (const ob of W.OBSTACLES) {
        c.fillStyle = "rgba(18, 28, 14, 0.46)";
        c.beginPath();
        c.ellipse(ob.x + 16, ob.y + 16, ob.r + 10, ob.r * 0.78, 0.25, 0, Math.PI * 2);
        c.fill();

        if (ob.kind === "monolith") {
          c.fillStyle = "#4d593e";
          c.beginPath(); c.ellipse(ob.x, ob.y + 8, ob.r + 6, ob.r * 0.85, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#525852";
          c.beginPath(); c.ellipse(ob.x, ob.y + 4, ob.r - 2, ob.r * 0.78, 0, 0, Math.PI * 2); c.fill();
          const mg = c.createRadialGradient(ob.x - 10, ob.y - 16, 6, ob.x, ob.y - 8, ob.r);
          mg.addColorStop(0, "#a4ab9d");
          mg.addColorStop(1, "#697065");
          c.fillStyle = mg;
          c.beginPath(); c.ellipse(ob.x, ob.y - 10, ob.r - 4, ob.r * 0.68, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = "#cbc3a7";
          c.lineWidth = 2.5;
          c.stroke();

          // Tall carved ancient rune spire
          c.fillStyle = "#3e484a";
          c.beginPath();
          c.moveTo(ob.x - 16, ob.y - 4);
          c.lineTo(ob.x - 10, ob.y - 46);
          c.lineTo(ob.x, ob.y - 58);
          c.lineTo(ob.x + 10, ob.y - 46);
          c.lineTo(ob.x + 16, ob.y - 4);
          c.closePath(); c.fill();
          c.fillStyle = "#7e8a8c";
          c.beginPath();
          c.moveTo(ob.x - 10, ob.y - 46);
          c.lineTo(ob.x, ob.y - 58);
          c.lineTo(ob.x, ob.y - 4);
          c.lineTo(ob.x - 16, ob.y - 4);
          c.closePath(); c.fill();
          c.fillStyle = "#5ee0ff";
          c.beginPath();
          c.moveTo(ob.x, ob.y - 40);
          c.lineTo(ob.x + 7, ob.y - 26);
          c.lineTo(ob.x, ob.y - 14);
          c.lineTo(ob.x - 7, ob.y - 26);
          c.closePath(); c.fill();
        } else {
          c.fillStyle = "#4d5049";
          c.beginPath(); c.ellipse(ob.x, ob.y + 6, ob.r, ob.r * 0.8, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#838679";
          c.beginPath(); c.ellipse(ob.x, ob.y - 6, ob.r - 2, ob.r * 0.72, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = "#d4a954";
          c.lineWidth = 2.6;
          c.stroke();
          c.fillStyle = "#2b160d";
          c.beginPath(); c.ellipse(ob.x, ob.y - 7, ob.r - 10, (ob.r - 10) * 0.68, 0, 0, Math.PI * 2); c.fill();
        }
      }

      // 12. Bushes & mossy boulders lining inner edges
      for (let i = 0; i < 34; i++) {
        const left = i % 2 === 0;
        const bx = left ? W.LEFT + 14 + rand() * 34 : W.RIGHT - 14 - rand() * 34;
        const by = W.TOP + 60 + rand() * (W.BOTTOM - W.TOP - 140);
        if (by > 610 && (bx < 340 || bx > 1060)) continue;
        if (rand() < 0.54) {
          c.fillStyle = "rgba(18, 30, 14, 0.36)";
          c.beginPath(); c.arc(bx + 4, by + 4, 15, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#265222";
          c.beginPath(); c.arc(bx, by, 13, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#408033";
          c.beginPath(); c.arc(bx - 3, by - 3, 9, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#66ad47";
          c.beginPath(); c.arc(bx - 5, by - 5, 4.5, 0, Math.PI * 2); c.fill();
        } else {
          c.fillStyle = "rgba(18, 28, 14, 0.36)";
          c.beginPath(); c.ellipse(bx + 3, by + 4, 12, 8, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#5e635a";
          c.beginPath(); c.ellipse(bx, by, 11, 8, 0.2, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#8d9486";
          c.beginPath(); c.ellipse(bx - 2, by - 2, 7, 4.5, 0.2, 0, Math.PI * 2); c.fill();
        }
      }

      // 13. Dense Layered Pine & Oak Forest flanking the arena
      const drawTree = (tx, ty, tr, pine) => {
        c.fillStyle = "rgba(10, 20, 10, 0.46)";
        c.beginPath();
        c.ellipse(tx + 12, ty + 14, tr * 1.02, tr * 0.76, 0, 0, Math.PI * 2);
        c.fill();
        if (pine) {
          const tiers = [
            { r: tr, col: "#19381d", ox: 0, oy: 0 },
            { r: tr * 0.76, col: "#265428", ox: -2, oy: -6 },
            { r: tr * 0.52, col: "#397836", ox: -4, oy: -12 },
            { r: tr * 0.28, col: "#5ca64b", ox: -6, oy: -17 },
          ];
          for (const t of tiers) {
            c.fillStyle = t.col;
            c.beginPath();
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * Math.PI * 2 + (tx % 1);
              const rad = k % 2 === 0 ? t.r : t.r * 0.64;
              const px = tx + t.ox + Math.cos(a) * rad;
              const py = ty + t.oy + Math.sin(a) * rad * 0.85;
              if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
            }
            c.closePath(); c.fill();
          }
        } else {
          c.fillStyle = "#244f21";
          c.beginPath(); c.arc(tx, ty, tr, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#3a752f";
          c.beginPath(); c.arc(tx - tr * 0.16, ty - tr * 0.18, tr * 0.76, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#5fa342";
          c.beginPath(); c.arc(tx - tr * 0.28, ty - tr * 0.3, tr * 0.45, 0, Math.PI * 2); c.fill();
          c.fillStyle = "#88c75a";
          c.beginPath(); c.arc(tx - tr * 0.32, ty - tr * 0.36, tr * 0.22, 0, Math.PI * 2); c.fill();
        }
      };

      const trees = [];
      for (let y = 18; y < W.H - 8; y += 52) {
        trees.push([28 + rand() * 44, y + rand() * 16, 36 + rand() * 14, rand() < 0.62]);
        trees.push([105 + rand() * 32, y + 20 + rand() * 14, 30 + rand() * 12, rand() < 0.55]);
        trees.push([W.RIGHT + 54 + rand() * 28, y + rand() * 16, 30 + rand() * 12, rand() < 0.58]);
        trees.push([W.RIGHT + 118 + rand() * 52, y + 18 + rand() * 14, 38 + rand() * 14, rand() < 0.65]);
      }
      trees.sort((a, b) => a[1] - b[1]);
      for (const [tx, ty, tr, pine] of trees) drawTree(tx, ty, tr, pine);

      const vig = c.createRadialGradient(W.W / 2, W.H * 0.54, 420, W.W / 2, W.H / 2, 820);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(8, 16, 8, 0.46)");
      c.fillStyle = vig;
      c.fillRect(0, 0, W.W, W.H);
    }

    drawCliffWall(c, x, y, w, h, side, rand) {
      c.fillStyle = "rgba(14, 24, 10, 0.42)";
      c.fillRect(side === "left" ? x + w - 4 : x - 12, y, 18, h);
      c.fillStyle = "#484e43";
      c.fillRect(x, y, w, h);
      for (let sy = y; sy < y + h; sy += 26) {
        c.fillStyle = rand() < 0.5 ? "#5a6154" : "#6d7262";
        c.fillRect(x + 2, sy + 1, w - 4, 24);
        c.fillStyle = "#3a4036";
        c.fillRect(x + (side === "left" ? w - 8 : 0), sy + 1, 8, 24);
      }
      c.fillStyle = "#417335";
      c.fillRect(side === "left" ? x : x + 8, y, w - 8, h);
      c.strokeStyle = "#949c85";
      c.lineWidth = 2;
      c.beginPath();
      const edgeX = side === "left" ? x + w : x;
      c.moveTo(edgeX, y);
      c.lineTo(edgeX, y + h);
      c.stroke();
    }

    drawPropStall(c, x, y) {
      c.save();
      c.fillStyle = "rgba(16, 26, 12, 0.42)";
      c.fillRect(x - 48, y - 16, 104, 54);
      c.fillStyle = "#6e4b2a";
      c.fillRect(x - 48, y - 20, 96, 44);
      c.strokeStyle = "#452d17";
      c.lineWidth = 2;
      c.strokeRect(x - 48, y - 20, 96, 44);
      c.fillStyle = "#a32e26";
      c.beginPath(); c.roundRect(x - 52, y - 34, 104, 24, 5); c.fill();
      c.fillStyle = "#ebd5a6";
      for (let i = -40; i <= 32; i += 22) c.fillRect(x + i, y - 34, 10, 24);
      c.strokeStyle = "#591814";
      c.lineWidth = 2;
      c.strokeRect(x - 52, y - 34, 104, 24);
      c.fillStyle = "#8c5c2e";
      c.fillRect(x - 36, y + 4, 16, 14);
      c.fillStyle = "#ffd65c";
      c.beginPath(); c.arc(x + 26, y + 8, 6, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#fff0bf";
      c.font = "900 10px 'Segoe UI', sans-serif";
      c.textAlign = "center";
      c.strokeStyle = "rgba(0,0,0,0.85)";
      c.lineWidth = 3;
      c.strokeText("MERCADOR [B]", x, y + 36);
      c.fillText("MERCADOR [B]", x, y + 36);
      c.restore();
    }

    drawPropForge(c, x, y) {
      c.save();
      c.fillStyle = "rgba(16, 26, 12, 0.42)";
      c.fillRect(x - 46, y - 16, 100, 52);
      c.fillStyle = "#525750";
      c.fillRect(x - 46, y - 20, 92, 44);
      c.strokeStyle = "#363b35";
      c.lineWidth = 2;
      c.strokeRect(x - 46, y - 20, 92, 44);
      const fg = c.createRadialGradient(x - 16, y - 4, 4, x - 16, y - 4, 24);
      fg.addColorStop(0, "#ffe47a");
      fg.addColorStop(0.55, "#ff6e24");
      fg.addColorStop(1, "rgba(255, 80, 20, 0)");
      c.fillStyle = fg;
      c.beginPath(); c.arc(x - 16, y - 4, 24, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#2d323a";
      c.fillRect(x + 12, y - 10, 22, 11);
      c.fillStyle = "#9aa4b2";
      c.fillRect(x + 10, y - 13, 26, 5);
      c.fillStyle = "#ffe6a8";
      c.font = "900 10px 'Segoe UI', sans-serif";
      c.textAlign = "center";
      c.strokeStyle = "rgba(0,0,0,0.85)";
      c.lineWidth = 3;
      c.strokeText("FORJA", x, y + 36);
      c.fillText("FORJA", x, y + 36);
      c.restore();
    }

    // ==================== MAIN RENDER FRAME ====================
    render(game) {
      const ctx = this.ctx;
      const { cw, ch, scale, ox, oy } = this.view;

      ctx.fillStyle = "#162614";
      ctx.fillRect(0, 0, cw, ch);

      ctx.save();
      const sx = game.shake > 0 ? U.rand(-game.shake, game.shake) : 0;
      const sy = game.shake > 0 ? U.rand(-game.shake, game.shake) : 0;
      ctx.translate(ox + sx, oy + sy);
      ctx.scale(scale, scale);

      ctx.drawImage(this.terrain, 0, 0);
      this.drawAnimatedWorld(ctx, game);

      for (const d of game.decals) {
        const a = Math.min(1, d.t / 2.5) * 0.48;
        ctx.save();
        ctx.globalAlpha = a;
        if (d.kind === "crack") {
          ctx.strokeStyle = "#1a120a";
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + (d.x % 1);
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x + Math.cos(ang) * d.r, d.y + Math.sin(ang) * d.r);
          }
          ctx.stroke();
        } else {
          ctx.fillStyle = d.color || "#2a1612";
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, d.r, d.r * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      this.drawZones(ctx, game);
      this.drawMines(ctx, game);
      this.drawRunes(ctx, game);

      if (game.pendingSkill !== null && game.hero && game.hero.alive) {
        const ab = game.hero.cls.abilities[game.pendingSkill];
        if (ab) {
          ctx.save();
          if (ab.range) {
            ctx.strokeStyle = "rgba(180, 232, 255, 0.55)";
            ctx.lineWidth = 2.2;
            ctx.setLineDash([8, 6]);
            ctx.beginPath(); ctx.arc(game.hero.x, game.hero.y, ab.range, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
          }
          const rPreview = ab.radius || 55;
          ctx.fillStyle = "rgba(110, 205, 255, 0.22)";
          ctx.strokeStyle = "rgba(190, 240, 255, 0.92)";
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(game.mouseWorld.x, game.mouseWorld.y, rPreview, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
      if (game.moveMarker) {
        const mm = game.moveMarker;
        const p = mm.t / 0.45;
        ctx.strokeStyle = U.hexAlpha(mm.color, p);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(mm.x, mm.y, (1 - p) * 28 + 6, ((1 - p) * 28 + 6) * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const list = [];
      for (const e of game.enemies) list.push({ y: e.y, kind: "enemy", obj: e });
      for (const s of game.summons) list.push({ y: s.y, kind: "summon", obj: s });
      if (game.ally && game.ally.alive) list.push({ y: game.ally.y, kind: "hero", obj: game.ally });
      if (game.hero && game.hero.alive) list.push({ y: game.hero.y, kind: "hero", obj: game.hero });
      list.sort((a, b) => a.y - b.y);

      for (const item of list) {
        if (item.kind === "enemy") this.drawEnemy(ctx, item.obj, game.time);
        else if (item.kind === "summon") this.drawSummon(ctx, item.obj, game.time);
        else this.drawHero(ctx, item.obj, game.time);
      }

      this.drawProjectiles(ctx, game);
      this.drawBeams(ctx, game);
      for (const rg of game.rings) {
        const a = Math.max(0, rg.t / rg.maxT);
        ctx.save();
        ctx.strokeStyle = U.hexAlpha(rg.color, a * 0.92);
        ctx.lineWidth = 4 * a + 1.5;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      for (const pt of game.particles) {
        const a = Math.max(0, pt.t / pt.maxT);
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (0.4 + 0.6 * a), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      this.drawAtmosphere(ctx, game.time);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const tx of game.texts) {
        const a = Math.min(1, tx.t / (tx.maxT * 0.45));
        ctx.globalAlpha = a;
        ctx.font = `900 ${tx.size}px "Segoe UI", sans-serif`;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "rgba(0,0,0,0.9)";
        ctx.strokeText(tx.text, tx.x, tx.y);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.text, tx.x, tx.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      this.drawMinimap(game);
    }

    drawAtmosphere(ctx, time) {
      ctx.save();
      const sun = ctx.createRadialGradient(540, 560, 40, 620, 520, 580);
      sun.addColorStop(0, "rgba(255, 240, 175, 0.1)");
      sun.addColorStop(1, "rgba(255, 240, 175, 0)");
      ctx.fillStyle = sun;
      ctx.fillRect(W.LEFT, W.TOP, W.RIGHT - W.LEFT, W.BOTTOM - W.TOP);

      for (const m of this.motes) {
        const y = m.y - ((time * 12 * m.s) % 80);
        const x = m.x + Math.sin(time * 0.9 + m.p) * 18;
        const alpha = 0.22 + 0.22 * Math.sin(time * 2 + m.p);
        ctx.fillStyle = m.y < 240
          ? `rgba(255, 130, 75, ${alpha})`
          : `rgba(248, 255, 185, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y < W.TOP ? y + 80 : y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawAnimatedWorld(ctx, game) {
      const t = game.time;
      const f = W.FOUNTAIN;
      ctx.save();
      for (let i = 0; i < 2; i++) {
        const pulse = (t * 0.55 + i * 0.5) % 1;
        ctx.strokeStyle = `rgba(205, 252, 255, ${(1 - pulse) * 0.55})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(f.x, f.y, 16 + pulse * (f.r - 20), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = "rgba(235, 255, 255, 0.42)";
      ctx.beginPath(); ctx.arc(f.x, f.y, 12 + Math.sin(t * 4) * 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      const gPulse = 0.26 + Math.sin(t * 3.5) * 0.09;
      const gg = ctx.createLinearGradient(0, W.GATE_Y - 18, 0, W.GATE_Y + 30);
      gg.addColorStop(0, `rgba(110, 255, 175, 0)`);
      gg.addColorStop(0.45, `rgba(110, 255, 175, ${gPulse})`);
      gg.addColorStop(1, `rgba(255, 224, 118, ${gPulse})`);
      ctx.fillStyle = gg;
      ctx.fillRect(W.GATE_X - W.GATE_HALF_W + 18, W.GATE_Y - 18, (W.GATE_HALF_W - 18) * 2, 46);

      for (const p of W.PORTALS) {
        ctx.save();
        ctx.translate(p.x, p.y);
        const pg = ctx.createRadialGradient(0, 0, 5, 0, 0, p.r + 22);
        pg.addColorStop(0, "#ff99aa");
        pg.addColorStop(0.42, "#b528d9");
        pg.addColorStop(0.78, "rgba(74, 16, 86, 0.55)");
        pg.addColorStop(1, "rgba(74, 16, 86, 0)");
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(0, 0, p.r + 22, 0, Math.PI * 2); ctx.fill();

        ctx.rotate(t * 1.4);
        ctx.strokeStyle = "#f4adff";
        ctx.lineWidth = 3.2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(0, 0, p.r - 4, 0, Math.PI * 2); ctx.stroke();
        ctx.rotate(-t * 2.8);
        ctx.strokeStyle = "#ff5c77";
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, p.r - 16, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      for (const ob of W.OBSTACLES) {
        if (ob.kind !== "brazier") continue;
        const fl = 1 + Math.sin(t * 9 + ob.x) * 0.14;
        const glow = ctx.createRadialGradient(ob.x, ob.y - 7, 4, ob.x, ob.y - 7, 112 * fl);
        glow.addColorStop(0, "rgba(255, 185, 72, 0.44)");
        glow.addColorStop(1, "rgba(255, 110, 20, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(ob.x, ob.y - 7, 112 * fl, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ff7821";
        ctx.beginPath(); ctx.arc(ob.x, ob.y - 9, 13 * fl, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff08a";
        ctx.beginPath(); ctx.arc(ob.x, ob.y - 12, 6.5 * fl, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawZones(ctx, game) {
      const t = game.time;
      for (const z of game.zones) {
        ctx.save();
        if (z.kind === "boss_telegraph") {
          const p = 1 - z.dur / z.maxDur;
          ctx.fillStyle = U.hexAlpha(z.color, 0.22);
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = U.hexAlpha(z.color, 0.3);
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r * p, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = z.color; ctx.lineWidth = 3.2; ctx.stroke();
        } else if (z.kind === "holy_pillar") {
          const a = Math.max(0, z.dur / z.maxDur);
          const bg = ctx.createLinearGradient(z.x - z.r * 0.6, 0, z.x + z.r * 0.6, 0);
          bg.addColorStop(0, "rgba(255,235,130,0)");
          bg.addColorStop(0.5, `rgba(255,250,205,${a * 0.88})`);
          bg.addColorStop(1, "rgba(255,235,130,0)");
          ctx.fillStyle = bg;
          ctx.fillRect(z.x - z.r * 0.6, 0, z.r * 1.2, z.y + 30);
        } else if (z.kind === "flame_pillar") {
          ctx.fillStyle = z.delay > 0 ? "rgba(255, 110, 35, 0.25)" : "rgba(255, 92, 20, 0.38)";
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#ffd066"; ctx.lineWidth = z.delay > 0 ? 3 : 2; ctx.stroke();
        } else if (z.kind === "blizzard") {
          ctx.fillStyle = "rgba(115, 215, 255, 0.26)";
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "rgba(205, 248, 255, 0.85)"; ctx.lineWidth = 2.6;
          ctx.setLineDash([14, 8]);
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, t * 2, t * 2 + Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        } else if (z.kind === "starfall") {
          ctx.fillStyle = "rgba(155, 208, 255, 0.2)";
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "rgba(220, 240, 255, 0.78)"; ctx.lineWidth = 2.2; ctx.stroke();
        } else if (z.kind === "vortex") {
          ctx.fillStyle = "rgba(75, 165, 255, 0.24)";
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#ffe66b"; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(z.x, z.y, 24 + (Math.sin(t * 9) + 1) * 18, 0, Math.PI * 2); ctx.stroke();
        } else if (z.kind === "plague") {
          ctx.fillStyle = "rgba(135, 232, 52, 0.26)";
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "rgba(185, 255, 105, 0.75)"; ctx.lineWidth = 2.2; ctx.stroke();
        } else if (z.kind === "roots" || z.kind === "nature_storm" || z.kind === "sanctuary" || z.kind === "symphony" || z.kind === "consecration" || z.kind === "quake") {
          ctx.fillStyle = U.hexAlpha(z.color || "#41cd55", 0.24);
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = z.color || "#94ffa8"; ctx.lineWidth = 2.8;
          ctx.setLineDash([12, 6]);
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, -t * 1.8, -t * 1.8 + Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        } else if (z.kind === "meteor_shower") {
          ctx.strokeStyle = "rgba(255, 130, 55, 0.75)"; ctx.lineWidth = 2.4;
          ctx.setLineDash([10, 6]);
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
    }

    drawMines(ctx, game) {
      for (const m of game.mines) {
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.beginPath(); ctx.ellipse(m.x + 2, m.y + 4, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#3c434f";
        ctx.beginPath(); ctx.arc(m.x, m.y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#f2a64e"; ctx.lineWidth = 2; ctx.stroke();
        const blink = Math.sin(game.time * 10) > 0;
        ctx.fillStyle = blink ? "#ff4d3b" : "#7a1b12";
        ctx.beginPath(); ctx.arc(m.x, m.y, 4, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawRunes(ctx, game) {
      for (const r of game.runes) {
        const bob = Math.sin(r.t * 4) * 5;
        ctx.save();
        ctx.translate(r.x, r.y + bob);
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
        glow.addColorStop(0, U.hexAlpha(r.color, 0.78));
        glow.addColorStop(1, U.hexAlpha(r.color, 0));
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = r.color; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -15); ctx.lineTo(12, 0); ctx.lineTo(0, 15); ctx.lineTo(-12, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#101418";
        ctx.font = "900 10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(r.icon, 0, 1);
        ctx.restore();
      }
    }

    // ==================== 2.5D LAYERED HEROES ====================
    drawHero(ctx, h, time) {
      const titanScale = h.buffs.titanRage ? 1.32 : 1;
      const bob = Math.sin(h.walkAnim) * 2.6;
      ctx.save();
      ctx.translate(h.x, h.y);

      ctx.strokeStyle = h.isAlly ? "#59c4ff" : "#5ef27c";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, 8, 24 * titanScale, 14 * titanScale, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (h.stats.burnAura > 0) {
        ctx.strokeStyle = `rgba(255, 228, 108, ${0.38 + Math.sin(time * 5) * 0.12})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 210, 0, Math.PI * 2); ctx.stroke();
      }

      ctx.fillStyle = "rgba(12, 22, 10, 0.52)";
      ctx.beginPath();
      ctx.ellipse(6, 10, 19 * titanScale, 10 * titanScale, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Melee crunchy slash arc!
      if (h.cls.rangeType === "melee" && h.attackAnim > 0.35) {
        ctx.save();
        ctx.rotate(h.facing);
        ctx.strokeStyle = U.hexAlpha(h.cls.accent, h.attackAnim * 0.85);
        ctx.lineWidth = 7 * h.attackAnim;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(10, 0, 46 * titanScale, -0.85, 0.85); ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.scale(titanScale, titanScale);
      ctx.translate(0, bob);

      ctx.save();
      ctx.rotate(h.facing);
      ctx.fillStyle = h.cls.capeColor;
      ctx.strokeStyle = "#161a14";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, -13);
      ctx.quadraticCurveTo(-20, -18, -28, -10 + Math.sin(time * 7) * 2);
      ctx.lineTo(-30, Math.sin(time * 7 + 1) * 3);
      ctx.lineTo(-28, 10 + Math.sin(time * 7) * 2);
      ctx.quadraticCurveTo(-20, 18, -4, 13);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      const swing = h.attackAnim > 0 ? Math.sin(h.attackAnim * Math.PI) * 1.05 : 0;
      ctx.save();
      ctx.rotate(swing);
      const wp = h.cls.weapon;
      if (wp === "hammer") {
        ctx.fillStyle = "#7a4e26"; ctx.fillRect(4, 10, 26, 4.5);
        ctx.fillStyle = "#ffd95c"; ctx.strokeStyle = "#4d350b"; ctx.lineWidth = 1.6;
        ctx.fillRect(23, 2, 13, 20); ctx.strokeRect(23, 2, 13, 20);
      } else if (wp === "axe") {
        ctx.fillStyle = "#6e4220"; ctx.fillRect(4, 11, 28, 4.5);
        ctx.fillStyle = "#e1e8f0"; ctx.strokeStyle = "#2b3038"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(22, 13); ctx.lineTo(36, 1); ctx.lineTo(38, 24); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (wp === "daggers") {
        ctx.fillStyle = "#ebd6ff"; ctx.strokeStyle = "#3a1e59"; ctx.lineWidth = 1.2;
        ctx.fillRect(10, 11, 20, 3.5); ctx.strokeRect(10, 11, 20, 3.5);
        ctx.fillRect(10, -14.5, 20, 3.5); ctx.strokeRect(10, -14.5, 20, 3.5);
      } else if (wp === "bow") {
        ctx.strokeStyle = "#b57f3d"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(9, 0, 19, -1.15, 1.15); ctx.stroke();
        ctx.strokeStyle = "#f2f5eb"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(16, -16); ctx.lineTo(16, 16); ctx.stroke();
      } else if (wp === "rifle") {
        ctx.fillStyle = "#5c3f26"; ctx.fillRect(-2, 6, 16, 5);
        ctx.fillStyle = "#4d5666"; ctx.fillRect(12, 5.5, 24, 5);
        ctx.fillStyle = "#f0c05e"; ctx.fillRect(28, 6.2, 8, 3);
      } else {
        ctx.fillStyle = "#7a4e26"; ctx.fillRect(4, 9, 28, 4.5);
        ctx.fillStyle = h.cls.accent;
        ctx.beginPath(); ctx.arc(34, 11, 7.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2; ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = h.hitFlash > 0 ? "#ffffff" : h.cls.color;
      ctx.strokeStyle = "#161a14";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 17.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.fillStyle = h.hitFlash > 0 ? "#ffffff" : U.hexAlpha(h.cls.accent, 0.52);
      ctx.beginPath(); ctx.arc(0, -12, 6, 0, Math.PI * 2); ctx.arc(0, 12, 6, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = h.hitFlash > 0 ? "#fff" : h.cls.accent;
      ctx.strokeStyle = "#181d16";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(3, 0, 9.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      if (h.classId === "paladin" || h.classId === "barbarian") {
        ctx.fillStyle = h.classId === "paladin" ? "#ffd859" : "#dce3ed";
        ctx.fillRect(1, -11, 4, 4);
        ctx.fillRect(1, 7, 4, 4);
      }
      ctx.restore();

      if (h.spinTimer > 0) {
        ctx.strokeStyle = "#ff8559";
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, 56, time * 14, time * 14 + Math.PI * 1.45); ctx.stroke();
      }
      if (h.shield > 0) {
        ctx.fillStyle = "rgba(255, 236, 130, 0.24)";
        ctx.strokeStyle = "#ffe57f";
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      if (h.buffs.frostArmor) {
        ctx.strokeStyle = "rgba(140, 232, 255, 0.85)";
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();

      const bw = 50;
      const by = -36 * titanScale;
      ctx.fillStyle = "#10140f";
      ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, 11);
      ctx.fillStyle = h.isAlly ? "#46a6ff" : "#44db5e";
      ctx.fillRect(-bw / 2, by, bw * (h.hp / h.stats.maxHp), 5.5);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(-bw / 2, by, bw * (h.hp / h.stats.maxHp), 2);
      ctx.fillStyle = "#3f9cff";
      ctx.fillRect(-bw / 2, by + 6.5, bw * (h.mp / h.stats.maxMp), 2.5);
      ctx.restore();
    }

    drawSummon(ctx, s, time) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = "rgba(12, 20, 10, 0.45)";
      ctx.beginPath(); ctx.ellipse(4, 9, s.r * 0.95, s.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      const bob = Math.sin(s.walkAnim) * 2;
      ctx.translate(0, bob);
      if (s.kind === "infernal") {
        ctx.fillStyle = s.hitFlash > 0 ? "#fff" : "#3a221c";
        ctx.strokeStyle = "#ff8a2b"; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(0, -2, s.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#76ff52";
        ctx.beginPath(); ctx.arc(-8, -8, 4.5, 0, Math.PI * 2); ctx.arc(8, -8, 4.5, 0, Math.PI * 2); ctx.fill();
      } else if (s.kind === "treant") {
        ctx.fillStyle = s.hitFlash > 0 ? "#fff" : "#6e4b28";
        ctx.strokeStyle = "#2b1d10"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, s.r * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#48a63c";
        ctx.beginPath(); ctx.arc(-6, -10, 10, 0, Math.PI * 2); ctx.arc(7, -8, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffe666";
        ctx.beginPath(); ctx.arc(-4, -2, 2, 0, Math.PI * 2); ctx.arc(4, -2, 2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = s.hitFlash > 0 ? "#fff" : "#dce3dc";
        ctx.strokeStyle = "#22332a"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -2, s.r * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#3aff96";
        ctx.beginPath(); ctx.arc(-4, -4, 2.2, 0, Math.PI * 2); ctx.arc(4, -4, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      const bw = s.r * 1.9;
      ctx.fillStyle = "#0c120d";
      ctx.fillRect(-bw / 2, -s.r - 12, bw, 4.5);
      ctx.fillStyle = "#62f59a";
      ctx.fillRect(-bw / 2 + 1, -s.r - 11, (bw - 2) * (s.hp / s.maxHp), 2.5);
      ctx.restore();
    }

    drawEnemy(ctx, e, time) {
      ctx.save();
      ctx.translate(e.x, e.y);

      if (e.boss) {
        const bp = 1 + Math.sin(time * 4) * 0.08;
        ctx.strokeStyle = U.hexAlpha(e.accent, 0.82);
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(0, 7, (e.r + 14) * bp, (e.r * 0.7 + 7) * bp, 0, 0, Math.PI * 2); ctx.stroke();
      }

      ctx.fillStyle = "rgba(12, 20, 10, 0.48)";
      ctx.beginPath(); ctx.ellipse(5, e.r * 0.56, e.r * 0.96, e.r * 0.52, 0, 0, Math.PI * 2); ctx.fill();

      const bob = Math.sin(e.walkAnim) * (e.boss ? 2.4 : 2);
      ctx.translate(0, bob);

      const col = e.hitFlash > 0 ? "#ffffff" : e.slowTimer > 0 ? "#6ebde6" : e.color;
      ctx.fillStyle = col;
      ctx.strokeStyle = e.boss ? e.accent : "#181412";
      ctx.lineWidth = e.boss ? 3 : 2;

      if (e.kind === "crawler") {
        ctx.strokeStyle = "#2b3b20"; ctx.lineWidth = 2.5;
        for (const side of [-1, 1]) {
          for (const dy of [-5, 0, 5]) {
            ctx.beginPath(); ctx.moveTo(0, dy); ctx.lineTo(side * (e.r + 4), dy + 2); ctx.stroke();
          }
        }
        ctx.beginPath(); ctx.ellipse(0, 0, e.r * 0.9, e.r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#1a2414"; ctx.lineWidth = 1.8; ctx.stroke();
      } else if (e.kind === "wraith") {
        ctx.globalAlpha = 0.86;
        ctx.beginPath();
        ctx.moveTo(0, -e.r * 1.15); ctx.lineTo(e.r, 4); ctx.lineTo(e.r * 0.6, e.r);
        ctx.lineTo(0, e.r * 0.55); ctx.lineTo(-e.r * 0.6, e.r); ctx.lineTo(-e.r, 4);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (e.kind === "armored" || e.kind === "golem") {
        ctx.beginPath(); ctx.roundRect(-e.r, -e.r * 0.92, e.r * 2, e.r * 1.75, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = e.accent;
        ctx.fillRect(-e.r * 0.5, -e.r * 0.35, e.r, 5);
      } else if (e.kind === "wolf") {
        ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.05, e.r * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(-7, -e.r * 0.5); ctx.lineTo(-4, -e.r * 1.1); ctx.lineTo(-1, -e.r * 0.5); ctx.fill();
        ctx.beginPath(); ctx.moveTo(7, -e.r * 0.5); ctx.lineTo(4, -e.r * 1.1); ctx.lineTo(1, -e.r * 0.5); ctx.fill();
      } else if (e.kind === "bomber") {
        ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = Math.sin(time * 18) > 0 ? "#ffe066" : "#ff4d3b";
        ctx.beginPath(); ctx.arc(0, -4, 6.5, 0, Math.PI * 2); ctx.fill();
      } else if (e.kind === "demon") {
        ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#2b0d12";
        ctx.beginPath(); ctx.moveTo(-10, -e.r + 3); ctx.lineTo(-16, -e.r - 10); ctx.lineTo(-4, -e.r + 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(10, -e.r + 3); ctx.lineTo(16, -e.r - 10); ctx.lineTo(4, -e.r + 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      ctx.fillStyle = e.accent;
      const ex = Math.cos(e.facing) * e.r * 0.34;
      const ey = Math.sin(e.facing) * e.r * 0.34;
      ctx.beginPath();
      ctx.arc(ex - (e.boss ? 9 : 4), ey - 2, e.boss ? 5.2 : 2.6, 0, Math.PI * 2);
      ctx.arc(ex + (e.boss ? 9 : 4), ey - 2, e.boss ? 5.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();

      if (e.boss) {
        ctx.fillStyle = e.accent;
        ctx.beginPath();
        ctx.moveTo(-20, -e.r + 4); ctx.lineTo(-12, -e.r - 14); ctx.lineTo(0, -e.r - 3);
        ctx.lineTo(12, -e.r - 16); ctx.lineTo(20, -e.r + 4);
        ctx.closePath(); ctx.fill();
      }

      if (e.rootTimer > 0) {
        ctx.strokeStyle = "#62e069"; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(0, 4, e.r + 3, 0, Math.PI); ctx.stroke();
      }
      if (e.stunTimer > 0) {
        ctx.strokeStyle = "#ffe66b"; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(0, -e.r - 7, e.r * 0.68, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
      }

      const bw = e.boss ? 82 : Math.max(26, e.r * 2);
      const bh = e.boss ? 8 : 5;
      const by = -e.r - (e.boss ? 24 : 12);
      ctx.fillStyle = "#0e100d";
      ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = e.boss ? "#ff4757" : e.armorShred > 0 ? "#ff9f43" : "#e84142";
      ctx.fillRect(-bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), bh);

      if (e.boss) {
        ctx.font = "900 11px 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff0bf";
        ctx.strokeStyle = "rgba(0,0,0,0.9)";
        ctx.lineWidth = 3.5;
        ctx.strokeText(e.name, 0, by - 8);
        ctx.fillText(e.name, 0, by - 8);
      }

      ctx.restore();
    }

    drawProjectiles(ctx, game) {
      for (const p of game.projectiles) {
        ctx.save();
        ctx.translate(p.x, p.y);
        const ang = Math.atan2(p.vy, p.vx);
        ctx.rotate(ang);
        if (p.kind === "arrow") {
          ctx.strokeStyle = "#2b1d10"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(10, 0); ctx.stroke();
          ctx.strokeStyle = p.color; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(10, 0); ctx.stroke();
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(5, -4); ctx.lineTo(5, 4); ctx.closePath(); ctx.fill();
        } else if (p.kind === "lance") {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-14, -7); ctx.lineTo(-8, 0); ctx.lineTo(-14, 7); ctx.closePath(); ctx.fill();
        } else if (p.kind === "hammer") {
          ctx.rotate(game.time * 18);
          ctx.fillStyle = "#ffd966"; ctx.fillRect(-10, -14, 20, 12);
          ctx.fillStyle = "#7a4e26"; ctx.fillRect(-3, -4, 6, 18);
        } else if (p.kind === "bullet") {
          ctx.fillStyle = p.color; ctx.fillRect(-12, -2.5, 22, 5);
        } else if (p.kind === "dagger") {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -4); ctx.lineTo(-8, 4); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.72)";
          ctx.beginPath(); ctx.arc(0, 0, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    drawBeams(ctx, game) {
      for (const b of game.beams) {
        const a = Math.max(0, b.t / b.maxT);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.w;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        if (b.w <= 8 && Math.hypot(b.x2 - b.x1, b.y2 - b.y1) > 60) {
          const steps = 4;
          for (let i = 1; i < steps; i++) {
            const t = i / steps;
            ctx.lineTo(
              U.lerp(b.x1, b.x2, t) + U.rand(-11, 11),
              U.lerp(b.y1, b.y2, t) + U.rand(-11, 11)
            );
          }
        }
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawMinimap(game) {
      const m = this.mctx;
      if (!m) return;
      const mw = this.mini.width;
      const mh = this.mini.height;
      m.fillStyle = "#142614";
      m.fillRect(0, 0, mw, mh);

      const sx = mw / W.W;
      const sy = mh / W.H;
      m.fillStyle = "#365e2d";
      m.fillRect(W.LEFT * sx, W.TOP * sy, (W.RIGHT - W.LEFT) * sx, (W.BOTTOM - W.TOP) * sy);

      // Dirt lanes on minimap (classic WC3/Dota minimap!)
      m.strokeStyle = "#8a6d45";
      m.lineWidth = 4;
      m.lineCap = "round";
      m.lineJoin = "round";
      for (const pts of W.PATHS) {
        m.beginPath();
        m.moveTo(pts[0].x * sx, pts[0].y * sy);
        for (let i = 1; i < pts.length; i++) m.lineTo(pts[i].x * sx, pts[i].y * sy);
        m.stroke();
      }

      m.fillStyle = "#7a8072";
      for (const ob of W.OBSTACLES) {
        m.beginPath(); m.arc(ob.x * sx, ob.y * sy, ob.r * sx, 0, Math.PI * 2); m.fill();
      }
      m.fillStyle = "#d95aff";
      for (const p of W.PORTALS) {
        m.beginPath(); m.arc(p.x * sx, p.y * sy, 4.2, 0, Math.PI * 2); m.fill();
      }
      m.fillStyle = "#48d6f5";
      m.beginPath(); m.arc(W.FOUNTAIN.x * sx, W.FOUNTAIN.y * sy, 5, 0, Math.PI * 2); m.fill();

      for (const r of game.runes) {
        m.fillStyle = r.color;
        m.fillRect(r.x * sx - 2, r.y * sy - 2, 4, 4);
      }
      for (const e of game.enemies) {
        m.fillStyle = e.boss ? "#ffe866" : "#ff4252";
        m.beginPath(); m.arc(e.x * sx, e.y * sy, e.boss ? 4.5 : 2.3, 0, Math.PI * 2); m.fill();
      }
      m.fillStyle = "#8eff9a";
      for (const s of game.summons) {
        m.beginPath(); m.arc(s.x * sx, s.y * sy, 1.8, 0, Math.PI * 2); m.fill();
      }
      if (game.ally && game.ally.alive) {
        m.fillStyle = "#52b8ff";
        m.beginPath(); m.arc(game.ally.x * sx, game.ally.y * sy, 3.5, 0, Math.PI * 2); m.fill();
      }
      if (game.hero && game.hero.alive) {
        m.fillStyle = "#fff59e";
        m.strokeStyle = "#000";
        m.lineWidth = 1.2;
        m.beginPath(); m.arc(game.hero.x * sx, game.hero.y * sy, 4, 0, Math.PI * 2); m.fill(); m.stroke();
      }
    }
  }

  window.ENFOS.Renderer = Renderer;
})();
