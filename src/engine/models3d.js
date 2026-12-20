window.ENFOS = window.ENFOS || {};

(function () {
  const S = 0.1;

  function matStd(color, rough = 0.48, metal = 0.28, extra = {}) {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(color).convertSRGBToLinear(),
      roughness: rough, metalness: metal, ...extra,
    });
  }
  function matGlow(color, intensity = 1.05) {
    const col = new THREE.Color(color).convertSRGBToLinear();
    return new THREE.MeshStandardMaterial({
      color: col, emissive: col, emissiveIntensity: intensity, roughness: 0.22, metalness: 0.2,
    });
  }
  function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    if (shadow) { m.castShadow = true; m.receiveShadow = true; }
    parent.add(m);
    return m;
  }

  // ==================== SCULPTED ORGANIC GEOMETRY HELPERS ====================
  function lathePts(pairs, segs = 14) {
    return new THREE.LatheGeometry(pairs.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), segs);
  }

  function tube(pts, r = 0.12, tubularSegs = 12, radialSegs = 7) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return new THREE.TubeGeometry(curve, tubularSegs, r, radialSegs, false);
  }

  function extrudeShape(shape, depth = 0.12, bevel = 0.04) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10,
    });
    geo.translate(0, 0, -depth / 2);
    return geo;
  }

  function makeWingGeo(span = 2.8, height = 2.1) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.2);
    sh.quadraticCurveTo(span * 0.45, height * 0.95, span, height * 0.62);
    sh.quadraticCurveTo(span * 0.78, height * 0.15, span * 0.85, -height * 0.25);
    sh.quadraticCurveTo(span * 0.55, 0.05, span * 0.48, -height * 0.42);
    sh.quadraticCurveTo(span * 0.25, -0.05, 0, -height * 0.2);
    sh.closePath();
    return extrudeShape(sh, 0.09, 0.03);
  }

  function makeShieldGeo(w = 1.15, h = 1.85) {
    const sh = new THREE.Shape();
    sh.moveTo(0, h * 0.5);
    sh.quadraticCurveTo(w * 0.65, h * 0.48, w * 0.62, h * 0.05);
    sh.quadraticCurveTo(w * 0.55, -h * 0.45, 0, -h * 0.62);
    sh.quadraticCurveTo(-w * 0.55, -h * 0.45, -w * 0.62, h * 0.05);
    sh.quadraticCurveTo(-w * 0.65, h * 0.48, 0, h * 0.5);
    return extrudeShape(sh, 0.14, 0.04);
  }

  function makeAxeHeadGeo() {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.18);
    sh.quadraticCurveTo(0.85, 0.55, 1.35, 0.95);
    sh.quadraticCurveTo(1.78, 0, 1.35, -0.95);
    sh.quadraticCurveTo(0.85, -0.55, 0, -0.18);
    sh.closePath();
    return extrudeShape(sh, 0.14, 0.04);
  }

  function makeScytheBladeGeo(len = 2.2) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.quadraticCurveTo(len * 0.55, 0.72, len, -0.15);
    sh.quadraticCurveTo(len * 0.55, 0.18, 0, -0.26);
    sh.closePath();
    return extrudeShape(sh, 0.08, 0.02);
  }

  function makeCrescentBladeGeo(len = 2.2) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.quadraticCurveTo(0.45, len * 0.55, 0.05, len);
    sh.quadraticCurveTo(0.18, len * 0.55, -0.14, 0.08);
    sh.closePath();
    return extrudeShape(sh, 0.07, 0.02);
  }

  function makeCapePanel(mat, w = 1.65, len = 2.8) {
    const sh = new THREE.Shape();
    sh.moveTo(-w * 0.42, 0);
    sh.lineTo(w * 0.42, 0);
    sh.quadraticCurveTo(w * 0.56, -len * 0.65, w * 0.64, -len);
    sh.quadraticCurveTo(w * 0.25, -len * 0.88, 0, -len * 1.04);
    sh.quadraticCurveTo(-w * 0.25, -len * 0.88, -w * 0.64, -len);
    sh.quadraticCurveTo(-w * 0.56, -len * 0.65, -w * 0.42, 0);
    return extrudeShape(sh, 0.09, 0.02);
  }

  function makeCurvedLeg(rig, matUpper, matBoot, sep = 0.42, thighL = 0.78, shinL = 0.76, thick = 0.24) {
    const build = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * sep, thighL + shinL + 0.12, 0);
      add(hip, new THREE.CapsuleGeometry(thick, thighL * 0.68, 5, 10), matUpper, 0, -thighL * 0.46, 0);
      const knee = new THREE.Group();
      knee.position.set(0, -thighL, 0);
      hip.add(knee);
      add(knee, new THREE.SphereGeometry(thick * 0.92, 8, 7), matBoot, 0, 0, 0.04);
      add(knee, new THREE.CapsuleGeometry(thick * 0.86, shinL * 0.62, 5, 10), matBoot, 0, -shinL * 0.48, 0);
      // Tapered sculpted armored boot
      const boot = add(knee, new THREE.CapsuleGeometry(thick * 0.8, 0.42, 5, 8), matBoot, 0, -shinL + 0.05, 0.18, Math.PI / 2 - 0.1);
      boot.scale.set(1.0, 1.0, 0.72);
      rig.add(hip);
      return { hip, knee };
    };
    const l = build(-1);
    const r = build(1);
    return { legL: l.hip, kneeL: l.knee, legR: r.hip, kneeR: r.knee };
  }

  function makeArm(parent, side, x, y, matSleeve, matGauntlet, matPauldron, len = 1.25, thick = 0.2) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * x, y, 0);
    // Layered organic domed pauldron
    const pld = add(shoulder, lathePts([[0.05, 0.45], [0.42, 0.34], [0.62, 0.05], [0.58, -0.2]], 12), matPauldron, side * 0.14, 0.12, 0, 0, 0, -side * 0.32);
    pld.scale.set(1, 0.95, 1.08);
    // Upper arm
    add(shoulder, new THREE.CapsuleGeometry(thick, len * 0.44, 5, 9), matSleeve, side * 0.12, -len * 0.32, 0.05, 0.18, 0, -side * 0.12);
    // Elbow + Gauntlet forearm
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.18, -len * 0.62, 0.12);
    shoulder.add(elbow);
    add(elbow, new THREE.CapsuleGeometry(thick * 0.94, len * 0.4, 5, 9), matGauntlet, 0, -len * 0.24, 0.22, 0.78);
    add(elbow, new THREE.SphereGeometry(thick * 0.95, 8, 7), matGauntlet, 0, -len * 0.42, 0.42);
    parent.add(shoulder);
    return { shoulder, elbow };
  }

  function makeAlmondEyes(head, color, y = 0.06, z = 0.5, sep = 0.21, sz = 0.13) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(sz, 8, 6), mat);
      eye.scale.set(1.25, 0.58, 0.45);
      eye.position.set(side * sep, y, z);
      eye.rotation.z = side * -0.18;
      head.add(eye);
    }
  }

  function makeSleekSword(parent, bladeMat, hiltMat, len = 2.9, curve = 0.0) {
    const sg = new THREE.Group();
    add(sg, new THREE.CapsuleGeometry(0.08, 0.68, 4, 7), hiltMat, 0, 0, 0, Math.PI / 2);
    add(sg, new THREE.SphereGeometry(0.14, 8, 6), hiltMat, 0, 0, -0.45);
    const guard = add(sg, new THREE.TorusGeometry(0.32, 0.07, 6, 10, Math.PI), hiltMat, 0, 0, 0.38, 0, Math.PI / 2, -Math.PI / 2);
    guard.scale.set(1, 0.5, 1.3);
    if (curve > 0) {
      const b = add(sg, makeCrescentBladeGeo(len), bladeMat, 0, 0, 0.45, Math.PI / 2, 0, Math.PI / 2);
      b.scale.setScalar(1.0);
    } else {
      const sh = new THREE.Shape();
      sh.moveTo(-0.22, 0); sh.lineTo(0.22, 0);
      sh.quadraticCurveTo(0.24, len * 0.72, 0, len);
      sh.quadraticCurveTo(-0.24, len * 0.72, -0.22, 0);
      add(sg, extrudeShape(sh, 0.08, 0.025), bladeMat, 0, 0, 0.45, Math.PI / 2);
    }
    parent.add(sg);
    return sg;
  }

  function makeOrnateStaff(parent, woodMat, metalMat, orbMat, len = 4.6) {
    add(parent, tube([[0, -1.6, 0.1], [0.06, 0.2, 0.35], [-0.05, 1.8, 0.75], [0, 3.0, 1.0]], 0.11, 14, 8), woodMat);
    // Curved crescent cradle at tip
    add(parent, new THREE.TorusGeometry(0.62, 0.09, 6, 16, Math.PI * 1.35), metalMat, 0, 3.25, 1.05, 0, Math.PI / 2, -Math.PI * 0.68);
    const orb = add(parent, new THREE.OctahedronGeometry(0.42, 1), orbMat, 0, 3.35, 1.08, 0, 0, 0, false);
    const halo = add(parent, new THREE.TorusGeometry(0.62, 0.03, 5, 18), orbMat, 0, 3.35, 1.08, 0.5, 0, 0, false);
    return { orb, halo };
  }

  // ==================== BESPOKE SCULPTED DRUID 3D (matches druid.jpg!) ====================
  function makeBarkTexture() {
    if (typeof document === "undefined") return null;
    const cv = document.createElement("canvas");
    cv.width = 128; cv.height = 128;
    const c = cv.getContext("2d");
    c.fillStyle = "#5c4128";
    c.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 6) {
      c.fillStyle = x % 12 === 0 ? "#422d1a" : "#705133";
      c.fillRect(x, 0, 3, 128);
    }
    for (let i = 0; i < 45; i++) {
      c.fillStyle = i % 3 === 0 ? "rgba(62, 118, 48, 0.25)" : "rgba(32, 20, 10, 0.3)";
      c.fillRect((i * 29) % 128, (i * 17) % 128, 4, 22);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeBarkPauldronGeo(side = 1) {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.48);
    sh.quadraticCurveTo(side * 0.72, 0.52, side * 1.25, 0.24);
    sh.quadraticCurveTo(side * 1.48, 0.08, side * 1.15, -0.14);
    sh.quadraticCurveTo(side * 0.65, -0.32, 0, -0.12);
    sh.closePath();
    return extrudeShape(sh, 0.92, 0.08);
  }

  function buildDruidHero3D(h, shared) {
    const g = new THREE.Group();
    const barkTex = makeBarkTexture();
    const bark = barkTex
      ? matStd(0x8c6742, 0.78, 0.1, { map: barkTex, bumpMap: barkTex, bumpScale: 0.12 })
      : matStd(0x6e4f30, 0.8, 0.1);
    const darkBark = matStd(0x47311d, 0.86, 0.08);
    const skin = matStd(0xd8ab86, 0.64, 0.04);
    const beardMat = matStd(0x8a8272, 0.82, 0.04);
    const tunicMat = matStd(0x286e40, 0.76, 0.08);
    const leafDark = matStd(0x21592f, 0.72, 0.06, { side: THREE.DoubleSide });
    const leafBright = matStd(0x4ea649, 0.64, 0.08, { side: THREE.DoubleSide });
    const leather = matStd(0x5a3b20, 0.78, 0.1);
    const pants = matStd(0x3b2f21, 0.88, 0.05);
    const runeGlow = matGlow(0x5effb8, 1.25);
    const blossomGlow = matGlow(0xffe97d, 1.35);
    const emeraldOrb = matGlow(0x4dff9e, 1.45);

    const selRing = new THREE.Mesh(
      shared.ring,
      new THREE.MeshBasicMaterial({ color: h.isAlly ? 0x52b8ff : 0x6bff91, transparent: true, opacity: 0.92 })
    );
    selRing.scale.set(2.65, 1, 2.65); selRing.position.y = 0.14;
    g.add(selRing);

    const sh = new THREE.Mesh(shared.shadowGeo, shared.shadowDiscMat);
    sh.scale.set(2.55, 1, 2.55); sh.position.y = 0.08;
    g.add(sh);

    const rig = new THREE.Group();
    g.add(rig);

    // Muscular Hunter-Druid legs with dark brown trousers & carved bark rune greaves!
    const legs = makeCurvedLeg(rig, pants, leather, 0.44, 0.82, 0.8, 0.25);
    for (const [knee, sx] of [[legs.kneeL, -1], [legs.kneeR, 1]]) {
      // Carved bark shin guard + glowing cyan-emerald rune!
      add(knee, new THREE.CylinderGeometry(0.28, 0.24, 0.56, 8), bark, 0, -0.44, 0.1);
      add(knee, new THREE.OctahedronGeometry(0.11, 0), runeGlow, 0, -0.42, 0.34, 0, 0, 0, false);
      add(knee, new THREE.TorusGeometry(0.28, 0.07, 6, 10), beardMat, 0, -0.14, 0, Math.PI / 2);
    }

    const upper = new THREE.Group();
    upper.position.set(0, 1.62, 0);
    rig.add(upper);

    // Heavy carved wooden waist belt + glowing cyan rune buckle + bark tasset plates!
    add(upper, new THREE.TorusGeometry(0.78, 0.18, 8, 16), leather, 0, 0.05, 0, Math.PI / 2);
    const buckle = add(upper, new THREE.CylinderGeometry(0.32, 0.28, 0.18, 6), bark, 0, 0.08, 0.8, Math.PI / 2);
    add(buckle, new THREE.OctahedronGeometry(0.14, 0), runeGlow, 0, 0.1, 0, 0, 0, 0, false);
    // Front emerald sash & carved wooden armored tasset plate
    add(upper, makeCapePanel(tunicMat, 1.15, 1.32), tunicMat, 0, 0.02, 0.62, -0.2);
    const frontTasset = add(upper, makeShieldGeo(0.72, 1.15), bark, 0, -0.45, 0.78, -0.18);
    add(frontTasset, new THREE.OctahedronGeometry(0.14, 0), runeGlow, 0, 0.05, 0.12, 0, 0, 0, false);
    for (const sx of [-1, 1]) {
      const sideTasset = add(upper, makeShieldGeo(0.65, 1.05), bark, sx * 0.78, -0.35, 0.18, 0, sx * Math.PI * 0.42, -sx * 0.2);
      add(sideTasset, new THREE.BoxGeometry(0.14, 0.4, 0.1), runeGlow, 0, 0.05, 0.1, 0, 0, 0, false);
    }

    // Draped woven emerald chest tunic + diagonal brown leather strap!
    const torso = add(
      upper,
      lathePts([[0.64, 0], [0.6, 0.36], [0.92, 1.18], [1.02, 1.62], [0.76, 1.92], [0.38, 2.02]], 14),
      tunicMat, 0, 0.02, 0
    );
    torso.scale.set(1.16, 1, 0.78);
    add(upper, new THREE.TorusGeometry(0.95, 0.11, 7, 16), leather, 0, 0.95, 0.04, Math.PI / 2, 0.62, 0);
    add(upper, new THREE.TorusGeometry(0.66, 0.14, 7, 14), bark, 0, 1.84, 0, Math.PI / 2);

    // Tattered flowing emerald layered LEAF cape!
    const cape = new THREE.Group();
    cape.position.set(0, 1.72, -0.62);
    add(cape, makeCapePanel(leafDark, 2.05, 3.05), leafDark, 0, 0, -0.1, 0.26);
    add(cape, makeCapePanel(leafBright, 1.75, 2.25), leafBright, 0, 0.05, -0.22, 0.34);
    upper.add(cape);

    // Muscular bare arms + carved bark bracers with glowing runes!
    const makeDruidArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 1.06, 1.62, 0);
      // Iconic wide tiered bark-wood pauldron jutting outward + branch spurs!
      const pld = add(shoulder, makeBarkPauldronGeo(side), bark, 0, 0.24, 0);
      pld.rotation.z = side * 0.12;
      add(shoulder, tube([[side * 0.65, 0.36, -0.1], [side * 1.18, 0.66, -0.18], [side * 1.48, 0.95, -0.2]], 0.1, 8, 6), darkBark);
      // Glowing emerald circular rune medallion on front of pauldron
      const med = add(shoulder, new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10), bark, side * 0.32, 0.1, 0.52, Math.PI / 2);
      add(med, new THREE.CylinderGeometry(0.14, 0.14, 0.14, 8), runeGlow, 0, 0, 0, 0, 0, 0, false);
      // Double lush emerald leaf-mantle ruffling under the bark pauldron!
      for (let i = 0; i < 4; i++) {
        add(shoulder, new THREE.ConeGeometry(0.32, 0.9, 5), i % 2 === 0 ? leafBright : leafDark, side * (0.28 + i * 0.22), -0.22, 0.15 - (i % 2) * 0.24, 0.3, 0, -side * (0.55 + i * 0.16));
      }
      // Muscular bare bicep
      add(shoulder, new THREE.CapsuleGeometry(0.25, 0.58, 5, 10), skin, side * 0.18, -0.45, 0.04, 0.18, 0, -side * 0.12);
      const elbow = new THREE.Group();
      elbow.position.set(side * 0.26, -0.82, 0.12);
      shoulder.add(elbow);
      add(elbow, new THREE.CapsuleGeometry(0.22, 0.52, 5, 10), skin, 0, -0.22, 0.22, 0.82);
      // Carved bark forearm bracer with glowing rune!
      add(elbow, new THREE.CylinderGeometry(0.24, 0.21, 0.48, 8), bark, 0, -0.22, 0.24, 0.82);
      add(elbow, new THREE.OctahedronGeometry(0.1, 0), runeGlow, side * 0.18, -0.22, 0.3, 0, 0, 0, false);
      // Hand
      add(elbow, new THREE.SphereGeometry(0.2, 8, 7), skin, 0, -0.46, 0.46);
      upper.add(shoulder);
      return { shoulder, elbow };
    };
    const aL = makeDruidArm(-1);
    const aR = makeDruidArm(1);

    // Subtle emerald nature spark levitating in left hand!
    const handOrb = add(aL.elbow, new THREE.OctahedronGeometry(0.22, 1), emeraldOrb, 0, -0.46, 0.72, 0, 0, 0, false);

    // Wise Guardian Druid Head, Elf Ears, Glowing Emerald Eyes & Braided Beard!
    const head = new THREE.Group();
    head.position.set(0, 2.52, 0.06);
    upper.add(head);
    add(head, new THREE.CylinderGeometry(0.26, 0.32, 0.44, 10), skin, 0, -0.42, 0);
    const skull = add(head, new THREE.SphereGeometry(0.55, 14, 12), skin);
    skull.scale.set(0.92, 1.06, 0.98);
    makeAlmondEyes(head, 0x7affb0, 0.07, 0.5, 0.2, 0.13);
    // Swept grey-brown hair & pointy elf ears
    add(head, lathePts([[0.58, -0.02], [0.62, 0.28], [0.46, 0.56], [0.05, 0.62]], 12), beardMat, 0, 0.08, -0.1);
    for (const sx of [-1, 1]) {
      add(head, new THREE.ConeGeometry(0.11, 0.62, 6), skin, sx * 0.62, 0.08, -0.02, 0, 0, -sx * 1.18);
      // Thick bushy druid eyebrows
      add(head, new THREE.CapsuleGeometry(0.05, 0.2, 4, 6), beardMat, sx * 0.2, 0.21, 0.48, 0, 0, Math.PI / 2 - sx * 0.22);
    }
    // Braided long grey-brown wizard beard interwoven with green vine bands!
    add(head, lathePts([[0.06, -1.18], [0.24, -0.78], [0.42, -0.35], [0.44, -0.05]], 10), beardMat, 0, -0.1, 0.32);
    add(head, new THREE.TorusGeometry(0.18, 0.05, 5, 10), leafBright, 0, -0.72, 0.38, Math.PI / 2);
    for (const sx of [-0.26, 0.26]) {
      add(head, tube([[sx, -0.25, 0.3], [sx * 1.25, -0.68, 0.36], [sx * 0.85, -1.05, 0.28]], 0.11, 8, 6), beardMat);
    }

    // MAJESTIC MULTI-TINE BRANCHING STAG ANTLERS + VINES + GLOWING GOLDEN BLOSSOMS!
    for (const sx of [-1, 1]) {
      // Wide sweeping main beam
      add(head, tube([
        [sx * 0.34, 0.38, -0.02],
        [sx * 0.92, 0.62, -0.12],
        [sx * 1.48, 1.12, -0.08],
        [sx * 1.66, 1.85, 0.12],
        [sx * 1.38, 2.38, 0.2],
      ], 0.115, 14, 7), bark);
      // Inner brow tine
      add(head, tube([[sx * 0.72, 0.56, -0.06], [sx * 0.68, 1.05, 0.26], [sx * 0.55, 1.48, 0.38]], 0.075, 8, 6), bark);
      // Outer mid tine
      add(head, tube([[sx * 1.28, 0.96, -0.08], [sx * 1.78, 1.22, -0.12], [sx * 2.04, 1.68, 0.02]], 0.072, 8, 6), bark);
      // Upper inner fork
      add(head, tube([[sx * 1.56, 1.48, 0.02], [sx * 1.16, 1.82, 0.12], [sx * 1.02, 2.22, 0.18]], 0.065, 8, 6), bark);
      // Winding green vine & leaves around antlers
      add(head, tube([
        [sx * 0.52, 0.48, 0.06], [sx * 1.12, 0.85, -0.02], [sx * 1.48, 1.42, 0.06], [sx * 1.24, 1.98, 0.18],
      ], 0.045, 10, 5), leafBright);
      // Glowing golden blossoms blooming on the antlers!
      for (const [bx, by, bz] of [[0.92, 0.74, 0.06], [1.46, 1.26, 0.1], [1.62, 1.94, 0.2]]) {
        add(head, new THREE.OctahedronGeometry(0.14, 0), blossomGlow, sx * bx, by, bz, 0.3, 0.5, 0, false);
      }
    }

    // ICONIC GNARLED LIVING WOOD STAFF cradling emerald-gold crystal core!
    const wpPivot = new THREE.Group();
    wpPivot.position.set(0.02, -0.48, 0.48);
    aR.elbow.add(wpPivot);
    add(wpPivot, tube([[0, -1.9, 0.0], [0.1, -0.1, 0.28], [-0.08, 1.45, 0.62], [0.06, 2.55, 0.88]], 0.135, 14, 8), bark);
    // Asymmetric branching curved living wood cradle claws!
    add(wpPivot, tube([[0.04, 2.4, 0.84], [-0.72, 2.95, 0.82], [-0.66, 3.85, 0.92], [-0.22, 4.35, 0.96]], 0.095, 10, 7), bark);
    add(wpPivot, tube([[0.04, 2.4, 0.84], [0.78, 3.05, 0.88], [0.68, 3.92, 0.95], [0.24, 4.25, 0.98]], 0.095, 10, 7), darkBark);
    add(wpPivot, tube([[-0.65, 3.25, 0.86], [-1.06, 3.62, 0.84]], 0.06, 6, 5), bark);
    // Floating radiant emerald + golden core crystal!
    const extraOrb = new THREE.Group();
    extraOrb.position.set(0, 3.45, 0.96);
    add(extraOrb, new THREE.OctahedronGeometry(0.46, 0), emeraldOrb, 0, 0, 0, 0, 0, 0, false);
    add(extraOrb, new THREE.OctahedronGeometry(0.26, 0), blossomGlow, 0, 0, 0, 0.5, 0.5, 0, false);
    add(extraOrb, new THREE.TorusGeometry(0.76, 0.045, 5, 22), matGlow(0x7affaa, 1.1), 0, 0, 0, 0.85, 0.4, 0, false);
    wpPivot.add(extraOrb);

    // 6 Orbiting glowing emerald leaves & golden forest fireflies!
    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 2.1;
    upper.add(orbitGroup);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rad = i % 2 === 0 ? 1.85 : 2.15;
      add(
        orbitGroup,
        i % 2 === 0 ? new THREE.OctahedronGeometry(0.18, 0) : new THREE.SphereGeometry(0.11, 7, 6),
        i % 2 === 0 ? leafBright : blossomGlow,
        Math.cos(a) * rad, 0.25 + (i % 3) * 0.45, Math.sin(a) * rad, 0.4, a, 0.2, false
      );
    }

    const shield = new THREE.Group();
    shield.position.y = 2.6; shield.visible = false;
    const shShell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.35, 1),
      new THREE.MeshBasicMaterial({ color: 0xffe478, wireframe: true, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const shRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.55, 0.11, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    shRing.rotation.x = Math.PI / 2.25;
    shield.add(shShell, shRing);
    g.add(shield);
    const spinRing = new THREE.Mesh(shared.ring, new THREE.MeshBasicMaterial({ color: 0x7aff8c, transparent: true, opacity: 0.75 }));
    spinRing.scale.set(6.5, 1, 6.5); spinRing.position.y = 2.1; spinRing.visible = false; g.add(spinRing);
    const radRing = new THREE.Mesh(shared.ring, new THREE.MeshBasicMaterial({ color: 0xffe16b, transparent: true, opacity: 0.35 }));
    radRing.scale.set(20.5, 1, 20.5); radRing.position.y = 0.18; radRing.visible = false; g.add(radRing);

    return {
      group: g, rig, upper, head,
      legL: legs.legL, kneeL: legs.kneeL, legR: legs.legR, kneeR: legs.kneeR,
      armL: aL.shoulder, elbowL: aL.elbow, armR: aR.shoulder, elbowR: aR.elbow,
      cape, wpPivot, extraOrb, orbitGroup, bodyMat: tunicMat, shield, spinRing, radRing, handOrb,
    };
  }

  // ==================== 10 MODERN SCULPTED DOTA 2 HEROES ====================
  function createHeroMesh3D(h, shared) {
    if (h.classId === "druid") return buildDruidHero3D(h, shared);
    const g = new THREE.Group();
    const id = h.classId;
    const isRobe = ["pyromancer", "cryomancer", "necromancer", "cleric", "bard", "warlock_h", "shaman_h"].includes(id);

    const skin = matStd(0xe8bf9f, 0.62, 0.04);
    const iron = matStd(0x7c899c, 0.3, 0.82);
    const gold = matStd(0xe8c15e, 0.26, 0.88, { emissive: 0x261804 });
    const leather = matStd(0x5d3d22, 0.78, 0.08);
    const wood = matStd(0x6e4828, 0.82, 0.05);
    const HERO_PALETTES = {
      paladin:     { body: 0xdce2e8, acc: 0xc99c38, cape: 0x16418f, leg: 0xc8d0da, boot: 0x5c4220, arm: 0xd4dae2, pld: 0xd4a63a },
      barbarian:   { body: 0xc99573, acc: 0x5c6370, cape: 0x5c1a14, leg: 0x4f3522, boot: 0x3b2618, arm: 0xc99573, pld: 0x4d5460 },
      assassin:    { body: 0x1a2636, acc: 0x26546b, cape: 0x1b102e, leg: 0x181f2c, boot: 0x142230, arm: 0x1d2d40, pld: 0x265169 },
      archer:      { body: 0x235933, acc: 0x8a5e32, cape: 0x1b4728, leg: 0x3d2a1a, boot: 0x4a2f1a, arm: 0x265e36, pld: 0x7d552c },
      sniper:      { body: 0x614026, acc: 0xc4953b, cape: 0x3b2818, leg: 0x30241c, boot: 0x3d2616, arm: 0x593a22, pld: 0x8f6830 },
      pyromancer:  { body: 0x8f1f14, acc: 0xd99b2e, cape: 0x4d0f0a, leg: 0x3b0c08, boot: 0x2b120e, arm: 0x7d1a10, pld: 0xc98a26 },
      cryomancer:  { body: 0x1e5c9c, acc: 0xdcebf7, cape: 0x164173, leg: 0x143866, boot: 0xe6f2fa, arm: 0x1f5c9c, pld: 0x7bd3f5 },
      stormlord:   { body: 0x1f478a, acc: 0xd9ad3c, cape: 0x142e5c, leg: 0x183466, boot: 0x4a3818, arm: 0x1d407d, pld: 0xd9ad3c },
      necromancer: { body: 0x1b3d30, acc: 0xbac4b8, cape: 0x10241c, leg: 0x12261e, boot: 0x262925, arm: 0x19382c, pld: 0xc2c9be },
      cleric:      { body: 0xede6cf, acc: 0xe8c15e, cape: 0x806626, leg: 0xdcd4be, boot: 0x705622, arm: 0xebe4cc, pld: 0xf2d16b },
      bard:        { body: 0x9e2b7a, acc: 0xf0c954, cape: 0x631e53, leg: 0x521844, boot: 0x422416, arm: 0xa63182, pld: 0xe6be4e },
      templar:     { body: 0xd9dfe8, acc: 0x5ea2ff, cape: 0x263b5e, leg: 0xbfc8d6, boot: 0x4a5568, arm: 0xd4dbe5, pld: 0x7cb4ff },
      viking:      { body: 0x4f6b7a, acc: 0x85e0ff, cape: 0x213f52, leg: 0x3b4952, boot: 0x473322, arm: 0xc99573, pld: 0x8fb8cc },
      monk:        { body: 0xd97a2b, acc: 0xffd166, cape: 0x6e3812, leg: 0x9e531b, boot: 0x52341c, arm: 0xe39e6d, pld: 0xffc857 },
      ranger:      { body: 0x2d633d, acc: 0x9effb5, cape: 0x24472c, leg: 0x3d2e20, boot: 0x47321e, arm: 0x326e44, pld: 0x8a6436 },
      artillerist: { body: 0x5e4736, acc: 0xff9b4d, cape: 0x522b18, leg: 0x3b2c22, boot: 0x2b2019, arm: 0x6b503c, pld: 0xd9843b },
      warlock_h:   { body: 0x36142e, acc: 0xff4da6, cape: 0x421132, leg: 0x260c20, boot: 0x24141f, arm: 0x421838, pld: 0xd93884 },
      geomancer:   { body: 0x6e5a3e, acc: 0xe6c991, cape: 0x4f3e24, leg: 0x4d4030, boot: 0x3b3024, arm: 0x7d684a, pld: 0xb8a178 },
      shaman_h:    { body: 0x22595e, acc: 0x5cf5e8, cape: 0x164245, leg: 0x183c40, boot: 0x3d2e1f, arm: 0x26656b, pld: 0x66e8d9 },
    };
    const pal = HERO_PALETTES[id] || { body: h.cls.color, acc: h.cls.accent, cape: h.cls.capeColor, leg: 0x555c66, boot: 0x402a18, arm: h.cls.color, pld: h.cls.color };

    const bodyMat = matStd(pal.body, id === "paladin" ? 0.34 : 0.44, id === "paladin" || id === "assassin" || id === "stormlord" ? 0.62 : (isRobe ? 0.16 : 0.35));
    const accMat = matStd(pal.acc, 0.34, 0.58);
    const capeMat = matStd(pal.cape, 0.78, 0.08);
    const legMat = matStd(pal.leg, 0.48, id === "paladin" ? 0.52 : 0.25);
    const bootMat = matStd(pal.boot, 0.56, 0.32);
    const armMat = matStd(pal.arm, 0.44, id === "paladin" ? 0.5 : 0.28);
    const pldMat = matStd(pal.pld, 0.32, 0.7);

    // Sleek glowing ground selection ring + double aura rim
    const selRing = new THREE.Mesh(
      shared.ring,
      new THREE.MeshBasicMaterial({ color: h.isAlly ? 0x52b8ff : 0x5eff88, transparent: true, opacity: 0.9 })
    );
    selRing.scale.set(2.55, 1, 2.55); selRing.position.y = 0.14;
    g.add(selRing);

    const sh = new THREE.Mesh(shared.shadowGeo, shared.shadowDiscMat);
    sh.scale.set(2.4, 1, 2.4); sh.position.y = 0.08;
    g.add(sh);

    const rig = new THREE.Group();
    g.add(rig);

    // Articulated 2-segment legs with knee joints!
    const legs = makeCurvedLeg(rig, isRobe ? capeMat : legMat, bootMat, 0.42, 0.78, 0.76, 0.23);

    // Upper body pivot (allows torso twist on slash, lean on sprint, breath on idle!)
    const upper = new THREE.Group();
    upper.position.set(0, 1.56, 0);
    rig.add(upper);

    if (isRobe) {
      // Flowing fluted Lathe mage skirt/robe!
      const skirt = add(rig, lathePts([[1.48, 0.14], [1.28, 0.65], [0.95, 1.25], [0.76, 1.65]], 16), capeMat, 0, 0, 0);
      add(rig, new THREE.TorusGeometry(1.44, 0.09, 6, 18), gold, 0, 0.22, 0, Math.PI / 2);
      skirt.castShadow = true;
    } else {
      // Sculpted armored belt + hanging curved tabard (royal sapphire blue for Paladin!)
      const tabMat = id === "paladin" ? capeMat : bodyMat;
      add(upper, new THREE.TorusGeometry(0.76, 0.16, 8, 16), leather, 0, 0.06, 0, Math.PI / 2);
      add(upper, new THREE.OctahedronGeometry(0.24, 0), gold, 0, 0.06, 0.85);
      add(upper, makeCapePanel(tabMat, 0.96, 1.15), tabMat, 0, 0.02, 0.74, -0.18);
    }

    // Sculpted hourglass/V-taper armored torso (LatheGeometry — zero cube!)
    const torsoScaleX = id === "barbarian" || id === "paladin" ? 1.18 : id === "archer" ? 0.92 : 1.02;
    const torso = add(
      upper,
      lathePts([[0.58, 0.0], [0.54, 0.35], [0.84, 1.12], [0.94, 1.58], [0.72, 1.88], [0.36, 1.98]], 14),
      id === "barbarian" ? skin : bodyMat,
      0, 0.02, 0
    );
    torso.scale.set(torsoScaleX, 1, 0.76);

    // Sculpted Collar / Gorget
    add(upper, new THREE.TorusGeometry(0.62, 0.14, 7, 14), gold, 0, 1.82, 0, Math.PI / 2);

    // Multi-layered Flowing Cape (ripples on run!)
    const cape = new THREE.Group();
    cape.position.set(0, 1.72, -0.58);
    add(cape, makeCapePanel(capeMat, 1.72, id === "archer" || id === "paladin" ? 2.95 : 2.55), capeMat, 0, 0, -0.12, 0.24);
    upper.add(cape);

    // Articulated Arms & Gauntlets
    const aL = makeArm(upper, -1, 0.92 * torsoScaleX, 1.58, isRobe ? capeMat : armMat, id === "paladin" ? gold : bootMat, pldMat);
    const aR = makeArm(upper, 1, 0.92 * torsoScaleX, 1.58, isRobe ? capeMat : armMat, id === "paladin" ? gold : bootMat, pldMat);

    // Head Group (smooth oval skull + neck!)
    const head = new THREE.Group();
    head.position.set(0, 2.48, 0.05);
    upper.add(head);
    add(head, new THREE.CylinderGeometry(0.24, 0.3, 0.42, 10), skin, 0, -0.42, 0);
    const faceMat = id === "necromancer" ? matStd(0xdde6df, 0.65) : id === "assassin" ? matStd(0x231b38, 0.48, 0.25) : skin;
    const skull = add(head, new THREE.SphereGeometry(0.54, 14, 12), faceMat, 0, 0, 0);
    skull.scale.set(0.92, 1.06, 0.98);

    // Weapon Pivot attached to Right Hand
    const wpPivot = new THREE.Group();
    wpPivot.position.set(0.02, -0.5, 0.45);
    aR.elbow.add(wpPivot);

    // Orbiting ambient class runes/embers (for mages & enchanted heroes!)
    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 2.0;
    upper.add(orbitGroup);

    let extraOrb = null;
    let bowArrow = null;
    let offPivot = null;
    if (id === "paladin") {
      // Royal Sapphire Chest Tabard + Golden Eagle Accent!
      add(upper, new THREE.BoxGeometry(0.96, 1.52, 0.96), capeMat, 0, 1.02, 0.2);
      add(upper, new THREE.OctahedronGeometry(0.32, 0), gold, 0, 1.16, 0.7);
      makeAlmondEyes(head, 0xffe478, 0.06, 0.49);
      // Golden braided hair & neatly trimmed beard (leaving face visible!)
      add(head, lathePts([[0.56, 0.14], [0.58, 0.36], [0.4, 0.6], [0.05, 0.66]], 12), matStd(0xd9b04c, 0.52, 0.18), 0, 0.06, -0.06);
      add(head, new THREE.ConeGeometry(0.36, 0.62, 8), matStd(0xc99c38, 0.68), 0, -0.36, 0.26, Math.PI + 0.15);
      // Sculpted Winged Pauldrons
      for (const side of [-1, 1]) {
        const wing = add(side < 0 ? aL.shoulder : aR.shoulder, makeWingGeo(1.15, 0.92), gold, side * 0.42, 0.44, -0.15, 0.2, side * -0.85, side * 0.22);
        wing.scale.setScalar(1.0);
      }
      // Large Ivory & Gold Sun-Cross Kite Shield facing forward-left (readable from above!)
      const shd = add(aL.elbow, makeShieldGeo(1.55, 2.25), matStd(0xe8dfd0, 0.34, 0.22), -0.45, -0.15, 0.58, -0.25, -0.35, 0.08);
      add(shd, new THREE.BoxGeometry(0.24, 1.48, 0.16), gold, 0, 0, 0.1);
      add(shd, new THREE.BoxGeometry(1.02, 0.24, 0.16), gold, 0, 0.12, 0.1);
      // Colossal ornate Ivory & Gold Solar Warhammer!
      add(wpPivot, new THREE.CylinderGeometry(0.1, 0.13, 3.8, 8), wood, 0, 0, 1.35, Math.PI / 2);
      add(wpPivot, lathePts([[0.36, -0.88], [0.66, -0.62], [0.48, 0], [0.66, 0.62], [0.36, 0.88]], 10), gold, 0, 0, 3.05, 0, 0, Math.PI / 2);
      add(wpPivot, new THREE.BoxGeometry(0.55, 0.55, 1.05), matGlow(0xfff09e, 1.1), 0, 0, 3.05, 0, 0, 0, false);
      extraOrb = add(wpPivot, new THREE.OctahedronGeometry(0.32, 0), matGlow(0xffe985, 1.25), 0, 0, 3.78, 0, 0, 0, false);
    } else if (id === "barbarian") {
      makeAlmondEyes(head, 0xffaa42, 0.05, 0.49);
      add(head, lathePts([[0.58, 0], [0.62, 0.25], [0.42, 0.55], [0.05, 0.62]], 12), iron, 0, 0.06, 0);
      // Swept curved Viking horns (TubeGeometry!)
      for (const sx of [-1, 1]) {
        add(head, tube([[sx * 0.46, 0.26, 0], [sx * 0.85, 0.45, 0.1], [sx * 1.05, 0.92, 0.24]], 0.12, 10, 7), matStd(0xece2cc, 0.55));
        add(sx < 0 ? aL.shoulder : aR.shoulder, new THREE.ConeGeometry(0.16, 0.72, 7), iron, sx * 0.25, 0.65, 0, 0, 0, -sx * 0.35);
      }
      // Sculpted Double-Headed Curved Battle Axe
      add(wpPivot, new THREE.CylinderGeometry(0.11, 0.13, 4.1, 8), wood, 0, 0, 1.55, Math.PI / 2);
      const b1 = add(wpPivot, makeAxeHeadGeo(), matStd(0xe3ebf5, 0.2, 0.92), 0, 0, 2.95, Math.PI / 2, 0, 0);
      const b2 = add(wpPivot, makeAxeHeadGeo(), matStd(0xe3ebf5, 0.2, 0.92), 0, 0, 2.95, Math.PI / 2, 0, Math.PI);
      b1.scale.setScalar(0.95); b2.scale.setScalar(0.95);
    } else if (id === "assassin") {
      // Exact Phantom Assassin dark obsidian hood, violet scarf veil, cyan eyes & twin curved energy glaives!
      makeAlmondEyes(head, 0x7df7ff, 0.08, 0.5, 0.2, 0.14);
      add(head, lathePts([[0.62, -0.05], [0.68, 0.22], [0.54, 0.58], [0.05, 0.96]], 12), matStd(0x1d1433, 0.58, 0.28), 0, 0.12, -0.1, -0.26);
      add(head, new THREE.TorusGeometry(0.46, 0.19, 8, 12), matStd(0x281c45, 0.65), 0, -0.22, 0.18, Math.PI / 2 - 0.12);
      // Sharp asymmetric metallic-teal shoulder blades
      for (const sx of [-1, 1]) {
        add(sx < 0 ? aL.shoulder : aR.shoulder, new THREE.ConeGeometry(0.32, 1.05, 4), matStd(0x2d5e73, 0.3, 0.8), sx * 0.42, 0.42, 0, 0, 0, -sx * 0.75);
      }
      // Twin wide curved glowing violet-cyan crescent glaives!
      const gMat = matGlow(0x9b66ff, 1.05);
      const edgeMat = matGlow(0x63ecff, 1.25);
      const g1 = makeSleekSword(wpPivot, gMat, matStd(0x263242, 0.3, 0.8), 3.1, 1);
      g1.scale.set(1.5, 1.25, 1.25);
      add(g1, new THREE.TorusGeometry(1.15, 0.06, 5, 16, Math.PI * 0.95), edgeMat, 0, 0, 1.95, Math.PI / 2, 0, 0.2, false);
      offPivot = new THREE.Group();
      offPivot.position.set(-0.02, -0.5, 0.45);
      aL.elbow.add(offPivot);
      const g2 = makeSleekSword(offPivot, gMat, matStd(0x263242, 0.3, 0.8), 3.0, 1);
      g2.scale.set(1.5, 1.25, 1.25);
      add(g2, new THREE.TorusGeometry(1.1, 0.06, 5, 16, Math.PI * 0.95), edgeMat, 0, 0, 1.9, Math.PI / 2, 0, 0.2, false);
    } else if (id === "archer") {
      makeAlmondEyes(head, 0xa8ffc8, 0.06, 0.49);
      add(head, lathePts([[0.56, 0.0], [0.62, 0.22], [0.46, 0.55], [0.08, 0.85]], 12), capeMat, 0, 0.12, -0.08, -0.28);
      // Curved golden ponytail (TubeGeometry!)
      add(head, tube([[0, 0.05, -0.46], [0.1, -0.35, -0.82], [-0.08, -1.05, -0.95]], 0.16, 10, 8), matStd(0xecd47a, 0.58));
      for (const sx of [-1, 1]) add(head, new THREE.ConeGeometry(0.09, 0.58, 6), skin, sx * 0.58, 0.12, -0.02, 0, 0, -sx * 1.15);
      // Quiver
      add(upper, new THREE.CylinderGeometry(0.22, 0.18, 1.65, 8), leather, -0.36, 1.35, -0.72, 0.16, 0, -0.42);
      // Curved Fantasy Longbow upright in Left Hand (aligned cleanly when bow arm aims forward!)
      const bow = add(aL.elbow, tube([[0, -1.55, -0.2], [0.22, -0.75, 0.48], [0, 0, 0.62], [0.22, 0.75, 0.48], [0, 1.55, -0.2]], 0.085, 16, 7), wood, -0.08, -0.42, 0.46, 0.62, 0, 0);
      add(bow, new THREE.CylinderGeometry(0.022, 0.022, 3.0, 4), new THREE.MeshBasicMaterial({ color: 0xeafff0 }), 0, 0, -0.18, 0, 0, 0, false);
      bowArrow = new THREE.Group();
      add(bowArrow, new THREE.CylinderGeometry(0.04, 0.04, 2.35, 6), matGlow(0x9effb5, 0.9), 0, 0, 0.9, Math.PI / 2, 0, 0, false);
      add(bowArrow, new THREE.ConeGeometry(0.11, 0.36, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0, 2.15, Math.PI / 2, 0, 0, false);
      bowArrow.visible = false;
      bow.add(bowArrow);
    } else if (id === "sniper") {
      makeAlmondEyes(head, 0xffd252, 0.06, 0.49, 0.21, 0.15);
      // Wide-brimmed sculpted sharpshooter hat
      add(head, lathePts([[1.12, 0.32], [0.64, 0.42], [0.56, 0.92], [0.25, 1.05]], 14), leather, 0, 0.02, 0);
      add(head, tube([[-0.42, -0.18, 0.45], [-0.15, -0.25, 0.56], [0, -0.2, 0.58], [0.15, -0.25, 0.56], [0.42, -0.18, 0.45]], 0.11, 10, 6), matStd(0xb5a48a, 0.8));
      // Sleek Brass Arcane Rifle with scope & muzzle
      add(wpPivot, new THREE.CapsuleGeometry(0.14, 1.4, 5, 8), wood, 0, 0.05, 0.65, Math.PI / 2);
      add(wpPivot, new THREE.CylinderGeometry(0.09, 0.12, 3.3, 10), iron, 0, 0.14, 2.45, Math.PI / 2);
      add(wpPivot, new THREE.CylinderGeometry(0.12, 0.1, 1.05, 10), gold, 0, 0.42, 1.75, Math.PI / 2);
    } else if (id === "pyromancer") {
      makeAlmondEyes(head, 0xfff07a, 0.06, 0.49);
      // Sculpted flame hair crown & high collar
      add(upper, new THREE.TorusGeometry(0.72, 0.18, 7, 14, Math.PI * 1.15), matGlow(0xff6b1f, 0.55), 0, 2.02, -0.12, 0.5, Math.PI, Math.PI);
      add(head, tube([[0, 0.42, -0.1], [0.06, 0.85, -0.32], [-0.08, 1.32, -0.62]], 0.22, 10, 7), matGlow(0xff8424, 0.88));
      extraOrb = makeOrnateStaff(wpPivot, wood, gold, matGlow(0xff7824, 1.35)).orb;
      // 3 Orbiting Fire Embers!
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.OctahedronGeometry(0.24, 0), matGlow(0xff8c2b, 1.3), Math.cos(a) * 1.6, 0.2, Math.sin(a) * 1.6, 0, 0, 0, false);
      }
    } else if (id === "cryomancer") {
      makeAlmondEyes(head, 0x94f0ff, 0.06, 0.49);
      add(head, lathePts([[0.64, -0.05], [0.68, 0.25], [0.46, 0.58], [0.05, 0.72]], 14), matStd(0xe8f6ff, 0.42, 0.15), 0, 0.08, -0.1);
      add(head, new THREE.OctahedronGeometry(0.26, 0), matGlow(0x7be8ff, 1.15), 0, 0.65, 0.36, 0, 0, 0, false);
      extraOrb = makeOrnateStaff(wpPivot, matStd(0x8bc0e0, 0.25, 0.65), matStd(0xd8f4ff, 0.2, 0.7), matGlow(0x7be8ff, 1.35)).orb;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.OctahedronGeometry(0.22, 0), matGlow(0x8ee8ff, 1.15), Math.cos(a) * 1.65, 0.3, Math.sin(a) * 1.65, 0, 0, 0, false);
      }
    } else if (id === "stormlord") {
      makeAlmondEyes(head, 0xfff070, 0.06, 0.49);
      add(head, new THREE.TorusGeometry(0.52, 0.1, 6, 12), gold, 0, 0.42, 0, Math.PI / 2);
      add(head, new THREE.ConeGeometry(0.45, 0.68, 8), matStd(0xedf2ff, 0.65), 0, -0.45, 0.22, Math.PI + 0.18);
      extraOrb = makeOrnateStaff(wpPivot, gold, iron, matGlow(0xffe45c, 1.4)).orb;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.SphereGeometry(0.18, 8, 6), matGlow(0x8fd2ff, 1.35), Math.cos(a) * 1.6, 0.4, Math.sin(a) * 1.6, 0, 0, 0, false);
      }
    } else if (id === "necromancer") {
      makeAlmondEyes(head, 0x56ff9e, 0.08, 0.5, 0.2, 0.14);
      add(head, lathePts([[0.64, -0.02], [0.7, 0.22], [0.54, 0.6], [0.05, 1.05]], 12), matStd(0x132b23, 0.85), 0, 0.1, -0.14, -0.3);
      // Curved bone scythe-staff!
      extraOrb = makeOrnateStaff(wpPivot, matStd(0x4a574f, 0.78), matStd(0xdce6dc, 0.55), matGlow(0x4aff9e, 1.25)).orb;
      add(wpPivot, makeScytheBladeGeo(2.0), matStd(0xc6f2d9, 0.28, 0.75), 0, 3.1, 1.05, 0, Math.PI / 2, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.SphereGeometry(0.18, 8, 6), matGlow(0x52ffa8, 1.2), Math.cos(a) * 1.65, 0.2, Math.sin(a) * 1.65, 0, 0, 0, false);
      }
    } else if (id === "cleric") {
      makeAlmondEyes(head, 0xfff5a8, 0.06, 0.49);
      add(head, new THREE.TorusGeometry(0.68, 0.065, 6, 18), matGlow(0xffe87a, 1.3), 0, 0.42, -0.25, 0.35, 0, 0, false);
      add(head, lathePts([[0.58, 0.0], [0.56, 0.35], [0.35, 0.65], [0.05, 0.72]], 12), matStd(0xede6cf, 0.5), 0, 0.08, -0.05);
      extraOrb = makeOrnateStaff(wpPivot, gold, matStd(0xfff5cf, 0.3, 0.7), matGlow(0xffe87a, 1.4)).orb;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.OctahedronGeometry(0.2, 0), matGlow(0xfff09e, 1.25), Math.cos(a) * 1.65, 0.35, Math.sin(a) * 1.65, 0, 0, 0, false);
      }
    } else if (id === "bard") {
      makeAlmondEyes(head, 0xffd1f0, 0.06, 0.49);
      add(head, lathePts([[0.78, 0.25], [0.56, 0.38], [0.46, 0.78], [0.1, 0.92]], 12), capeMat, 0, 0.04, -0.06, -0.18);
      add(head, tube([[0.38, 0.55, 0.1], [0.68, 0.95, -0.15], [0.85, 1.25, -0.35]], 0.09, 8, 5), matGlow(0xffe07a, 1.0));
      extraOrb = makeOrnateStaff(wpPivot, wood, gold, matGlow(0xff78dc, 1.35)).orb;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.TorusGeometry(0.2, 0.05, 5, 12), matGlow(i % 2 === 0 ? 0xff78dc : 0xffe07a, 1.25), Math.cos(a) * 1.65, 0.3, Math.sin(a) * 1.65, 0.6, a, 0, false);
      }
    } else if (id === "templar") {
      makeAlmondEyes(head, 0x8cc4ff, 0.06, 0.49);
      add(head, lathePts([[0.6, -0.05], [0.62, 0.35], [0.42, 0.65], [0.05, 0.72]], 12), iron, 0, 0.08, 0);
      add(head, new THREE.BoxGeometry(0.14, 0.45, 0.75), matGlow(0x7fb4ff, 0.9), 0, 0.68, 0.05);
      const shd = add(aL.elbow, makeShieldGeo(1.65, 2.4), iron, -0.45, -0.15, 0.58, -0.22, -0.35, 0.06);
      add(shd, new THREE.BoxGeometry(0.22, 1.55, 0.16), matGlow(0x7fb4ff, 1.0), 0, 0, 0.1);
      add(wpPivot, new THREE.CylinderGeometry(0.1, 0.12, 3.6, 8), iron, 0, 0, 1.3, Math.PI / 2);
      add(wpPivot, lathePts([[0.34, -0.78], [0.62, -0.52], [0.46, 0], [0.62, 0.52], [0.34, 0.78]], 10), gold, 0, 0, 2.95, 0, 0, Math.PI / 2);
      extraOrb = add(wpPivot, new THREE.OctahedronGeometry(0.3, 0), matGlow(0xa8d4ff, 1.25), 0, 0, 3.6, 0, 0, 0, false);
    } else if (id === "viking") {
      makeAlmondEyes(head, 0x9be6ff, 0.05, 0.49);
      add(head, lathePts([[0.6, 0], [0.64, 0.28], [0.42, 0.55], [0.05, 0.6]], 12), iron, 0, 0.06, 0);
      add(head, new THREE.ConeGeometry(0.42, 0.68, 8), matStd(0xd99e52, 0.72), 0, -0.44, 0.24, Math.PI + 0.15);
      for (const sx of [-1, 1]) {
        add(head, tube([[sx * 0.46, 0.26, 0], [sx * 0.88, 0.5, 0.1], [sx * 1.12, 0.98, 0.26]], 0.12, 10, 7), matStd(0xece2cc, 0.52));
      }
      add(wpPivot, new THREE.CylinderGeometry(0.11, 0.13, 4.1, 8), wood, 0, 0, 1.55, Math.PI / 2);
      const b1 = add(wpPivot, makeAxeHeadGeo(), matGlow(0x85e0ff, 0.85), 0, 0, 2.95, Math.PI / 2, 0, 0);
      const b2 = add(wpPivot, makeAxeHeadGeo(), matStd(0xdcf0fa, 0.2, 0.9), 0, 0, 2.95, Math.PI / 2, 0, Math.PI);
      b1.scale.setScalar(0.95); b2.scale.setScalar(0.95);
    } else if (id === "monk") {
      makeAlmondEyes(head, 0xffe285, 0.06, 0.49);
      add(head, new THREE.TorusGeometry(0.54, 0.08, 6, 14), gold, 0, 0.25, 0, Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(upper, new THREE.SphereGeometry(0.22, 8, 6), matGlow(0xffcf54, 0.8), Math.cos(a) * 0.78, 1.85, Math.sin(a) * 0.65, 0, 0, 0, false);
      }
      add(wpPivot, new THREE.SphereGeometry(0.32, 10, 8), matGlow(0xffd166, 1.3), 0, 0, 0.5, 0, 0, 0, false);
      add(aL.elbow, new THREE.SphereGeometry(0.32, 10, 8), matGlow(0xffd166, 1.3), 0, -0.45, 0.55, 0, 0, 0, false);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.OctahedronGeometry(0.19, 0), matGlow(0xffbe5c, 1.2), Math.cos(a) * 1.55, 0.2, Math.sin(a) * 1.55, 0, 0, 0, false);
      }
    } else if (id === "ranger") {
      makeAlmondEyes(head, 0x9effb5, 0.06, 0.49);
      add(head, lathePts([[0.58, 0.0], [0.64, 0.24], [0.46, 0.58], [0.06, 0.9]], 12), capeMat, 0, 0.12, -0.08, -0.26);
      add(upper, new THREE.CylinderGeometry(0.24, 0.18, 1.7, 8), leather, -0.36, 1.35, -0.72, 0.16, 0, -0.42);
      const bow = add(aL.elbow, tube([[0, -1.65, -0.2], [0.24, -0.8, 0.5], [0, 0, 0.66], [0.24, 0.8, 0.5], [0, 1.65, -0.2]], 0.095, 16, 7), wood, -0.08, -0.42, 0.46, 0.62, 0, 0);
      add(bow, new THREE.CylinderGeometry(0.025, 0.025, 3.15, 4), new THREE.MeshBasicMaterial({ color: 0xd9ffc2 }), 0, 0, -0.18, 0, 0, 0, false);
      bowArrow = new THREE.Group();
      add(bowArrow, new THREE.CylinderGeometry(0.045, 0.045, 2.35, 6), matGlow(0x9effb5, 0.95), 0, 0, 0.9, Math.PI / 2, 0, 0, false);
      add(bowArrow, new THREE.ConeGeometry(0.12, 0.38, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0, 2.15, Math.PI / 2, 0, 0, false);
      bowArrow.visible = false;
      bow.add(bowArrow);
    } else if (id === "artillerist") {
      makeAlmondEyes(head, 0xffd166, 0.06, 0.49);
      add(head, lathePts([[0.64, 0.0], [0.66, 0.3], [0.44, 0.6], [0.1, 0.72]], 12), leather, 0, 0.08, 0);
      add(head, new THREE.BoxGeometry(0.86, 0.24, 0.28), matGlow(0xff9b4d, 0.8), 0, 0.16, 0.48);
      add(wpPivot, new THREE.CylinderGeometry(0.26, 0.32, 3.6, 12), iron, 0, 0.12, 2.1, Math.PI / 2);
      add(wpPivot, new THREE.TorusGeometry(0.28, 0.06, 6, 14), gold, 0, 0.12, 3.7, 0, 0, 0);
      add(wpPivot, new THREE.SphereGeometry(0.22, 8, 6), matGlow(0xff7824, 1.3), 0, 0.12, 3.85, 0, 0, 0, false);
    } else if (id === "warlock_h") {
      makeAlmondEyes(head, 0xff66b8, 0.06, 0.49);
      for (const sx of [-1, 1]) {
        add(head, tube([[sx * 0.34, 0.32, 0], [sx * 0.72, 0.85, -0.08], [sx * 0.56, 1.35, 0.22]], 0.11, 10, 6), matStd(0x260c20, 0.7));
      }
      extraOrb = makeOrnateStaff(wpPivot, matStd(0x2b1224, 0.7), gold, matGlow(0xff4da6, 1.45)).orb;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.OctahedronGeometry(0.24, 0), matGlow(0xff4da6, 1.35), Math.cos(a) * 1.65, 0.25, Math.sin(a) * 1.65, 0, 0, 0, false);
      }
    } else if (id === "geomancer") {
      makeAlmondEyes(head, 0xffe8a6, 0.06, 0.49);
      add(head, new THREE.DodecahedronGeometry(0.58, 0), matStd(0x8a7252, 0.85, 0.1), 0, 0.15, -0.08);
      extraOrb = makeOrnateStaff(wpPivot, wood, matStd(0x8a7252, 0.8), matGlow(0xe6c991, 1.25)).orb;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        add(orbitGroup, new THREE.DodecahedronGeometry(0.26, 0), matStd(0xb8a178, 0.82), Math.cos(a) * 1.75, 0.2 + (i % 2) * 0.35, Math.sin(a) * 1.75);
      }
    } else if (id === "shaman_h") {
      makeAlmondEyes(head, 0x75fff0, 0.06, 0.49);
      for (const sx of [-0.3, 0, 0.3]) {
        add(head, new THREE.ConeGeometry(0.11, 0.85, 6), matGlow(sx === 0 ? 0xffe07a : 0x5cf5e8, 1.0), sx, 0.72, -0.06, -0.15, 0, sx * 0.5, false);
      }
      extraOrb = makeOrnateStaff(wpPivot, wood, gold, matGlow(0x5cf5e8, 1.4)).orb;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.SphereGeometry(0.19, 8, 6), matGlow(0x75fff0, 1.35), Math.cos(a) * 1.65, 0.35, Math.sin(a) * 1.65, 0, 0, 0, false);
      }
    } else {
      // Druid fallback (main path uses buildDruidHero3D)
      makeAlmondEyes(head, 0xb2ff78, 0.06, 0.49);
      for (const sx of [-1, 1]) {
        add(head, tube([[sx * 0.42, 0.35, 0], [sx * 0.78, 0.75, -0.06], [sx * 1.15, 1.25, 0.1]], 0.075, 10, 6), wood);
        add(head, tube([[sx * 0.72, 0.72, -0.04], [sx * 0.82, 1.15, 0.18]], 0.055, 6, 5), wood);
      }
      add(head, new THREE.ConeGeometry(0.42, 0.65, 8), matStd(0x5c4228, 0.82), 0, -0.42, 0.22, Math.PI + 0.15);
      extraOrb = makeOrnateStaff(wpPivot, wood, matStd(0x52b84d, 0.6), matGlow(0x9eff70, 1.2)).orb;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        add(orbitGroup, new THREE.OctahedronGeometry(0.2, 0), matGlow(0x7aff8c, 1.0), Math.cos(a) * 1.65, 0.25, Math.sin(a) * 1.65, 0, 0, 0, false);
      }
    }

    // Aura / Shield FX meshes
    const shield = new THREE.Group();
    shield.position.y = 2.55; shield.visible = false;
    const shShell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.25, 1),
      new THREE.MeshBasicMaterial({ color: 0xffe478, wireframe: true, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const shRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.45, 0.11, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    shRing.rotation.x = Math.PI / 2.25;
    shield.add(shShell, shRing);
    g.add(shield);

    const spinRing = new THREE.Mesh(
      shared.ring,
      new THREE.MeshBasicMaterial({ color: 0xff7a4d, transparent: true, opacity: 0.78 })
    );
    spinRing.scale.set(6.5, 1, 6.5); spinRing.position.y = 2.1; spinRing.visible = false;
    g.add(spinRing);

    const radRing = new THREE.Mesh(
      shared.ring,
      new THREE.MeshBasicMaterial({ color: 0xffe16b, transparent: true, opacity: 0.35 })
    );
    radRing.scale.set(20.5, 1, 20.5); radRing.position.y = 0.18; radRing.visible = false;
    g.add(radRing);

    return {
      group: g, rig, upper, head,
      legL: legs.legL, kneeL: legs.kneeL, legR: legs.legR, kneeR: legs.kneeR,
      armL: aL.shoulder, elbowL: aL.elbow, armR: aR.shoulder, elbowR: aR.elbow,
      cape, wpPivot, offPivot, bowArrow, extraOrb, orbitGroup, bodyMat, shield, spinRing, radRing,
    };
  }

  // ==================== 12 MODERN SCULPTED CREEPS & 4 BOSSES ====================
  function createEnemyMesh3D(e, shared) {
    const g = new THREE.Group();
    const s = e.r / 15;
    const mat = matStd(e.color, e.kind === "armored" || e.kind === "golem" ? 0.4 : 0.72, e.kind === "armored" ? 0.68 : 0.12, {
      transparent: e.kind === "wraith", opacity: e.kind === "wraith" ? 0.86 : 1,
    });
    const dark = matStd(0x282625, 0.84, 0.12);
    const iron = matStd(0x8894a6, 0.3, 0.82);
    const wood = matStd(0x664424, 0.88);
    const acc = new THREE.MeshBasicMaterial({ color: e.accent });

    const sh = new THREE.Mesh(shared.shadowGeo, shared.shadowDiscMat);
    sh.scale.set(e.r * S * 1.25, 1, e.r * S * 1.25); sh.position.y = 0.08;
    g.add(sh);

    const body = new THREE.Group();
    g.add(body);
    let legL = null, legR = null, kneeL = null, kneeR = null, armL = null, armR = null, wingL = null, wingR = null;
    const spiderLegs = [];

    if (e.kind === "crawler") {
      // Sculpted organic spider carapace + 6 curved TubeGeometry spider legs!
      const abd = add(body, new THREE.SphereGeometry(0.95 * s, 12, 10), mat, 0, 0.9 * s, -0.75 * s);
      abd.scale.set(1.05, 0.78, 1.32);
      const ceph = add(body, new THREE.SphereGeometry(0.62 * s, 10, 8), dark, 0, 0.78 * s, 0.48 * s);
      ceph.scale.set(1.05, 0.8, 1.15);
      makeAlmondEyes(ceph, e.accent, 0.1 * s, 0.55 * s, 0.2 * s, 0.1 * s);
      for (const side of [-1, 1]) {
        add(body, tube([[side * 0.28 * s, 0.65 * s, 0.88 * s], [side * 0.48 * s, 0.55 * s, 1.35 * s], [side * 0.2 * s, 0.52 * s, 1.65 * s]], 0.08 * s, 6, 5), iron);
        for (const dz of [-0.55, 0, 0.45]) {
          const lg = new THREE.Group();
          lg.position.set(side * 0.52 * s, 0.75 * s, dz * s);
          add(lg, tube([[0, 0, 0], [side * 0.85 * s, 0.52 * s, dz * 0.18 * s], [side * 1.45 * s, -0.68 * s, dz * 0.35 * s]], 0.095 * s, 8, 5), dark);
          body.add(lg);
          spiderLegs.push({ lg, side, dz });
        }
      }
    } else if (e.kind === "wolf") {
      // Sleek organic quadruped wolf with Capsule torso, curved tail, snout & 4 articulated legs!
      add(body, new THREE.CapsuleGeometry(0.56 * s, 1.4 * s, 6, 10), mat, 0, 1.32 * s, 0, Math.PI / 2);
      add(body, new THREE.SphereGeometry(0.66 * s, 10, 8), dark, 0, 1.42 * s, 0.65 * s); // neck mane
      const head = new THREE.Group();
      head.position.set(0, 1.72 * s, 1.35 * s);
      body.add(head);
      add(head, new THREE.SphereGeometry(0.46 * s, 10, 8), mat);
      add(head, new THREE.CapsuleGeometry(0.22 * s, 0.48 * s, 4, 8), dark, 0, -0.1 * s, 0.52 * s, Math.PI / 2);
      makeAlmondEyes(head, e.accent, 0.12 * s, 0.42 * s, 0.2 * s, 0.08 * s);
      for (const sx of [-0.26, 0.26]) add(head, new THREE.ConeGeometry(0.14 * s, 0.55 * s, 6), mat, sx * s, 0.48 * s, -0.06 * s, -0.1, 0, -sx * 0.2);
      add(body, tube([[0, 1.38 * s, -1.1 * s], [0, 1.65 * s, -1.7 * s], [0, 1.3 * s, -2.25 * s]], 0.16 * s, 8, 6), dark);
      const makeQuadLeg = (x, z) => {
        const lg = new THREE.Group(); lg.position.set(x * s, 1.05 * s, z * s);
        add(lg, new THREE.CapsuleGeometry(0.15 * s, 0.78 * s, 4, 7), dark, 0, -0.46 * s, 0);
        body.add(lg); return lg;
      };
      legL = makeQuadLeg(-0.42, 0.78);
      legR = makeQuadLeg(0.42, -0.78);
      makeQuadLeg(0.42, 0.78);
      makeQuadLeg(-0.42, -0.78);
    } else if (e.kind === "wraith") {
      // Sculpted flowing phantom cloak + curved hood + skeletal claw arms!
      add(body, lathePts([[1.25 * s, 0.15 * s], [0.95 * s, 1.15 * s], [0.68 * s, 2.3 * s], [0.48 * s, 3.0 * s]], 12), mat, 0, 0.2 * s, 0);
      const hood = add(body, lathePts([[0.64 * s, 0], [0.58 * s, 0.4 * s], [0.1 * s, 1.15 * s]], 10), dark, 0, 3.0 * s, -0.08 * s, -0.22);
      makeAlmondEyes(hood, e.accent, 0.2 * s, 0.48 * s, 0.2 * s, 0.11 * s);
      armL = add(body, new THREE.CapsuleGeometry(0.16 * s, 1.0 * s, 4, 7), mat, -0.85 * s, 2.45 * s, 0.52 * s, -1.15);
      armR = add(body, new THREE.CapsuleGeometry(0.16 * s, 1.0 * s, 4, 7), mat, 0.85 * s, 2.45 * s, 0.52 * s, -1.15);
    } else {
      // Organic Sculpted Humanoid Creeps, Elites & Bosses (Zero Cubes!)
      const legH = 1.25 * s;
      const legs = makeCurvedLeg(body, e.kind === "armored" ? iron : dark, dark, 0.42 * s, legH * 0.52, legH * 0.5, 0.22 * s);
      legL = legs.legL; legR = legs.legR; kneeL = legs.kneeL; kneeR = legs.kneeR;

      const tScale = (e.kind === "golem" || e.boss || e.kind === "orc") ? 1.28 : 0.96;
      const torso = add(body, lathePts([[0.55 * s, 0], [0.52 * s, 0.4 * s], [0.9 * s, 1.28 * s], [0.82 * s, 1.78 * s], [0.32 * s, 1.9 * s]], 12), mat, 0, legH, 0);
      torso.scale.set(tScale, 1, 0.8);

      const defId = (e.def && e.def.id) || e.defId || "";
      if (e.kind === "golem" || defId === "boss_ignaroth") {
        add(torso, new THREE.OctahedronGeometry(0.46 * s, 0), acc, 0, 1.1 * s, 0.62 * s, 0, 0, 0, false);
      }

      const head = new THREE.Group();
      head.position.set(0, legH + 2.28 * s, 0.08 * s);
      body.add(head);
      const skull = add(head, new THREE.SphereGeometry(0.54 * s, 12, 10), e.kind === "ranged" ? matStd(0xe4e2d8) : mat);
      skull.scale.set(0.95, 1.04, 1.0);
      makeAlmondEyes(head, e.accent, 0.06 * s, 0.48 * s, 0.2 * s, 0.11 * s);

      const aL = makeArm(body, -1, 0.88 * tScale * s, legH + 1.56 * s, mat, e.kind === "armored" ? iron : dark, e.kind === "armored" || e.boss ? iron : mat, 1.15 * s, 0.2 * s);
      const aR = makeArm(body, 1, 0.88 * tScale * s, legH + 1.56 * s, mat, e.kind === "armored" ? iron : dark, e.kind === "armored" || e.boss ? iron : mat, 1.15 * s, 0.2 * s);
      armL = aL.shoulder; armR = aR.shoulder;

      if (e.kind === "goblin") {
        for (const sx of [-1, 1]) add(head, new THREE.ConeGeometry(0.12 * s, 0.62 * s, 5), mat, sx * 0.58 * s, 0.08 * s, 0, 0, 0, -sx * 1.25);
        makeSleekSword(aR.elbow, iron, wood, 1.55 * s, 1);
      } else if (e.kind === "orc") {
        for (const sx of [-1, 1]) add(head, new THREE.ConeGeometry(0.08 * s, 0.36 * s, 5), matStd(0xf0e8d0), sx * 0.22 * s, -0.22 * s, 0.44 * s);
        add(aR.elbow, makeAxeHeadGeo(), iron, 0.08 * s, -0.25 * s, 0.9 * s, Math.PI / 2, 0, 0);
      } else if (e.kind === "ranged") {
        add(head, lathePts([[0.58 * s, 0], [0.52 * s, 0.38 * s], [0.06 * s, 1.05 * s]], 8), dark, 0, 0.1 * s, -0.08 * s, -0.25);
        add(aL.elbow, tube([[0, -1.1 * s, -0.15 * s], [0.16 * s, 0, 0.42 * s], [0, 1.1 * s, -0.15 * s]], 0.065 * s, 10, 6), wood, -0.15 * s, -0.1 * s, 0.25 * s);
      } else if (e.kind === "armored") {
        add(head, new THREE.TorusGeometry(0.32 * s, 0.12 * s, 6, 12, Math.PI), matStd(0xc93b3b), 0, 0.52 * s, 0, 0, Math.PI / 2);
        const shd = add(aL.elbow, makeShieldGeo(1.0 * s, 1.55 * s), iron, -0.28 * s, -0.15 * s, 0.36 * s, 0, -Math.PI / 2, 0);
        shd.castShadow = true;
        makeSleekSword(aR.elbow, matStd(0xdde4ee, 0.22, 0.9), wood, 2.35 * s, 0);
      } else if (e.kind === "shaman") {
        add(head, new THREE.CylinderGeometry(0.55 * s, 0.42 * s, 0.95 * s, 6), matStd(0x8c5630), 0, 0.08 * s, 0.36 * s);
        for (const sx of [-0.25, 0, 0.25]) add(head, new THREE.ConeGeometry(0.11 * s, 0.72 * s, 6), acc, sx * s, 0.78 * s, 0.15 * s);
        makeOrnateStaff(aR.elbow, wood, iron, matGlow(0x66ffaa, 1.15), 3.4 * s);
      } else if (e.kind === "warlock") {
        for (const sx of [-1, 1]) add(head, tube([[sx * 0.32 * s, 0.3 * s, 0], [sx * 0.62 * s, 0.72 * s, -0.05 * s], [sx * 0.48 * s, 1.08 * s, 0.2 * s]], 0.1 * s, 8, 5), dark);
        add(aR.elbow, new THREE.OctahedronGeometry(0.38 * s, 0), matGlow(0xff66d9, 1.25), 0.1 * s, -0.25 * s, 0.7 * s, 0, 0, 0, false);
      } else if (e.kind === "bomber") {
        const keg = add(body, new THREE.CylinderGeometry(0.58 * s, 0.58 * s, 1.28 * s, 10), matStd(0x8f3320), 0, legH + 3.05 * s, 0.12 * s, 0, 0, Math.PI / 2);
        add(keg, new THREE.SphereGeometry(0.24 * s, 8, 6), matGlow(0xffe066, 1.5), 0, 0.56 * s, 0.5 * s, 0, 0, 0, false);
      } else if (e.kind === "demon" || e.boss) {
        for (const sx of [-1, 1]) {
          add(head, tube([[sx * 0.36 * s, 0.32 * s, 0], [sx * 0.78 * s, 0.78 * s, -0.1 * s], [sx * 0.96 * s, 1.25 * s, 0.25 * s]], 0.15 * s, 10, 6), dark);
        }
        if (e.kind === "demon" || defId === "boss_azazel") {
          const wMat = matStd(defId === "boss_azazel" ? 0x380f40 : 0x73141c, 0.58, 0.2, { side: THREE.DoubleSide });
          wingL = add(body, makeWingGeo(2.8 * s, 2.2 * s), wMat, -0.45 * s, legH + 1.5 * s, -0.58 * s, 0, Math.PI - 0.35, 0.15);
          wingR = add(body, makeWingGeo(2.8 * s, 2.2 * s), wMat, 0.45 * s, legH + 1.5 * s, -0.58 * s, 0, 0.35, 0.15);
        }
        if (e.boss) {
          add(body, makeCapePanel(dark, 1.9 * s, 2.75 * s), dark, 0, legH + 1.75 * s, -0.72 * s, 0.24);
          add(head, new THREE.TorusGeometry(0.45 * s, 0.1 * s, 6, 12), matGlow(e.accent, 0.95), 0, 0.52 * s, 0, Math.PI / 2);
        }
        makeSleekSword(aR.elbow, matGlow(e.accent, 0.85), dark, 2.85 * s, 0);
      }
    }

    let bossRing = null;
    if (e.boss) {
      bossRing = new THREE.Mesh(shared.ring, new THREE.MeshBasicMaterial({ color: e.accent, transparent: true, opacity: 0.88 }));
      bossRing.scale.set(e.r * S * 1.48, 1, e.r * S * 1.48); bossRing.position.y = 0.2;
      g.add(bossRing);
    }

    const stunHalo = new THREE.Mesh(shared.ring, new THREE.MeshBasicMaterial({ color: 0xffe46b }));
    stunHalo.scale.set(e.r * S * 0.85, 1, e.r * S * 0.85);
    stunHalo.position.y = (e.kind === "crawler" ? 2.1 : 4.2) * s;
    stunHalo.visible = false;
    g.add(stunHalo);

    return { group: g, body, mat, legL, legR, kneeL, kneeR, armL, armR, wingL, wingR, spiderLegs, bossRing, stunHalo };
  }

  function createSummonMesh3D(s, shared) {
    const g = new THREE.Group();
    if (s.kind === "spirit_wolf") {
      const mat = matStd(0x45c496, 0.52, 0.25, { emissive: 0x10402e });
      const dark = matStd(0x1f5e48, 0.7, 0.15);
      const sh = new THREE.Mesh(shared.shadowGeo, shared.shadowDiscMat);
      sh.scale.set(1.5, 1, 1.5); sh.position.y = 0.08;
      g.add(sh);
      add(g, new THREE.CapsuleGeometry(0.56, 1.45, 6, 10), mat, 0, 1.32, 0, Math.PI / 2);
      add(g, new THREE.SphereGeometry(0.64, 10, 8), dark, 0, 1.42, 0.65);
      const head = new THREE.Group(); head.position.set(0, 1.72, 1.38); g.add(head);
      add(head, new THREE.SphereGeometry(0.45, 10, 8), mat);
      add(head, new THREE.CapsuleGeometry(0.22, 0.48, 4, 8), dark, 0, -0.1, 0.5, Math.PI / 2);
      makeAlmondEyes(head, 0xb8ffda, 0.12, 0.42, 0.2, 0.09);
      for (const sx of [-0.26, 0.26]) add(head, new THREE.ConeGeometry(0.14, 0.52, 6), mat, sx, 0.48, -0.06, -0.1, 0, -sx * 0.2);
      add(g, tube([[0, 1.38, -1.1], [0, 1.65, -1.7], [0, 1.3, -2.25]], 0.15, 8, 6), dark);
      const mkL = (x, z) => { const lg = new THREE.Group(); lg.position.set(x, 1.05, z); add(lg, new THREE.CapsuleGeometry(0.15, 0.78, 4, 7), dark, 0, -0.46, 0); g.add(lg); return lg; };
      const legL = mkL(-0.42, 0.78), legR = mkL(0.42, -0.78); mkL(0.42, 0.78); mkL(-0.42, -0.78);
      return { group: g, mat, legL, kneeL: null, legR, kneeR: null, armL: null, armR: null };
    }
    const sc = s.kind === "infernal" ? 1.75 : s.kind === "treant" ? 1.3 : 0.94;
    const baseCol = s.kind === "infernal" ? 0x36201a : s.kind === "treant" ? 0x6b4b28 : 0xdce3dc;
    const mat = matStd(baseCol, 0.72, 0.16);
    const eyeCol = s.kind === "infernal" ? 0x76ff52 : s.kind === "treant" ? 0xffe866 : 0x3aff96;
    const sh = new THREE.Mesh(shared.shadowGeo, shared.shadowDiscMat);
    sh.scale.set(sc * 1.4, 1, sc * 1.4); sh.position.y = 0.08;
    g.add(sh);

    const legs = makeCurvedLeg(g, mat, matStd(0x2d241e), 0.42 * sc, 0.62 * sc, 0.58 * sc, 0.22 * sc);
    const torso = add(g, lathePts([[0.52 * sc, 0], [0.48 * sc, 0.36 * sc], [0.88 * sc, 1.15 * sc], [0.75 * sc, 1.55 * sc]], 10), mat, 0, 1.2 * sc, 0);
    if (s.kind === "infernal") add(torso, new THREE.OctahedronGeometry(0.45 * sc, 0), matGlow(0x76ff52, 1.3), 0, 0.9 * sc, 0.55 * sc, 0, 0, 0, false);
    if (s.kind === "treant") {
      add(g, new THREE.DodecahedronGeometry(0.95 * sc, 1), matStd(0x3e9132), 0, 3.1 * sc, 0);
    } else {
      const head = new THREE.Group(); head.position.set(0, 3.05 * sc, 0.06 * sc); g.add(head);
      add(head, new THREE.SphereGeometry(0.46 * sc, 10, 8), mat);
      makeAlmondEyes(head, eyeCol, 0.06 * sc, 0.42 * sc, 0.18 * sc, 0.1 * sc);
    }
    const aL = makeArm(g, -1, 0.85 * sc, 2.55 * sc, mat, mat, mat, 1.0 * sc, 0.18 * sc);
    const aR = makeArm(g, 1, 0.85 * sc, 2.55 * sc, mat, mat, mat, 1.0 * sc, 0.18 * sc);
    if (s.kind === "skeleton") makeSleekSword(aR.elbow, matStd(0xb5c2cf, 0.35, 0.78), matStd(0x523920), 1.65 * sc, 0);
    return { group: g, mat, legL: legs.legL, kneeL: legs.kneeL, legR: legs.legR, kneeR: legs.kneeR, armL: aL.shoulder, armR: aR.shoulder };
  }

  window.ENFOS.Models3D = { createHeroMesh3D, createEnemyMesh3D, createSummonMesh3D };
})();
