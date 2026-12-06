import * as THREE from 'three';
import {
  createBambooWeaveTexture,
  createChiyaFrothTexture,
  createContactShadowTexture,
  createDhakaWeaveTexture,
  createNewariBrickTexture,
  createRadialAlphaTexture,
  createRadialGlowTexture,
  createRangoliTexture,
  createSelRotiTexture,
  createWoodGrainTexture,
} from './Gift3DTextures';

export interface Gift3DInstance {
  root: THREE.Group;
  cameraPos: THREE.Vector3;
  cameraTarget: THREE.Vector3;
  fogColor: number;
  fogDensity: number;
  keyLightColor: number;
  keyLightIntensity: number;
  rimLightColor: number;
  update: (elapsed: number, delta: number) => void;
  dispose: () => void;
}

class ResourceTracker {
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];

  geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  tex<T extends THREE.Texture>(t: T): T {
    this.texs.push(t);
    return t;
  }

  dispose() {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.texs.length = 0;
  }
}

const _dummy = new THREE.Object3D();

function addContactShadow(tr: ResourceTracker, root: THREE.Group, y = -0.95, radius = 1.6) {
  const tex = tr.tex(createContactShadowTexture());
  const mat = tr.mat(
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  const geo = tr.geo(new THREE.PlaneGeometry(radius * 2, radius * 2));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = -1;
  root.add(mesh);
  return mesh;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// ============================================================================
// 1. HIMALAYAN CHIYA (g_chiya) — Porcelain teacup, saucer, masala froth, cinnamon & 3D steam
// ============================================================================
function buildChiyaScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.92, 1.5);

  const cupGroup = new THREE.Group();
  cupGroup.position.set(0, -0.82, 0);
  root.add(cupGroup);

  const porcelainMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfaf3e8,
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    })
  );
  const goldTrimMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.22,
      metalness: 0.92,
    })
  );

  // Saucer (Lathe)
  const saucerPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.75, 0.02),
    new THREE.Vector2(1.22, 0.16),
    new THREE.Vector2(1.25, 0.2),
    new THREE.Vector2(1.16, 0.21),
    new THREE.Vector2(0.7, 0.09),
    new THREE.Vector2(0, 0.08),
  ];
  const saucer = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(saucerPts, 40)), porcelainMat);
  saucer.castShadow = true;
  saucer.receiveShadow = true;
  cupGroup.add(saucer);

  const saucerRim = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.2, 0.022, 12, 48)), goldTrimMat);
  saucerRim.rotation.x = Math.PI / 2;
  saucerRim.position.y = 0.2;
  cupGroup.add(saucerRim);

  // Cup body (Lathe hollow)
  const cupPts = [
    new THREE.Vector2(0, 0.09),
    new THREE.Vector2(0.46, 0.09),
    new THREE.Vector2(0.68, 0.45),
    new THREE.Vector2(0.78, 1.12),
    new THREE.Vector2(0.72, 1.14),
    new THREE.Vector2(0.6, 0.5),
    new THREE.Vector2(0.4, 0.18),
    new THREE.Vector2(0, 0.18),
  ];
  const cupBody = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(cupPts, 40)), porcelainMat);
  cupBody.castShadow = true;
  cupGroup.add(cupBody);

  // Gold lip rim
  const cupRim = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.75, 0.024, 12, 48)), goldTrimMat);
  cupRim.rotation.x = Math.PI / 2;
  cupRim.position.y = 1.13;
  cupGroup.add(cupRim);

  // Terracotta ornamental band
  const bandMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.45, metalness: 0.12 })
  );
  const cupBand = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.74, 0.69, 0.16, 36, 1, true)), bandMat);
  cupBand.position.y = 0.85;
  cupGroup.add(cupBand);

  // Curved handle
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.72, 0.96, 0),
    new THREE.Vector3(1.12, 0.92, 0),
    new THREE.Vector3(1.1, 0.52, 0),
    new THREE.Vector3(0.64, 0.36, 0),
  ]);
  const handle = new THREE.Mesh(tr.geo(new THREE.TubeGeometry(handleCurve, 24, 0.075, 12, false)), porcelainMat);
  handle.castShadow = true;
  cupGroup.add(handle);

  // Swirling Masala Chiya liquid surface
  const teaTex = tr.tex(createChiyaFrothTexture());
  const teaMat = tr.mat(
    new THREE.MeshStandardMaterial({
      map: teaTex,
      roughness: 0.18,
      metalness: 0.05,
    })
  );
  const teaDisc = new THREE.Mesh(tr.geo(new THREE.CircleGeometry(0.69, 36)), teaMat);
  teaDisc.rotation.x = -Math.PI / 2;
  teaDisc.position.y = 1.02;
  cupGroup.add(teaDisc);

  // Cinnamon stick resting inside cup
  const cinnamonMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x6f3518, roughness: 0.78, metalness: 0.02 })
  );
  const cinnamon = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.055, 0.05, 0.72, 12)), cinnamonMat);
  cinnamon.position.set(-0.28, 1.15, 0.12);
  cinnamon.rotation.set(0.25, 0, 0.62);
  cupGroup.add(cinnamon);

  // Cardamom pod on saucer
  const podMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x6b8e23, roughness: 0.62, metalness: 0.04 })
  );
  const pod = new THREE.Mesh(tr.geo(new THREE.CapsuleGeometry(0.05, 0.1, 6, 10)), podMat);
  pod.position.set(0.92, 0.16, 0.35);
  pod.rotation.set(0.3, 0.5, 1.2);
  cupGroup.add(pod);

  // Volumetric 3D Steam Puffs
  const steamTex = tr.tex(createRadialGlowTexture('rgba(255,248,236,0.9)', 'rgba(255,248,236,0)'));
  const steamMat = tr.mat(
    new THREE.SpriteMaterial({
      map: steamTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      color: 0xfff5e4,
    })
  );
  const steamSprites: { sprite: THREE.Sprite; phase: number; speed: number; radius: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(steamMat.clone());
    tr.mat(sp.material);
    cupGroup.add(sp);
    steamSprites.push({
      sprite: sp,
      phase: (i / 14) * Math.PI * 2,
      speed: 0.48 + (i % 4) * 0.1,
      radius: 0.12 + (i % 3) * 0.1,
    });
  }

  // Warm golden sparkle motes
  const glowTex = tr.tex(createRadialGlowTexture('rgba(255,209,102,1)', 'rgba(255,209,102,0)'));
  const sparkles: THREE.Sprite[] = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(
      tr.mat(
        new THREE.SpriteMaterial({
          map: glowTex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          color: 0xffd166,
        })
      )
    );
    sp.scale.setScalar(0.18);
    root.add(sp);
    sparkles.push(sp);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 1.25, 3.75),
    cameraTarget: new THREE.Vector3(0, 0.15, 0),
    fogColor: 0x1b0f09,
    fogDensity: 0.055,
    keyLightColor: 0xffd9a0,
    keyLightIntensity: 2.8,
    rimLightColor: 0xff9f43,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.65);
      const s = easeOutBack(enter);
      cupGroup.scale.setScalar(Math.max(0.01, s));
      cupGroup.position.y = -0.82 + Math.sin(elapsed * 2.2) * 0.07;
      cupGroup.rotation.y = elapsed * 0.55;
      cupGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.09;
      teaDisc.rotation.z = elapsed * 0.6;

      for (let i = 0; i < steamSprites.length; i++) {
        const item = steamSprites[i];
        const cycle = ((elapsed * item.speed + i / steamSprites.length) % 1);
        item.sprite.position.set(
          Math.sin(cycle * 5 + item.phase) * item.radius,
          1.15 + cycle * 1.45,
          Math.cos(cycle * 4 + item.phase) * item.radius
        );
        const sc = 0.28 + cycle * 0.55;
        item.sprite.scale.set(sc, sc, 1);
        item.sprite.material.opacity = Math.sin(cycle * Math.PI) * 0.45;
      }

      for (let i = 0; i < sparkles.length; i++) {
        const a = elapsed * 1.4 + i * 0.63;
        sparkles[i].position.set(
          Math.cos(a) * (1.2 + (i % 3) * 0.25),
          -0.2 + ((elapsed * 0.4 + i * 0.15) % 1.8),
          Math.sin(a) * 1.1
        );
        const pulse = 0.12 + Math.sin(elapsed * 5 + i) * 0.06;
        sparkles[i].scale.setScalar(pulse);
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 2. CHICKEN MOMO (g_momo) — Bamboo steamer, 5 pleated momos, jhol bowl & shockwave
// ============================================================================
function buildMomoScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.92, 1.75);

  const stageGroup = new THREE.Group();
  stageGroup.position.set(0, -0.65, 0);
  root.add(stageGroup);

  const bambooTex = tr.tex(createBambooWeaveTexture());
  const bambooMat = tr.mat(
    new THREE.MeshStandardMaterial({ map: bambooTex, roughness: 0.72, metalness: 0.04 })
  );
  const bambooRimMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xe3bd74, roughness: 0.55, metalness: 0.05 })
  );

  // Bamboo steamer basket
  const basketPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.12, 0),
    new THREE.Vector2(1.16, 0.46),
    new THREE.Vector2(1.06, 0.46),
    new THREE.Vector2(1.04, 0.12),
    new THREE.Vector2(0, 0.12),
  ];
  const basket = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(basketPts, 40)), bambooMat);
  basket.castShadow = true;
  basket.receiveShadow = true;
  stageGroup.add(basket);

  const rimRing = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.11, 0.05, 10, 44)), bambooRimMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.46;
  stageGroup.add(rimRing);

  // Banana leaf / parchment liner inside steamer
  const leafMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x3b7d3c, roughness: 0.5, metalness: 0.05 })
  );
  const leaf = new THREE.Mesh(tr.geo(new THREE.CircleGeometry(1.0, 32)), leafMat);
  leaf.rotation.x = -Math.PI / 2;
  leaf.position.y = 0.13;
  stageGroup.add(leaf);

  // 5 Sculpted Pleated Momos (plump dome + pinched pleat crown + pleat ribs)
  const doughMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfff3dc,
      roughness: 0.42,
      metalness: 0.02,
      sheen: 0.5,
      sheenColor: new THREE.Color(0xffe5b8),
    })
  );

  const momoPositions: [number, number][] = [
    [0, 0],
    [0.54, 0],
    [-0.54, 0],
    [0, 0.54],
    [0, -0.54],
  ];
  const momoGeo = tr.geo(new THREE.SphereGeometry(0.27, 22, 16));
  const pleatGeo = tr.geo(new THREE.ConeGeometry(0.08, 0.16, 8));
  const momos: THREE.Group[] = [];

  for (const [mx, mz] of momoPositions) {
    const mg = new THREE.Group();
    mg.position.set(mx, 0.25, mz);
    const body = new THREE.Mesh(momoGeo, doughMat);
    body.scale.set(1.05, 0.72, 1.05);
    body.castShadow = true;
    mg.add(body);

    const knob = new THREE.Mesh(pleatGeo, doughMat);
    knob.position.y = 0.2;
    mg.add(knob);

    // 6 radial pleat ridges
    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * Math.PI * 2;
      const rib = new THREE.Mesh(tr.geo(new THREE.CapsuleGeometry(0.025, 0.12, 4, 6)), doughMat);
      rib.position.set(Math.cos(a) * 0.12, 0.12, Math.sin(a) * 0.12);
      rib.rotation.z = -Math.cos(a) * 0.7;
      rib.rotation.x = Math.sin(a) * 0.7;
      mg.add(rib);
    }

    stageGroup.add(mg);
    momos.push(mg);
  }

  // Jhol Achar dipping bowl beside steamer
  const bowlMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x26212e, roughness: 0.25, metalness: 0.15 })
  );
  const bowlPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0.02),
    new THREE.Vector2(0.42, 0.26),
    new THREE.Vector2(0.38, 0.27),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0, 0.08),
  ];
  const jholGroup = new THREE.Group();
  jholGroup.position.set(1.32, 0, 0.45);
  const jholBowl = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(bowlPts, 28)), bowlMat);
  jholGroup.add(jholBowl);

  const jholMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0xff4d1c,
      emissive: 0x6b1400,
      emissiveIntensity: 0.4,
      roughness: 0.14,
    })
  );
  const jholSoup = new THREE.Mesh(tr.geo(new THREE.CircleGeometry(0.36, 24)), jholMat);
  jholSoup.rotation.x = -Math.PI / 2;
  jholSoup.position.y = 0.22;
  jholGroup.add(jholSoup);
  stageGroup.add(jholGroup);

  // Expanding shockwave ring on steamer bounce
  const ringMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: 0xff7b54,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
    })
  );
  const shockRing = new THREE.Mesh(tr.geo(new THREE.RingGeometry(0.9, 1.08, 48)), ringMat);
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = -0.88;
  root.add(shockRing);

  // Steam puffs
  const steamTex = tr.tex(createRadialGlowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'));
  const steamList: { sp: THREE.Sprite; mat: THREE.SpriteMaterial; offset: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const mat = tr.mat(
      new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, color: 0xfff0e0 })
    );
    const sp = new THREE.Sprite(mat);
    stageGroup.add(sp);
    steamList.push({ sp, mat, offset: i / 12 });
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.25, 1.65, 3.85),
    cameraTarget: new THREE.Vector3(0.1, -0.05, 0),
    fogColor: 0x1a0c09,
    fogDensity: 0.05,
    keyLightColor: 0xffe1b8,
    keyLightIntensity: 2.9,
    rimLightColor: 0xff7b54,
    update(elapsed) {
      // Bouncy drop entrance
      const t = Math.min(1, elapsed / 0.75);
      const bounceY = t < 1 ? Math.abs(Math.cos(t * Math.PI * 2.2)) * (1 - t) * 1.4 : 0;
      const squash = t < 0.85 ? 1 - Math.sin(t * Math.PI * 4) * (1 - t) * 0.16 : 1;
      stageGroup.position.y = -0.65 + bounceY + Math.sin(elapsed * 2.4) * 0.04;
      stageGroup.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      stageGroup.rotation.y = elapsed * 0.65;

      // Individual momo jiggle
      for (let i = 0; i < momos.length; i++) {
        momos[i].position.y = 0.25 + Math.max(0, Math.sin(elapsed * 5 + i * 0.8)) * 0.05;
      }

      // Shockwave pulse
      const pulse = (elapsed * 0.9) % 1;
      shockRing.scale.setScalar(0.8 + pulse * 1.45);
      ringMat.opacity = (1 - pulse) * 0.65;

      for (let i = 0; i < steamList.length; i++) {
        const s = steamList[i];
        const cyc = (elapsed * 0.55 + s.offset) % 1;
        const ang = i * 1.4 + cyc * 2.5;
        s.sp.position.set(Math.cos(ang) * 0.45, 0.5 + cyc * 1.35, Math.sin(ang) * 0.45);
        const sc = 0.3 + cyc * 0.5;
        s.sp.scale.set(sc, sc, 1);
        s.mat.opacity = Math.sin(cyc * Math.PI) * 0.42;
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 3. LALIGURANS ROSE (g_rose) — Blooming layered 3D petals + swirling petal rain
// ============================================================================
function buildRoseScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -1.05, 1.3);

  const flowerGroup = new THREE.Group();
  flowerGroup.position.set(0, -0.2, 0);
  root.add(flowerGroup);

  const stemMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x1e6b3a, roughness: 0.55, metalness: 0.05 })
  );
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.85, 0),
    new THREE.Vector3(0.06, -0.4, 0.04),
    new THREE.Vector3(0, 0.1, 0),
  ]);
  const stem = new THREE.Mesh(tr.geo(new THREE.TubeGeometry(stemCurve, 20, 0.055, 10, false)), stemMat);
  flowerGroup.add(stem);

  // Sculpted leaves
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.28, 0.14, 0.48, 0.02);
  leafShape.quadraticCurveTo(0.26, -0.14, 0, 0);
  const leafGeo = tr.geo(
    new THREE.ExtrudeGeometry(leafShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 })
  );
  for (let i = 0; i < 2; i++) {
    const lf = new THREE.Mesh(leafGeo, stemMat);
    lf.position.set(0, -0.45 + i * 0.18, 0);
    lf.rotation.set(0.3, i === 0 ? 0.3 : Math.PI - 0.3, 0.35);
    flowerGroup.add(lf);
  }

  // Golden stamen heart
  const stamenMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.65,
      roughness: 0.28,
    })
  );
  const stamen = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.16, 16, 12)), stamenMat);
  stamen.position.y = 0.25;
  flowerGroup.add(stamen);

  // Curved petal shape
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.bezierCurveTo(0.26, 0.15, 0.34, 0.52, 0, 0.68);
  petalShape.bezierCurveTo(-0.34, 0.52, -0.26, 0.15, 0, 0);
  const petalGeo = tr.geo(
    new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.025,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    })
  );

  const petalMatOuter = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      emissive: 0x3b0518,
      emissiveIntensity: 0.25,
      roughness: 0.35,
      sheen: 0.85,
      sheenColor: new THREE.Color(0xff7aa2),
    })
  );
  const petalMatInner = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf43f5e,
      emissive: 0x4c0519,
      emissiveIntensity: 0.3,
      roughness: 0.3,
      sheen: 0.9,
      sheenColor: new THREE.Color(0xffb3c6),
    })
  );

  const petalPivots: { pivot: THREE.Group; ring: number; baseTilt: number }[] = [];
  const rings = [
    { count: 5, radius: 0.1, tilt: 0.32, scale: 0.72, mat: petalMatInner, y: 0.16 },
    { count: 7, radius: 0.16, tilt: 0.62, scale: 0.95, mat: petalMatInner, y: 0.14 },
    { count: 9, radius: 0.22, tilt: 0.96, scale: 1.16, mat: petalMatOuter, y: 0.12 },
  ];

  rings.forEach((ring, ringIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + ringIdx * 0.4;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(ang) * ring.radius, ring.y, Math.sin(ang) * ring.radius);
      pivot.rotation.y = -ang + Math.PI / 2;

      const mesh = new THREE.Mesh(petalGeo, ring.mat);
      mesh.scale.setScalar(ring.scale);
      mesh.castShadow = true;
      pivot.add(mesh);

      flowerGroup.add(pivot);
      petalPivots.push({ pivot, ring: ringIdx, baseTilt: ring.tilt });
    }
  });

  // Falling 3D Petals
  const fallingMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xf23868, roughness: 0.4, side: THREE.DoubleSide })
  );
  const fallingPetals: { mesh: THREE.Mesh; phase: number; radius: number; speed: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const pm = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(0.16, 0.22)), fallingMat);
    root.add(pm);
    fallingPetals.push({
      mesh: pm,
      phase: (i / 16) * Math.PI * 2,
      radius: 0.75 + (i % 4) * 0.28,
      speed: 0.32 + (i % 3) * 0.1,
    });
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 1.35, 3.35),
    cameraTarget: new THREE.Vector3(0, 0.15, 0),
    fogColor: 0x1a0814,
    fogDensity: 0.055,
    keyLightColor: 0xffd1dc,
    keyLightIntensity: 2.9,
    rimLightColor: 0xf23868,
    update(elapsed) {
      const bloom = Math.min(1, elapsed / 1.15);
      const bloomEased = easeOutBack(bloom);
      flowerGroup.rotation.y = elapsed * 0.55;
      flowerGroup.position.y = -0.2 + Math.sin(elapsed * 2) * 0.06;

      for (const p of petalPivots) {
        const ringDelay = Math.max(0, Math.min(1, (bloomEased - p.ring * 0.12) / 0.88));
        p.pivot.rotation.x = 0.18 + p.baseTilt * ringDelay + Math.sin(elapsed * 2.5 + p.ring) * 0.04;
      }

      for (const fp of fallingPetals) {
        const cyc = (elapsed * fp.speed + fp.phase / (Math.PI * 2)) % 1;
        const angle = fp.phase + elapsed * 1.1;
        fp.mesh.position.set(
          Math.cos(angle) * fp.radius,
          1.4 - cyc * 2.6,
          Math.sin(angle) * fp.radius
        );
        fp.mesh.rotation.set(elapsed * 2.1 + fp.phase, elapsed * 1.6, fp.phase);
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 4. SEL ROTI & ACHAR (g_selroti) — Brass thal plate, stacked Sel Roti rings & achar
// ============================================================================
function buildSelrotiScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.88, 1.65);

  const thalGroup = new THREE.Group();
  thalGroup.position.set(0, -0.68, 0);
  root.add(thalGroup);

  const brassMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6b450,
      roughness: 0.22,
      metalness: 0.88,
      clearcoat: 0.4,
    })
  );
  const thalPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.95, 0.02),
    new THREE.Vector2(1.28, 0.16),
    new THREE.Vector2(1.32, 0.2),
    new THREE.Vector2(1.24, 0.21),
    new THREE.Vector2(0.9, 0.08),
    new THREE.Vector2(0, 0.07),
  ];
  const thal = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(thalPts, 44)), brassMat);
  thal.castShadow = true;
  thalGroup.add(thal);

  const selTex = tr.tex(createSelRotiTexture());
  const selMat = tr.mat(
    new THREE.MeshStandardMaterial({ map: selTex, roughness: 0.52, metalness: 0.08 })
  );

  // 3 Stacked crispy coiled Sel Roti rings
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const torus = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.56 - i * 0.03, 0.13, 18, 42)), selMat);
    torus.rotation.x = Math.PI / 2 + (i === 1 ? 0.08 : i === 2 ? -0.09 : 0);
    torus.rotation.y = i * 0.7;
    torus.position.set((i - 1) * 0.06, 0.22 + i * 0.21, (i % 2 === 0 ? 1 : -1) * 0.05);
    torus.castShadow = true;
    thalGroup.add(torus);
    rings.push(torus);
  }

  // Achar katori cup on the thal
  const katoriPts = [
    new THREE.Vector2(0, 0.08),
    new THREE.Vector2(0.24, 0.09),
    new THREE.Vector2(0.32, 0.28),
    new THREE.Vector2(0.28, 0.28),
    new THREE.Vector2(0.2, 0.12),
    new THREE.Vector2(0, 0.12),
  ];
  const katori = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(katoriPts, 24)), brassMat);
  katori.position.set(0.66, 0.02, 0.42);
  thalGroup.add(katori);

  const acharMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xd9381e, roughness: 0.35, emissive: 0x3b0a02, emissiveIntensity: 0.25 })
  );
  const achar = new THREE.Mesh(tr.geo(new THREE.CircleGeometry(0.27, 20)), acharMat);
  achar.rotation.x = -Math.PI / 2;
  achar.position.set(0.66, 0.27, 0.42);
  thalGroup.add(achar);

  // Orbiting golden shimmer stars
  const glowTex = tr.tex(createRadialGlowTexture('rgba(255,209,102,1)', 'rgba(255,209,102,0)'));
  const stars: THREE.Sprite[] = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(
      tr.mat(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))
    );
    root.add(sp);
    stars.push(sp);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 1.55, 3.65),
    cameraTarget: new THREE.Vector3(0, -0.05, 0),
    fogColor: 0x191005,
    fogDensity: 0.05,
    keyLightColor: 0xffe4a8,
    keyLightIntensity: 2.8,
    rimLightColor: 0xffd166,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.8);
      const e = easeOutBack(enter);
      thalGroup.scale.setScalar(Math.max(0.01, e));
      thalGroup.rotation.y = (1 - enter) * Math.PI * 2 + elapsed * 0.7;
      thalGroup.position.y = -0.68 + Math.sin(elapsed * 2.5) * 0.06;

      for (let i = 0; i < rings.length; i++) {
        rings[i].position.y = 0.22 + i * 0.21 + Math.max(0, Math.sin(elapsed * 4 - i * 0.6)) * 0.06;
      }

      for (let i = 0; i < stars.length; i++) {
        const a = elapsed * 2 + (i / stars.length) * Math.PI * 2;
        stars[i].position.set(Math.cos(a) * 1.45, -0.2 + Math.sin(a * 2) * 0.45, Math.sin(a) * 1.45);
        stars[i].scale.setScalar(0.18 + Math.sin(elapsed * 6 + i) * 0.07);
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 5. BOUDHA LAPHING (g_laphing) — Fiery chili-oil laphing bowl + spice quake
// ============================================================================
function buildLaphingScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.92, 1.6);

  const bowlGroup = new THREE.Group();
  bowlGroup.position.set(0, -0.58, 0);
  root.add(bowlGroup);

  const ceramicMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0x1d1a2b, roughness: 0.2, metalness: 0.1, clearcoat: 0.8 })
  );
  const bowlPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.55, 0.02),
    new THREE.Vector2(1.06, 0.56),
    new THREE.Vector2(1.12, 0.7),
    new THREE.Vector2(1.02, 0.7),
    new THREE.Vector2(0.92, 0.52),
    new THREE.Vector2(0.48, 0.14),
    new THREE.Vector2(0, 0.14),
  ];
  const bowl = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(bowlPts, 36)), ceramicMat);
  bowl.castShadow = true;
  bowlGroup.add(bowl);

  // Crimson chili oil broth
  const oilMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      emissive: 0x5c0707,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      clearcoat: 1,
    })
  );
  const oil = new THREE.Mesh(tr.geo(new THREE.CircleGeometry(0.95, 32)), oilMat);
  oil.rotation.x = -Math.PI / 2;
  oil.position.y = 0.54;
  bowlGroup.add(oil);

  // Golden rolled laphing noodles
  const noodleMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      clearcoat: 0.7,
    })
  );
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const roll = new THREE.Mesh(tr.geo(new THREE.CapsuleGeometry(0.13, 0.34, 8, 12)), noodleMat);
    roll.position.set(Math.cos(ang) * 0.42, 0.58, Math.sin(ang) * 0.42);
    roll.rotation.set(Math.PI / 2, ang + 0.5, 0.15);
    bowlGroup.add(roll);
  }

  // Whole red chili peppers
  const chiliMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.4, roughness: 0.28 })
  );
  for (let i = 0; i < 3; i++) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.14, 0.08, 0.05),
      new THREE.Vector3(0.32, 0.02, 0.1),
    ]);
    const chili = new THREE.Mesh(tr.geo(new THREE.TubeGeometry(curve, 12, 0.05, 8, false)), chiliMat);
    chili.position.set(-0.2 + i * 0.2, 0.68, (i - 1) * 0.18);
    chili.rotation.y = i * 2.1;
    bowlGroup.add(chili);
  }

  // Fiery Shockwave & Embers
  const ringMat = tr.mat(
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
  );
  const shockRing = new THREE.Mesh(tr.geo(new THREE.RingGeometry(0.85, 1.02, 42)), ringMat);
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = -0.88;
  root.add(shockRing);

  const emberTex = tr.tex(createRadialGlowTexture('rgba(255,120,40,1)', 'rgba(255,40,10,0)'));
  const embers: THREE.Sprite[] = [];
  for (let i = 0; i < 18; i++) {
    const sp = new THREE.Sprite(
      tr.mat(new THREE.SpriteMaterial({ map: emberTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))
    );
    root.add(sp);
    embers.push(sp);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 1.55, 3.55),
    cameraTarget: new THREE.Vector3(0, 0.05, 0),
    fogColor: 0x1b0506,
    fogDensity: 0.055,
    keyLightColor: 0xffb38a,
    keyLightIntensity: 2.9,
    rimLightColor: 0xef4444,
    update(elapsed) {
      const quakeAmp = Math.exp(-elapsed * 1.4) * 0.22 + 0.03;
      bowlGroup.position.x = Math.sin(elapsed * 32) * quakeAmp;
      bowlGroup.position.y = -0.58 + Math.abs(Math.sin(elapsed * 8)) * 0.08;
      bowlGroup.rotation.z = Math.cos(elapsed * 26) * quakeAmp * 0.8;
      bowlGroup.rotation.y = elapsed * 0.55;

      const cyc = (elapsed * 1.1) % 1;
      shockRing.scale.setScalar(0.8 + cyc * 1.65);
      ringMat.opacity = (1 - cyc) * 0.75;

      for (let i = 0; i < embers.length; i++) {
        const ec = (elapsed * 0.8 + i / embers.length) % 1;
        const ang = i * 1.9 + ec * 3;
        embers[i].position.set(
          Math.cos(ang) * (0.4 + ec * 0.85),
          -0.2 + ec * 2.1,
          Math.sin(ang) * (0.4 + ec * 0.85)
        );
        embers[i].scale.setScalar(0.24 * (1 - ec * 0.5));
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 6. MARIGOLD GARLAND (g_marigold) — 3D Sayapatri garland pendulum + blossoms
// ============================================================================
function buildMarigoldScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -1.1, 1.4);

  const garlandGroup = new THREE.Group();
  garlandGroup.position.set(0, 0.95, 0);
  root.add(garlandGroup);

  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.05, 0.1, 0),
    new THREE.Vector3(-0.78, -0.75, 0.08),
    new THREE.Vector3(0, -1.25, 0.14),
    new THREE.Vector3(0.78, -0.75, 0.08),
    new THREE.Vector3(1.05, 0.1, 0),
  ]);
  const cordMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }));
  const cord = new THREE.Mesh(tr.geo(new THREE.TubeGeometry(cordCurve, 36, 0.035, 8, false)), cordMat);
  garlandGroup.add(cord);

  const goldMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.45, emissive: 0x78350f, emissiveIntensity: 0.25 })
  );
  const saffronMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, emissive: 0x7c2d12, emissiveIntensity: 0.22 })
  );
  const leafGreen = tr.mat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 }));

  const flowerHeads: THREE.Group[] = [];
  const headGeo1 = tr.geo(new THREE.DodecahedronGeometry(0.17, 1));
  const headGeo2 = tr.geo(new THREE.IcosahedronGeometry(0.13, 0));

  for (let i = 0; i <= 14; i++) {
    const pt = cordCurve.getPointAt(i / 14);
    const fg = new THREE.Group();
    fg.position.copy(pt);
    const m1 = new THREE.Mesh(headGeo1, i % 2 === 0 ? goldMat : saffronMat);
    const m2 = new THREE.Mesh(headGeo2, i % 2 === 0 ? saffronMat : goldMat);
    m2.position.z = 0.06;
    m1.castShadow = true;
    fg.add(m1, m2);

    if (i % 3 === 0) {
      const leaf = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.06, 0.18, 5)), leafGreen);
      leaf.position.set(0, 0.16, 0);
      fg.add(leaf);
    }
    garlandGroup.add(fg);
    flowerHeads.push(fg);
  }

  // Crimson center tassel
  const tassel = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.11, 0.34, 12)), cordMat);
  tassel.position.set(0, -1.52, 0.14);
  garlandGroup.add(tassel);

  // Floating blossoms
  const floaters: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const fl = new THREE.Mesh(tr.geo(new THREE.OctahedronGeometry(0.08, 0)), i % 2 === 0 ? goldMat : saffronMat);
    root.add(fl);
    floaters.push(fl);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.35, 3.65),
    cameraTarget: new THREE.Vector3(0, 0.0, 0),
    fogColor: 0x1c1104,
    fogDensity: 0.05,
    keyLightColor: 0xffe59e,
    keyLightIntensity: 2.9,
    rimLightColor: 0xfbbf24,
    update(elapsed) {
      const drop = Math.min(1, elapsed / 0.7);
      garlandGroup.position.y = 0.95 + (1 - easeOutBack(drop)) * 1.4;
      garlandGroup.rotation.z = Math.sin(elapsed * 2.1) * 0.12;
      garlandGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.35;

      for (let i = 0; i < flowerHeads.length; i++) {
        flowerHeads[i].rotation.z = elapsed * 1.2 + i;
      }

      for (let i = 0; i < floaters.length; i++) {
        const cyc = (elapsed * 0.36 + i / floaters.length) % 1;
        const a = elapsed * 1.1 + i * 0.9;
        floaters[i].position.set(Math.cos(a) * 1.25, 1.3 - cyc * 2.5, Math.sin(a) * 0.95);
        floaters[i].rotation.set(elapsed * 2, elapsed * 1.4, i);
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 7. KHUKURI CHARM (g_khukuri) — Twin curved steel blades clashing in X + sparks
// ============================================================================
function buildKhukuriScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -1.0, 1.5);

  const woodTex = tr.tex(createWoodGrainTexture('#4e2310', '#260e04'));
  const steelMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.96,
      clearcoat: 0.6,
    })
  );
  const brassMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.9 })
  );
  const handleMat = tr.mat(
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.52, metalness: 0.08 })
  );

  // Curved Khukuri Blade shape
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.06);
  bladeShape.quadraticCurveTo(0.45, -0.02, 0.85, 0.24);
  bladeShape.quadraticCurveTo(1.22, 0.42, 1.52, 0.14);
  bladeShape.quadraticCurveTo(1.1, -0.18, 0.55, -0.16);
  bladeShape.quadraticCurveTo(0.22, -0.14, 0, -0.06);

  const bladeGeo = tr.geo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 2,
    })
  );

  function makeKhukuri(): THREE.Group {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(bladeGeo, steelMat);
    blade.position.set(0.05, 0, -0.02);
    blade.castShadow = true;
    g.add(blade);

    const bolster = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 16)), brassMat);
    bolster.rotation.z = Math.PI / 2;
    bolster.position.set(-0.02, -0.06, 0);
    g.add(bolster);

    const handle = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.075, 0.095, 0.52, 16)), handleMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(-0.34, -0.06, 0);
    g.add(handle);

    const pommel = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.11, 0.08, 0.08, 16)), brassMat);
    pommel.rotation.z = Math.PI / 2;
    pommel.position.set(-0.62, -0.06, 0);
    g.add(pommel);

    // Center offset so rotation pivots nicely around blade midpoint
    const wrapper = new THREE.Group();
    g.position.set(-0.45, 0, 0);
    wrapper.add(g);
    return wrapper;
  }

  const leftSword = makeKhukuri();
  const rightSword = makeKhukuri();
  rightSword.scale.x = -1;

  const emblemGroup = new THREE.Group();
  emblemGroup.add(leftSword, rightSword);
  root.add(emblemGroup);

  // Center golden Gorkha Crest Shield
  const shieldMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xffd166, roughness: 0.2, metalness: 0.92, clearcoat: 0.5 })
  );
  const crest = new THREE.Mesh(tr.geo(new THREE.OctahedronGeometry(0.24, 0)), shieldMat);
  crest.scale.set(1, 1.25, 0.45);
  emblemGroup.add(crest);

  // Clash Shockwave & Cyan Sparks
  const ringMat = tr.mat(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  const shockRing = new THREE.Mesh(tr.geo(new THREE.RingGeometry(0.3, 0.42, 42)), ringMat);
  root.add(shockRing);

  const sparkTex = tr.tex(createRadialGlowTexture('rgba(56,189,248,1)', 'rgba(56,189,248,0)'));
  const sparks: { sp: THREE.Sprite; dir: THREE.Vector3 }[] = [];
  for (let i = 0; i < 18; i++) {
    const sp = new THREE.Sprite(
      tr.mat(new THREE.SpriteMaterial({ map: sparkTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))
    );
    sp.scale.setScalar(0.22);
    const ang = (i / 18) * Math.PI * 2;
    sparks.push({
      sp,
      dir: new THREE.Vector3(Math.cos(ang), Math.sin(ang), ((i % 3) - 1) * 0.35).normalize(),
    });
    root.add(sp);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.35, 3.65),
    cameraTarget: new THREE.Vector3(0, 0, 0),
    fogColor: 0x080d18,
    fogDensity: 0.05,
    keyLightColor: 0xdbeafe,
    keyLightIntensity: 3.0,
    rimLightColor: 0x38bdf8,
    update(elapsed) {
      const clashT = Math.min(1, elapsed / 0.52);
      const slide = (1 - easeOutBack(clashT)) * 2.2;
      leftSword.position.set(-slide, slide * 0.45, 0);
      rightSword.position.set(slide, slide * 0.45, 0);
      leftSword.rotation.z = 0.68 + (1 - clashT) * 0.8;
      rightSword.rotation.z = -0.68 - (1 - clashT) * 0.8;

      crest.scale.setScalar(clashT > 0.7 ? easeOutBack((clashT - 0.7) / 0.3) : 0.01);
      emblemGroup.rotation.y = Math.sin(Math.max(0, elapsed - 0.5) * 1.4) * 0.38;

      // Shockwave right after clash
      const afterClash = Math.max(0, elapsed - 0.38);
      const cyc = afterClash < 1.2 ? afterClash / 1.2 : ((afterClash - 1.2) % 1.4) / 1.4;
      shockRing.scale.setScalar(0.4 + cyc * 3.8);
      ringMat.opacity = Math.max(0, (1 - cyc) * 0.85);

      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        const dist = ((afterClash * 1.6 + i * 0.03) % 1.4) * 1.6;
        s.sp.position.copy(s.dir).multiplyScalar(dist);
        s.sp.scale.setScalar(Math.max(0.02, 0.26 * (1 - dist / 2.3)));
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 8. DHAKA TOPI CROWN (g_dhaka) — Palpali Dhaka Topi + gold royal crown & gems
// ============================================================================
function buildDhakaScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.95, 1.5);

  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, -0.2, 0);
  root.add(crownGroup);

  const dhakaTex = tr.tex(createDhakaWeaveTexture());
  const dhakaMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      map: dhakaTex,
      roughness: 0.62,
      sheen: 0.8,
      sheenColor: new THREE.Color(0xffd166),
    })
  );

  // Sculpted Dhaka Topi profile (slightly tilted trapezoidal crown cap)
  const topiShape = new THREE.Shape();
  topiShape.moveTo(-0.78, -0.35);
  topiShape.lineTo(0.78, -0.35);
  topiShape.lineTo(0.62, 0.48);
  topiShape.quadraticCurveTo(0.15, 0.62, -0.66, 0.38);
  topiShape.closePath();

  const topiGeo = tr.geo(
    new THREE.ExtrudeGeometry(topiShape, {
      depth: 0.92,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 4,
    })
  );
  topiGeo.center();
  const topi = new THREE.Mesh(topiGeo, dhakaMat);
  topi.position.y = 0.08;
  topi.castShadow = true;
  crownGroup.add(topi);

  // Royal gold crown circlet around the base
  const goldMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xffd166, roughness: 0.16, metalness: 0.94, clearcoat: 0.6 })
  );
  const circlet = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.78, 0.065, 16, 48)), goldMat);
  circlet.rotation.x = Math.PI / 2;
  circlet.position.y = -0.32;
  crownGroup.add(circlet);

  // 8 Royal Crown Peaks & Gemstones
  const rubyMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf23868, emissive: 0x4c0519, emissiveIntensity: 0.45, roughness: 0.1, metalness: 0.2, clearcoat: 1 })
  );
  const cyanMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0x25f4ee, emissive: 0x064e3b, emissiveIntensity: 0.4, roughness: 0.1, clearcoat: 1 })
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spike = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.08, 0.24, 6)), goldMat);
    spike.position.set(Math.cos(a) * 0.78, -0.18, Math.sin(a) * 0.78);
    crownGroup.add(spike);

    const gem = new THREE.Mesh(tr.geo(new THREE.OctahedronGeometry(0.065, 0)), i % 2 === 0 ? rubyMat : cyanMat);
    gem.position.set(Math.cos(a) * 0.84, -0.32, Math.sin(a) * 0.84);
    crownGroup.add(gem);
  }

  // Velvet Cushion Pedestal
  const cushionMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0x4c1d95, roughness: 0.75, sheen: 0.9, sheenColor: new THREE.Color(0xc084fc) })
  );
  const cushion = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.95, 1.05, 0.25, 32)), cushionMat);
  cushion.position.y = -0.78;
  root.add(cushion);

  // Floating Golden Halo Ring
  const haloMat = tr.mat(
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  const halo = new THREE.Mesh(tr.geo(new THREE.RingGeometry(1.12, 1.24, 48)), haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.75;
  root.add(halo);

  return {
    root,
    cameraPos: new THREE.Vector3(0, 1.15, 3.65),
    cameraTarget: new THREE.Vector3(0, -0.1, 0),
    fogColor: 0x160720,
    fogDensity: 0.05,
    keyLightColor: 0xffe8b6,
    keyLightIntensity: 2.9,
    rimLightColor: 0xffd166,
    update(elapsed) {
      const drop = Math.min(1, elapsed / 0.85);
      crownGroup.position.y = -0.2 + (1 - easeOutBack(drop)) * 1.9 + Math.sin(elapsed * 2.2) * 0.05;
      crownGroup.rotation.y = elapsed * 0.75;
      halo.scale.setScalar(1 + Math.sin(elapsed * 3) * 0.08);
      haloMat.opacity = 0.45 + Math.sin(elapsed * 3) * 0.25;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 9. SWAYAMBHU LANTERNS (g_lantern) — Trio of glowing temple lanterns ascending
// ============================================================================
function buildLanternScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -1.05, 1.5);

  const bronzeMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.35, metalness: 0.8 }));
  const paperMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.45,
    })
  );
  const goldMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.25, metalness: 0.9 }));

  function createLantern(scale: number): THREE.Group {
    const g = new THREE.Group();
    const pts = [
      new THREE.Vector2(0.22, -0.42),
      new THREE.Vector2(0.42, -0.2),
      new THREE.Vector2(0.46, 0.04),
      new THREE.Vector2(0.38, 0.32),
      new THREE.Vector2(0.2, 0.44),
    ];
    const body = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(pts, 12)), paperMat);
    g.add(body);

    const topCap = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.14, 0.26, 0.14, 12)), bronzeMat);
    topCap.position.y = 0.49;
    g.add(topCap);

    const spire = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.08, 0.2, 10)), goldMat);
    spire.position.y = 0.65;
    g.add(spire);

    const botCap = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.24, 0.16, 0.12, 12)), bronzeMat);
    botCap.position.y = -0.46;
    g.add(botCap);

    const tassel = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.02, 0.07, 0.35, 8)), goldMat);
    tassel.position.y = -0.68;
    g.add(tassel);

    g.scale.setScalar(scale);
    return g;
  }

  const lMain = createLantern(1.0);
  const lLeft = createLantern(0.68);
  const lRight = createLantern(0.62);
  root.add(lMain, lLeft, lRight);

  // Warm inner light
  const lanternLight = new THREE.PointLight(0xff9f1c, 3.2, 6);
  lMain.add(lanternLight);

  // Floating embers
  const emberTex = tr.tex(createRadialGlowTexture('rgba(255,209,102,1)', 'rgba(251,146,60,0)'));
  const embers: THREE.Sprite[] = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Sprite(
      tr.mat(new THREE.SpriteMaterial({ map: emberTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))
    );
    root.add(sp);
    embers.push(sp);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.4, 3.85),
    cameraTarget: new THREE.Vector3(0, 0.05, 0),
    fogColor: 0x160a05,
    fogDensity: 0.05,
    keyLightColor: 0xffc875,
    keyLightIntensity: 2.2,
    rimLightColor: 0xfb923c,
    update(elapsed) {
      const rise = Math.min(1, elapsed / 1.2);
      const baseRise = -0.45 + easeOutBack(rise) * 0.55;
      lMain.position.set(0, baseRise + Math.sin(elapsed * 1.9) * 0.1, 0.15);
      lMain.rotation.y = elapsed * 0.45;
      lMain.rotation.z = Math.sin(elapsed * 1.5) * 0.06;

      lLeft.position.set(-1.12, baseRise + 0.18 + Math.cos(elapsed * 1.7) * 0.12, -0.38);
      lLeft.rotation.y = -elapsed * 0.5;
      lLeft.rotation.z = Math.cos(elapsed * 1.6) * 0.08;

      lRight.position.set(1.12, baseRise - 0.06 + Math.sin(elapsed * 2.1 + 1) * 0.12, -0.32);
      lRight.rotation.y = elapsed * 0.4;
      lRight.rotation.z = Math.sin(elapsed * 1.4 + 1) * 0.08;

      lanternLight.intensity = 2.8 + Math.sin(elapsed * 11) * 0.45;

      for (let i = 0; i < embers.length; i++) {
        const cyc = (elapsed * 0.45 + i / embers.length) % 1;
        const ang = i * 1.3 + elapsed * 0.9;
        embers[i].position.set(Math.cos(ang) * 1.35, -1.0 + cyc * 2.4, Math.sin(ang) * 0.9);
        embers[i].scale.setScalar(0.18 * Math.sin(cyc * Math.PI));
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 10. SARANGI ENCORE (g_sarangi) — Carved Nepali Sarangi + bowing + resonance waves
// ============================================================================
function buildSarangiScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -1.08, 1.35);

  const sarangiGroup = new THREE.Group();
  sarangiGroup.position.set(0, -0.05, 0);
  root.add(sarangiGroup);

  const woodTex = tr.tex(createWoodGrainTexture('#6e3315', '#3d1908'));
  const woodMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.36, metalness: 0.06, clearcoat: 0.55 })
  );
  const darkWoodMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x261006, roughness: 0.45, metalness: 0.1 })
  );
  const goldMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.22, metalness: 0.9 })
  );

  // Hourglass carved Sarangi body
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0, -0.82);
  bodyShape.bezierCurveTo(0.42, -0.82, 0.44, -0.35, 0.2, -0.08);
  bodyShape.bezierCurveTo(0.14, 0.05, 0.34, 0.32, 0.3, 0.58);
  bodyShape.quadraticCurveTo(0.2, 0.78, 0, 0.78);
  bodyShape.quadraticCurveTo(-0.2, 0.78, -0.3, 0.58);
  bodyShape.bezierCurveTo(-0.34, 0.32, -0.14, 0.05, -0.2, -0.08);
  bodyShape.bezierCurveTo(-0.44, -0.35, -0.42, -0.82, 0, -0.82);

  const bodyGeo = tr.geo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3,
    })
  );
  bodyGeo.center();
  const body = new THREE.Mesh(bodyGeo, woodMat);
  body.castShadow = true;
  sarangiGroup.add(body);

  // Soundboard parchment belly (lower chamber)
  const parchmentMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xf4e3c1, roughness: 0.65 }));
  const belly = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 24)), parchmentMat);
  belly.rotation.x = Math.PI / 2;
  belly.position.set(0, -0.35, 0.14);
  sarangiGroup.add(belly);

  // Neck + carved pegbox + 4 pegs
  const neck = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.16, 0.45, 0.14)), woodMat);
  neck.position.set(0, 0.95, 0);
  sarangiGroup.add(neck);

  for (let i = 0; i < 4; i++) {
    const peg = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8)), darkWoodMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(i % 2 === 0 ? -0.14 : 0.14, 0.85 + Math.floor(i / 2) * 0.16, 0);
    sarangiGroup.add(peg);
  }

  // Bridge + 4 metallic strings
  const bridge = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.26, 0.04, 0.08)), darkWoodMat);
  bridge.position.set(0, -0.36, 0.18);
  sarangiGroup.add(bridge);

  for (let i = 0; i < 4; i++) {
    const str = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.006, 0.006, 1.55, 6)), goldMat);
    str.position.set(-0.075 + i * 0.05, 0.22, 0.2);
    sarangiGroup.add(str);
  }

  // Horsehair Bow drawing across the strings
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, -0.1, 0.26);
  const bowStick = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.018, 0.014, 1.45, 8)), darkWoodMat);
  bowStick.rotation.z = Math.PI / 2;
  const bowHair = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.008, 0.008, 1.4, 6)), parchmentMat);
  bowHair.rotation.z = Math.PI / 2;
  bowHair.position.y = -0.04;
  bowGroup.add(bowStick, bowHair);
  sarangiGroup.add(bowGroup);

  // Expanding Resonance Rings
  const resRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const mat = tr.mat(
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xa78bfa : 0xffd166, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
    );
    const mesh = new THREE.Mesh(tr.geo(new THREE.RingGeometry(0.32, 0.38, 40)), mat);
    mesh.position.set(0, -0.15, 0.22);
    sarangiGroup.add(mesh);
    resRings.push({ mesh, mat, phase: i / 3 });
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.2, 0.35, 3.65),
    cameraTarget: new THREE.Vector3(0, 0.05, 0),
    fogColor: 0x110724,
    fogDensity: 0.05,
    keyLightColor: 0xe9d5ff,
    keyLightIntensity: 2.8,
    rimLightColor: 0xa78bfa,
    update(elapsed) {
      sarangiGroup.rotation.y = Math.sin(elapsed * 1.2) * 0.42;
      sarangiGroup.rotation.z = Math.sin(elapsed * 1.8) * 0.08;
      sarangiGroup.position.y = -0.05 + Math.sin(elapsed * 2.2) * 0.06;

      // Smooth back-and-forth bowing motion
      bowGroup.position.x = Math.sin(elapsed * 4.2) * 0.42;
      bowGroup.rotation.z = -0.14 + Math.cos(elapsed * 4.2) * 0.08;

      for (const rr of resRings) {
        const cyc = (elapsed * 0.75 + rr.phase) % 1;
        rr.mesh.scale.setScalar(0.8 + cyc * 2.8);
        rr.mat.opacity = (1 - cyc) * 0.7;
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 11. PHEWA YACHT (g_yacht) — Luxury yacht cruising animated 3D Phewa Lake waves
// ============================================================================
function buildYachtScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();

  // Animated Phewa Lake water surface (feathered circular fade for transparent canvas)
  const waterAlphaTex = tr.tex(createRadialAlphaTexture());
  const waterGeo = tr.geo(new THREE.PlaneGeometry(5.6, 4.6, 38, 30));
  waterGeo.rotateX(-Math.PI / 2);
  const waterBasePos = Float32Array.from(waterGeo.attributes.position.array);
  const waterMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5a4,
      emissive: 0x083344,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.25,
      clearcoat: 1.0,
      alphaMap: waterAlphaTex,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.58;
  root.add(waterMesh);

  const yachtGroup = new THREE.Group();
  root.add(yachtGroup);

  const hullMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.16, metalness: 0.1, clearcoat: 0.9 })
  );
  const tealTrimMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x25f4ee, emissive: 0x0d9488, emissiveIntensity: 0.55, roughness: 0.25 })
  );
  const teakMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.55 }));
  const glassMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.3, clearcoat: 1.0 })
  );

  // Sculpted Yacht Hull (Extrude top-down tapered bow)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.15, -0.34);
  hullShape.lineTo(0.65, -0.36);
  hullShape.quadraticCurveTo(1.25, -0.22, 1.45, 0);
  hullShape.quadraticCurveTo(1.25, 0.22, 0.65, 0.36);
  hullShape.lineTo(-1.15, 0.34);
  hullShape.closePath();

  const hullGeo = tr.geo(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    })
  );
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.18;
  hull.castShadow = true;
  yachtGroup.add(hull);

  // Teak Deck
  const deck = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.9, 0.04, 0.54)), teakMat);
  deck.position.set(-0.05, 0.24, 0);
  yachtGroup.add(deck);

  // Cabin + Tinted Wrap-Around Windows
  const cabin = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.15, 0.32, 0.5)), hullMat);
  cabin.position.set(-0.18, 0.4, 0);
  yachtGroup.add(cabin);

  const glassBand = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.18, 0.18, 0.52)), glassMat);
  glassBand.position.set(-0.16, 0.42, 0);
  yachtGroup.add(glassBand);

  // Upper Flybridge + Radar Mast
  const bridge = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.7, 0.12, 0.42)), hullMat);
  bridge.position.set(-0.25, 0.62, 0);
  yachtGroup.add(bridge);

  const mast = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.02, 0.03, 0.48, 8)), tealTrimMat);
  mast.position.set(-0.25, 0.88, 0);
  yachtGroup.add(mast);

  // Glowing Cyan Hull Strip
  const stripe = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.15, 0.045, 0.76)), tealTrimMat);
  stripe.position.set(0.02, 0.08, 0);
  yachtGroup.add(stripe);

  // Wake Spray Particles
  const sprayTex = tr.tex(createRadialGlowTexture('rgba(200,255,255,0.95)', 'rgba(37,244,238,0)'));
  const sprays: THREE.Sprite[] = [];
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(
      tr.mat(new THREE.SpriteMaterial({ map: sprayTex, transparent: true, depthWrite: false }))
    );
    root.add(sp);
    sprays.push(sp);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.4, 1.35, 3.85),
    cameraTarget: new THREE.Vector3(0, -0.05, 0),
    fogColor: 0x051524,
    fogDensity: 0.055,
    keyLightColor: 0xcffafe,
    keyLightIntensity: 2.9,
    rimLightColor: 0x25f4ee,
    update(elapsed) {
      // Animate lake waves
      const pos = waterGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = waterBasePos[i * 3];
        const bz = waterBasePos[i * 3 + 2];
        const wy = Math.sin(bx * 1.4 - elapsed * 3.2) * 0.08 + Math.cos(bz * 1.6 + elapsed * 2.4) * 0.06;
        pos.setY(i, wy);
      }
      pos.needsUpdate = true;
      waterGeo.computeVertexNormals();

      const enter = Math.min(1, elapsed / 1.0);
      yachtGroup.position.set(-2.2 + easeOutBack(enter) * 2.25, -0.52 + Math.sin(elapsed * 3.1) * 0.06, 0);
      yachtGroup.rotation.y = -0.35 + Math.sin(elapsed * 0.8) * 0.14;
      yachtGroup.rotation.z = Math.sin(elapsed * 2.8) * 0.06;
      yachtGroup.rotation.x = Math.cos(elapsed * 2.3) * 0.05;

      for (let i = 0; i < sprays.length; i++) {
        const cyc = (elapsed * 1.3 + i / sprays.length) % 1;
        sprays[i].position.set(
          yachtGroup.position.x - 1.05 - cyc * 1.2,
          -0.5 + Math.sin(cyc * Math.PI) * 0.2,
          ((i % 2 === 0 ? 1 : -1) * (0.25 + cyc * 0.45))
        );
        sprays[i].scale.setScalar(0.18 + cyc * 0.25);
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 12. THAMEL SUPERCAR (g_supercar) — Neon purple supercar drifting + laser streaks
// ============================================================================
function buildSupercarScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();

  // Feathered neon drift pad (fades into transparent overlay)
  const roadAlphaTex = tr.tex(createRadialAlphaTexture());
  const roadMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0x100a1e,
      roughness: 0.28,
      metalness: 0.4,
      alphaMap: roadAlphaTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  const road = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(5.6, 3.8)), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.y = -0.72;
  root.add(road);

  const carGroup = new THREE.Group();
  carGroup.position.set(0, -0.72, 0);
  root.add(carGroup);

  const paintMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7c3aed,
      emissive: 0x2e1065,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    })
  );
  const carbonMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.5 }));
  const glassMat = tr.mat(new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.05, metalness: 0.4, clearcoat: 1 }));
  const cyanNeonMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0x25f4ee }));
  const pinkNeonMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xf23868 }));

  // Sculpted Supercar Side Profile extruded symmetrically
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.32, 0.14);
  bodyShape.lineTo(1.36, 0.12);
  bodyShape.quadraticCurveTo(1.48, 0.22, 1.32, 0.32);
  bodyShape.lineTo(0.55, 0.42);
  bodyShape.quadraticCurveTo(0.1, 0.68, -0.42, 0.66);
  bodyShape.lineTo(-1.12, 0.44);
  bodyShape.lineTo(-1.35, 0.42);
  bodyShape.closePath();

  const bodyGeo = tr.geo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.94,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.05,
      bevelSegments: 2,
    })
  );
  bodyGeo.translate(0, 0, -0.47);
  const chassis = new THREE.Mesh(bodyGeo, paintMat);
  chassis.castShadow = true;
  carGroup.add(chassis);

  // Tinted Canopy
  const canopy = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.92, 0.22, 0.78)), glassMat);
  canopy.position.set(-0.08, 0.54, 0);
  carGroup.add(canopy);

  // Carbon Rear Spoiler Wing
  const wing = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.28, 0.05, 1.12)), carbonMat);
  wing.position.set(-1.26, 0.62, 0);
  carGroup.add(wing);

  // Glowing Cyan Headlights & Pink Taillight Bar + Underglow
  const headlightL = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.08, 0.06, 0.22)), cyanNeonMat);
  headlightL.position.set(1.38, 0.24, 0.34);
  const headlightR = headlightL.clone();
  headlightR.position.z = -0.34;
  carGroup.add(headlightL, headlightR);

  const tailBar = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.06, 0.06, 0.92)), pinkNeonMat);
  tailBar.position.set(-1.38, 0.34, 0);
  carGroup.add(tailBar);

  const underglow = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(2.3, 1.1)), cyanNeonMat);
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.03;
  carGroup.add(underglow);

  // 4 Alloy Wheels
  const tireMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 }));
  const rimMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.92 }));
  const wheels: THREE.Group[] = [];
  const wheelCoords: [number, number][] = [
    [0.82, 0.52],
    [0.82, -0.52],
    [-0.82, 0.52],
    [-0.82, -0.52],
  ];
  for (const [wx, wz] of wheelCoords) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.22, wz);
    const tire = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 20)), tireMat);
    tire.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.13, 0.13, 0.17, 10)), rimMat);
    rim.rotation.x = Math.PI / 2;
    wg.add(tire, rim);
    carGroup.add(wg);
    wheels.push(wg);
  }

  // Supersonic Neon Laser Streaks
  const lasers: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const l = new THREE.Mesh(
      tr.geo(new THREE.BoxGeometry(1.2, 0.025, 0.025)),
      i % 2 === 0 ? cyanNeonMat : pinkNeonMat
    );
    root.add(l);
    lasers.push(l);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(1.1, 1.05, 3.65),
    cameraTarget: new THREE.Vector3(0, -0.25, 0),
    fogColor: 0x0a0414,
    fogDensity: 0.055,
    keyLightColor: 0xe9d5ff,
    keyLightIntensity: 2.8,
    rimLightColor: 0x25f4ee,
    update(elapsed, delta) {
      const driftT = Math.min(1, elapsed / 0.85);
      const ease = easeOutBack(driftT);
      carGroup.position.x = -3.1 + ease * 3.1;
      carGroup.rotation.y = -0.35 + (1 - driftT) * 0.55 + Math.sin(elapsed * 2) * 0.06;
      carGroup.rotation.z = (1 - driftT) * 0.08;

      for (const w of wheels) {
        w.rotation.z -= delta * 18;
      }

      for (let i = 0; i < lasers.length; i++) {
        const cyc = (elapsed * 2.2 + i * 0.24) % 1;
        lasers[i].position.set(3.4 - cyc * 6.8, -0.5 + (i % 4) * 0.34, -0.8 + (i % 3) * 0.65);
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 13. PATAN ROYAL PALACE (g_palace) — 3-tier Newari Pagoda + 3D firework bursts
// ============================================================================
function buildPalaceScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.95, 1.75);

  const palaceGroup = new THREE.Group();
  palaceGroup.position.set(0, -0.88, 0);
  root.add(palaceGroup);

  const brickTex = tr.tex(createNewariBrickTexture());
  const brickMat = tr.mat(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.72, metalness: 0.05 }));
  const stoneMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.82 }));
  const roofGoldMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.9, clearcoat: 0.45 })
  );
  const windowGlowMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.1 })
  );

  // Stepped stone plinth
  const plinth1 = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.1, 0.16, 2.1)), stoneMat);
  plinth1.position.y = 0.08;
  const plinth2 = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.75, 0.14, 1.75)), stoneMat);
  plinth2.position.y = 0.22;
  palaceGroup.add(plinth1, plinth2);

  // 3 Tiered Pagoda Stories & Sloping Roofs
  const tiers = [
    { w: 1.25, h: 0.45, roofR: 1.18, roofH: 0.26, y: 0.5 },
    { w: 0.95, h: 0.38, roofR: 0.92, roofH: 0.24, y: 0.98 },
    { w: 0.65, h: 0.32, roofR: 0.66, roofH: 0.24, y: 1.4 },
  ];
  for (const t of tiers) {
    const wall = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(t.w, t.h, t.w)), brickMat);
    wall.position.y = t.y;
    wall.castShadow = true;
    palaceGroup.add(wall);

    const win = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(t.w * 0.45, t.h * 0.45, t.w + 0.03)), windowGlowMat);
    win.position.y = t.y;
    palaceGroup.add(win);

    const roof = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(t.roofR, t.roofH, 4)), roofGoldMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = t.y + t.h / 2 + t.roofH / 2 - 0.03;
    roof.castShadow = true;
    palaceGroup.add(roof);
  }

  // Golden Gajur Pinnacle Spire
  const gajur = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.11, 0.38, 12)), roofGoldMat);
  gajur.position.y = 1.88;
  palaceGroup.add(gajur);

  // 3D Firework Burst Particles overhead
  const fwTex = tr.tex(createRadialGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'));
  const fwColors = [0xffd166, 0xf23868, 0x25f4ee, 0xc084fc];
  const bursts: { center: THREE.Vector3; phase: number; sprites: { sp: THREE.Sprite; dir: THREE.Vector3 }[] }[] = [];

  for (let b = 0; b < 3; b++) {
    const center = new THREE.Vector3((b - 1) * 1.1, 1.1 + (b % 2) * 0.3, -0.3);
    const sprites: { sp: THREE.Sprite; dir: THREE.Vector3 }[] = [];
    const col = fwColors[b % fwColors.length];
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(
        tr.mat(new THREE.SpriteMaterial({ map: fwTex, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))
      );
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 14);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const dir = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
      root.add(sp);
      sprites.push({ sp, dir });
    }
    bursts.push({ center, phase: b * 0.34, sprites });
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.4, 1.2, 4.15),
    cameraTarget: new THREE.Vector3(0, 0.18, 0),
    fogColor: 0x160a14,
    fogDensity: 0.045,
    keyLightColor: 0xffe19c,
    keyLightIntensity: 2.9,
    rimLightColor: 0xffd166,
    update(elapsed) {
      const rise = Math.min(1, elapsed / 0.9);
      palaceGroup.position.y = -0.88 - (1 - easeOutBack(rise)) * 1.4;
      palaceGroup.rotation.y = elapsed * 0.42;

      for (const b of bursts) {
        const cyc = (elapsed * 0.72 + b.phase) % 1;
        for (const item of b.sprites) {
          item.sp.position.copy(b.center).addScaledVector(item.dir, cyc * 0.95);
          item.sp.position.y -= cyc * cyc * 0.25;
          const sc = Math.sin(cyc * Math.PI) * 0.26;
          item.sp.scale.setScalar(Math.max(0.01, sc));
        }
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 14. SAGARMATHA SUMMIT (g_everest) — Snow-capped Everest massif + descending crown + blizzard
// ============================================================================
function buildEverestScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.98, 1.85);

  const mountainGroup = new THREE.Group();
  mountainGroup.position.set(0, -0.92, 0);
  root.add(mountainGroup);

  const rockMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, flatShading: true }));
  const snowMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.42, sheen: 0.7, sheenColor: new THREE.Color(0xbae6fd), flatShading: true })
  );

  // Main Sagarmatha Peak + Flanking Ridges
  const mainPeak = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(1.15, 1.78, 7)), rockMat);
  mainPeak.position.y = 0.89;
  mountainGroup.add(mainPeak);

  const snowCap = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.66, 1.02, 7)), snowMat);
  snowCap.position.y = 1.28;
  mountainGroup.add(snowCap);

  const leftRidge = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.8, 1.15, 6)), rockMat);
  leftRidge.position.set(-0.82, 0.57, 0.22);
  const leftSnow = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.42, 0.62, 6)), snowMat);
  leftSnow.position.set(-0.82, 0.85, 0.22);
  mountainGroup.add(leftRidge, leftSnow);

  const rightRidge = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.76, 1.05, 6)), rockMat);
  rightRidge.position.set(0.84, 0.52, -0.18);
  const rightSnow = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.38, 0.56, 6)), snowMat);
  rightSnow.position.set(0.84, 0.78, -0.18);
  mountainGroup.add(rightRidge, rightSnow);

  // Descending Golden Summit Crown
  const crownGroup = new THREE.Group();
  const goldMat = tr.mat(new THREE.MeshPhysicalMaterial({ color: 0xffd166, roughness: 0.16, metalness: 0.95, clearcoat: 0.6 }));
  const crownBand = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.32, 0.26, 0.16, 16)), goldMat);
  crownGroup.add(crownBand);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pt = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.06, 0.18, 5)), goldMat);
    pt.position.set(Math.cos(a) * 0.27, 0.15, Math.sin(a) * 0.27);
    crownGroup.add(pt);
  }
  mountainGroup.add(crownGroup);

  // Swirling 3D Blizzard Snow Vortex (InstancedMesh)
  const snowCount = 70;
  const flakeGeo = tr.geo(new THREE.OctahedronGeometry(0.032, 0));
  const flakeMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
  const snowInst = new THREE.InstancedMesh(flakeGeo, flakeMat, snowCount);
  snowInst.frustumCulled = false;
  root.add(snowInst);

  return {
    root,
    cameraPos: new THREE.Vector3(0, 1.05, 4.1),
    cameraTarget: new THREE.Vector3(0, 0.15, 0),
    fogColor: 0x081326,
    fogDensity: 0.048,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 3.0,
    rimLightColor: 0x38bdf8,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.85);
      mountainGroup.scale.setScalar(0.55 + easeOutBack(enter) * 0.45);
      mountainGroup.rotation.y = elapsed * 0.35;

      const crownDrop = Math.min(1, Math.max(0, (elapsed - 0.25) / 0.85));
      crownGroup.position.y = 1.98 + (1 - easeOutBack(crownDrop)) * 1.45 + Math.sin(elapsed * 2.5) * 0.05;
      crownGroup.rotation.y = -elapsed * 1.1;

      for (let i = 0; i < snowCount; i++) {
        const a = elapsed * (1.2 + (i % 4) * 0.25) + i * 0.9;
        const r = 0.75 + (i % 10) * 0.14;
        const cyc = (elapsed * 0.45 + i / snowCount) % 1;
        _dummy.position.set(Math.cos(a) * r, 1.5 - cyc * 2.5, Math.sin(a) * r);
        _dummy.rotation.set(elapsed * 2 + i, elapsed * 1.5, 0);
        _dummy.scale.setScalar(0.7 + (i % 3) * 0.35);
        _dummy.updateMatrix();
        snowInst.setMatrixAt(i, _dummy.matrix);
      }
      snowInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 15. ANNAPURNA GALAXY (g_galaxy) — Cosmic crystal core, Saturnian rings & instanced starfield
// ============================================================================
function buildGalaxyScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();

  const galaxyGroup = new THREE.Group();
  root.add(galaxyGroup);

  const coreMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xa855f7,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.9,
      roughness: 0.12,
      metalness: 0.4,
      clearcoat: 1,
    })
  );
  const core = new THREE.Mesh(tr.geo(new THREE.OctahedronGeometry(0.54, 1)), coreMat);
  galaxyGroup.add(core);

  // Inner glowing halo
  const auraTex = tr.tex(createRadialGlowTexture('rgba(192,132,252,1)', 'rgba(168,85,247,0)'));
  const aura = new THREE.Sprite(
    tr.mat(new THREE.SpriteMaterial({ map: auraTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))
  );
  aura.scale.setScalar(2.4);
  galaxyGroup.add(aura);

  // Twin counter-tilted crystal rings
  const ring1Mat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x25f4ee, emissive: 0x0e7490, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.8, side: THREE.DoubleSide })
  );
  const ring2Mat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xb45309, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.85, side: THREE.DoubleSide })
  );
  const ring1 = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.12, 0.04, 12, 64)), ring1Mat);
  ring1.rotation.set(1.15, 0.3, 0);
  const ring2 = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.42, 0.03, 12, 64)), ring2Mat);
  ring2.rotation.set(-0.95, 0.5, 0.2);
  galaxyGroup.add(ring1, ring2);

  // 3 Orbiting Planets
  const planetColors = [0xf23868, 0x38bdf8, 0xffd166];
  const planets: { mesh: THREE.Mesh; radius: number; speed: number; tilt: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const pm = new THREE.Mesh(
      tr.geo(new THREE.SphereGeometry(0.12 + i * 0.025, 16, 12)),
      tr.mat(new THREE.MeshStandardMaterial({ color: planetColors[i], emissive: planetColors[i], emissiveIntensity: 0.35, roughness: 0.3 }))
    );
    galaxyGroup.add(pm);
    planets.push({ mesh: pm, radius: 0.95 + i * 0.32, speed: 1.5 - i * 0.25, tilt: (i - 1) * 0.45 });
  }

  // Instanced Spiral Starfield (140 stars)
  const starCount = 140;
  const starGeo = tr.geo(new THREE.OctahedronGeometry(0.028, 0));
  const starMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
  stars.frustumCulled = false;
  galaxyGroup.add(stars);

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.95, 3.85),
    cameraTarget: new THREE.Vector3(0, 0, 0),
    fogColor: 0x060212,
    fogDensity: 0.045,
    keyLightColor: 0xe9d5ff,
    keyLightIntensity: 2.6,
    rimLightColor: 0x25f4ee,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.8);
      galaxyGroup.scale.setScalar(easeOutBack(enter));
      core.rotation.y = elapsed * 0.9;
      core.rotation.x = elapsed * 0.45;
      ring1.rotation.z = elapsed * 0.8;
      ring2.rotation.z = -elapsed * 0.65;
      aura.scale.setScalar(2.2 + Math.sin(elapsed * 3) * 0.25);

      for (let i = 0; i < planets.length; i++) {
        const p = planets[i];
        const a = elapsed * p.speed + i * 2.1;
        p.mesh.position.set(Math.cos(a) * p.radius, Math.sin(a) * p.tilt, Math.sin(a) * p.radius);
      }

      for (let i = 0; i < starCount; i++) {
        const arm = i % 3;
        const dist = 0.65 + (i / starCount) * 1.45;
        const a = dist * 2.5 + arm * ((Math.PI * 2) / 3) + elapsed * 0.45;
        _dummy.position.set(Math.cos(a) * dist, Math.sin(dist * 4 + i) * 0.22, Math.sin(a) * dist);
        _dummy.scale.setScalar(0.6 + Math.sin(elapsed * 4 + i) * 0.4);
        _dummy.updateMatrix();
        stars.setMatrixAt(i, _dummy.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 16. DASHAIN TIKA & JAMARA (g_tika_jamara) — Brass Puja Thali, Abir Bowl, Kalash & Jamara Sprouts
// ============================================================================
function buildTikaJamaraScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.94, 1.8);

  const stageGroup = new THREE.Group();
  stageGroup.position.set(0, -0.68, 0);
  root.add(stageGroup);

  const brassMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeeb63c,
      roughness: 0.24,
      metalness: 0.92,
      clearcoat: 0.4,
    })
  );
  const crimsonTikaMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0xd91c3e,
      roughness: 0.65,
      metalness: 0.04,
      emissive: 0x3b0511,
      emissiveIntensity: 0.45,
    })
  );
  const clayMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xa44b2a, roughness: 0.78, metalness: 0.05 })
  );
  const jamaraMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0xb7e44c,
      roughness: 0.45,
      metalness: 0.05,
      side: THREE.DoubleSide,
    })
  );
  const mangoLeafMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0x1e7a3c,
      roughness: 0.38,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );

  // Brass Puja Thali (Lathe)
  const thaliPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.18, 0.02),
    new THREE.Vector2(1.42, 0.14),
    new THREE.Vector2(1.46, 0.18),
    new THREE.Vector2(1.38, 0.19),
    new THREE.Vector2(1.15, 0.08),
    new THREE.Vector2(0, 0.07),
  ];
  const thali = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(thaliPts, 48)), brassMat);
  thali.castShadow = true;
  thali.receiveShadow = true;
  stageGroup.add(thali);

  // Crimson Abir Tika Katori Bowl (front-left)
  const katoriGroup = new THREE.Group();
  katoriGroup.position.set(-0.56, 0.08, 0.44);
  const katoriPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0.02),
    new THREE.Vector2(0.34, 0.16),
    new THREE.Vector2(0.32, 0.18),
    new THREE.Vector2(0.22, 0.06),
    new THREE.Vector2(0, 0.05),
  ];
  const katori = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(katoriPts, 32)), brassMat);
  const abirMound = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.26, 20, 14)), crimsonTikaMat);
  abirMound.scale.set(1, 0.55, 1);
  abirMound.position.y = 0.11;
  katoriGroup.add(katori, abirMound);
  stageGroup.add(katoriGroup);

  // Auspicious Brass Kalash + Mango Leaves + Coconut (back-left)
  const kalashGroup = new THREE.Group();
  kalashGroup.position.set(-0.42, 0.08, -0.46);
  const kalashPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.22, 0.03),
    new THREE.Vector2(0.36, 0.25),
    new THREE.Vector2(0.34, 0.46),
    new THREE.Vector2(0.16, 0.62),
    new THREE.Vector2(0.25, 0.72),
    new THREE.Vector2(0.22, 0.74),
    new THREE.Vector2(0.14, 0.62),
  ];
  const kalash = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(kalashPts, 32)), brassMat);
  kalash.castShadow = true;
  kalashGroup.add(kalash);

  const leafGeo = tr.geo(new THREE.PlaneGeometry(0.16, 0.42));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, mangoLeafMat);
    leaf.position.set(Math.cos(a) * 0.2, 0.78, Math.sin(a) * 0.2);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = -a + Math.PI / 2;
    leaf.rotation.x = 0.78;
    kalashGroup.add(leaf);
  }
  const coconut = new THREE.Mesh(
    tr.geo(new THREE.SphereGeometry(0.18, 20, 16)),
    tr.mat(new THREE.MeshStandardMaterial({ color: 0x6c3d1e, roughness: 0.85, metalness: 0.02 }))
  );
  coconut.scale.set(0.95, 1.15, 0.95);
  coconut.position.y = 0.82;
  kalashGroup.add(coconut);
  stageGroup.add(kalashGroup);

  // Jamara Terracotta Pot + 54 Sprouting Golden-Green Stalks (front-right)
  const jamaraPot = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.42, 0.32, 0.26, 24)), clayMat);
  jamaraPot.position.set(0.48, 0.2, 0.14);
  stageGroup.add(jamaraPot);

  const bladeCount = 54;
  const bladeGeo = tr.geo(new THREE.ConeGeometry(0.026, 0.78, 5));
  bladeGeo.translate(0, 0.39, 0);
  const jamaraBlades = new THREE.InstancedMesh(bladeGeo, jamaraMat, bladeCount);
  jamaraBlades.position.set(0.48, 0.31, 0.14);
  const bladeSeeds = Array.from({ length: bladeCount }, (_, i) => {
    const ring = (i % 4) * 0.085 + 0.04;
    const ang = i * 2.39996;
    return {
      x: Math.cos(ang) * ring,
      z: Math.sin(ang) * ring,
      tiltX: Math.sin(ang) * (0.14 + (i % 3) * 0.06),
      tiltZ: -Math.cos(ang) * (0.14 + (i % 3) * 0.06),
      scaleY: 0.75 + ((i * 19) % 10) * 0.045,
      phase: i * 0.4,
    };
  });
  stageGroup.add(jamaraBlades);

  // Orbiting Tika/Gold blessing sparkles
  const sparkCount = 24;
  const sparkMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const sparks = new THREE.InstancedMesh(tr.geo(new THREE.OctahedronGeometry(0.045, 0)), sparkMat, sparkCount);
  root.add(sparks);

  return {
    root,
    cameraPos: new THREE.Vector3(0.45, 1.55, 3.65),
    cameraTarget: new THREE.Vector3(0, -0.08, 0),
    fogColor: 0x260711,
    fogDensity: 0.045,
    keyLightColor: 0xffdf9e,
    keyLightIntensity: 3.0,
    rimLightColor: 0xf23868,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.68);
      stageGroup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      stageGroup.rotation.y = elapsed * 0.38;

      for (let i = 0; i < bladeCount; i++) {
        const b = bladeSeeds[i];
        const sway = Math.sin(elapsed * 2.4 + b.phase) * 0.08;
        _dummy.position.set(b.x, 0, b.z);
        _dummy.rotation.set(b.tiltX + sway, 0, b.tiltZ + sway * 0.7);
        _dummy.scale.set(1, b.scaleY, 1);
        _dummy.updateMatrix();
        jamaraBlades.setMatrixAt(i, _dummy.matrix);
      }
      jamaraBlades.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < sparkCount; i++) {
        const a = elapsed * 1.15 + (i / sparkCount) * Math.PI * 2;
        const r = 1.2 + Math.sin(elapsed * 2 + i) * 0.25;
        const y = -0.35 + ((elapsed * 0.45 + i / sparkCount) % 1) * 1.55;
        _dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        _dummy.rotation.set(elapsed * 2 + i, elapsed * 3, 0);
        _dummy.scale.setScalar(0.55 + Math.sin(elapsed * 5 + i) * 0.35);
        _dummy.updateMatrix();
        sparks.setMatrixAt(i, _dummy.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 17. TIHAR DIYO & RANGOLI (g_tihar_diyo) — Mandala Rangoli, Clay Diyo, Animated Flame & Sayapatri Petals
// ============================================================================
function buildTiharDiyoScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.92, 1.85);

  const stageGroup = new THREE.Group();
  stageGroup.position.set(0, -0.78, 0);
  root.add(stageGroup);

  const rangoliTex = tr.tex(createRangoliTexture());
  const rangoliMat = tr.mat(
    new THREE.MeshStandardMaterial({
      map: rangoliTex,
      roughness: 0.45,
      metalness: 0.12,
      emissive: 0x3b1206,
      emissiveIntensity: 0.38,
    })
  );
  const rangoliDisc = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(1.56, 1.58, 0.04, 56)), rangoliMat);
  rangoliDisc.receiveShadow = true;
  stageGroup.add(rangoliDisc);

  // Brass & Terracotta Diyo
  const diyoMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      roughness: 0.28,
      metalness: 0.86,
      clearcoat: 0.35,
    })
  );
  const diyoPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.32, 0.02),
    new THREE.Vector2(0.24, 0.1),
    new THREE.Vector2(0.68, 0.32),
    new THREE.Vector2(0.74, 0.38),
    new THREE.Vector2(0.64, 0.39),
    new THREE.Vector2(0.28, 0.18),
    new THREE.Vector2(0, 0.16),
  ];
  const diyo = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(diyoPts, 40)), diyoMat);
  diyo.position.y = 0.04;
  diyo.castShadow = true;
  stageGroup.add(diyo);

  // Golden oil/ghee pool
  const oilMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1,
      emissive: 0x78350f,
      emissiveIntensity: 0.45,
    })
  );
  const oil = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.56, 0.56, 0.02, 32)), oilMat);
  oil.position.y = 0.25;
  stageGroup.add(oil);

  // Wick + Outer/Inner 3D Flame
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, 0.34, 0);
  stageGroup.add(flameGroup);

  const flamePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.16, 0.18),
    new THREE.Vector2(0.18, 0.38),
    new THREE.Vector2(0.08, 0.64),
    new THREE.Vector2(0, 0.84),
  ];
  const outerFlameMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: 0xff8c1a,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const innerFlameMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const outerFlame = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(flamePts, 24)), outerFlameMat);
  const innerFlame = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(flamePts, 20)), innerFlameMat);
  innerFlame.scale.set(0.56, 0.66, 0.56);
  innerFlame.position.y = 0.06;
  flameGroup.add(outerFlame, innerFlame);

  const glowTex = tr.tex(createRadialGlowTexture('rgba(255,214,102,0.9)', 'rgba(255,140,26,0)'));
  const flameHalo = new THREE.Sprite(
    tr.mat(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.72, depthWrite: false }))
  );
  flameHalo.position.set(0, 0.48, 0);
  flameHalo.scale.set(1.85, 1.85, 1);
  flameGroup.add(flameHalo);

  // Orbiting Sayapatri Marigold Petals
  const petalCount = 32;
  const petalMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.42, emissive: 0x7c2d12, emissiveIntensity: 0.25, side: THREE.DoubleSide })
  );
  const petals = new THREE.InstancedMesh(tr.geo(new THREE.SphereGeometry(0.06, 8, 6)), petalMat, petalCount);
  root.add(petals);

  return {
    root,
    cameraPos: new THREE.Vector3(0, 1.48, 3.65),
    cameraTarget: new THREE.Vector3(0, -0.1, 0),
    fogColor: 0x1e0905,
    fogDensity: 0.045,
    keyLightColor: 0xffd166,
    keyLightIntensity: 3.1,
    rimLightColor: 0xf23868,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.65);
      stageGroup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      rangoliDisc.rotation.y = elapsed * 0.22;
      diyo.rotation.y = -elapsed * 0.18;

      const flicker = 1 + Math.sin(elapsed * 14) * 0.08 + Math.cos(elapsed * 23) * 0.05;
      flameGroup.scale.set(1 + Math.sin(elapsed * 11) * 0.04, flicker, 1);
      flameGroup.rotation.z = Math.sin(elapsed * 8.5) * 0.07;
      flameHalo.scale.setScalar(1.75 + Math.sin(elapsed * 10) * 0.18);

      for (let i = 0; i < petalCount; i++) {
        const a = elapsed * 0.9 + (i / petalCount) * Math.PI * 2;
        const r = 1.05 + (i % 3) * 0.22;
        const y = -0.58 + ((elapsed * 0.36 + i / petalCount) % 1) * 1.75;
        _dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        _dummy.rotation.set(elapsed * 2 + i, elapsed * 1.5, i);
        _dummy.scale.set(1.2, 0.35, 0.85);
        _dummy.updateMatrix();
        petals.setMatrixAt(i, _dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 18. HOLI PICHKARI & ABIR (g_holi_abir) — Brass Pichkari, 4 Pigment Bowls & 96 Abir Fountain
// ============================================================================
function buildHoliAbirScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.94, 1.8);

  const stageGroup = new THREE.Group();
  stageGroup.position.set(0, -0.52, 0);
  root.add(stageGroup);

  const brassMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf4c542, roughness: 0.2, metalness: 0.92, clearcoat: 0.4 })
  );
  const dhakaTex = tr.tex(createDhakaWeaveTexture());
  const dhakaBandMat = tr.mat(new THREE.MeshStandardMaterial({ map: dhakaTex, roughness: 0.45 }));

  // Brass Pichkari angled dynamically
  const pichkari = new THREE.Group();
  pichkari.position.set(-0.22, 0.22, 0);
  pichkari.rotation.z = -Math.PI / 5;
  pichkari.rotation.x = 0.22;
  stageGroup.add(pichkari);

  const barrel = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.16, 0.16, 1.35, 28)), brassMat);
  const dhakaSleeve = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.168, 0.168, 0.56, 28)), dhakaBandMat);
  const nozzle = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.12, 0.3, 24)), brassMat);
  nozzle.position.y = 0.82;
  const rod = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.65, 12)), brassMat);
  rod.position.y = -0.92;
  const handleRing = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.14, 0.035, 12, 24)), brassMat);
  handleRing.position.y = -1.26;
  pichkari.add(barrel, dhakaSleeve, nozzle, rod, handleRing);

  // 4 Vibrant Abir Bowls around the base
  const abirColors = [0xf23868, 0xfacc15, 0x25f4ee, 0x22c55e];
  abirColors.forEach((hex, idx) => {
    const angle = (idx / 4) * Math.PI * 2 + Math.PI / 4;
    const bowlGroup = new THREE.Group();
    bowlGroup.position.set(Math.cos(angle) * 0.95, -0.34, Math.sin(angle) * 0.95);
    const bowl = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.28, 0.19, 0.16, 22)), brassMat);
    const mound = new THREE.Mesh(
      tr.geo(new THREE.ConeGeometry(0.24, 0.22, 20)),
      tr.mat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78, emissive: hex, emissiveIntensity: 0.2 }))
    );
    mound.position.y = 0.14;
    bowlGroup.add(bowl, mound);
    stageGroup.add(bowlGroup);
  });

  // 96-particle multicolor swirling Abir burst
  const burstCount = 96;
  const burstGeo = tr.geo(new THREE.DodecahedronGeometry(0.068, 0));
  const burstMat = tr.mat(
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
  );
  const burstMesh = new THREE.InstancedMesh(burstGeo, burstMat, burstCount);
  const color = new THREE.Color();
  for (let i = 0; i < burstCount; i++) {
    color.setHex(abirColors[i % abirColors.length]);
    burstMesh.setColorAt(i, color);
  }
  if (burstMesh.instanceColor) burstMesh.instanceColor.needsUpdate = true;
  root.add(burstMesh);

  return {
    root,
    cameraPos: new THREE.Vector3(0.3, 1.35, 3.7),
    cameraTarget: new THREE.Vector3(0, 0.02, 0),
    fogColor: 0x1e0929,
    fogDensity: 0.04,
    keyLightColor: 0xffffff,
    keyLightIntensity: 3.1,
    rimLightColor: 0x25f4ee,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.6);
      stageGroup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      stageGroup.rotation.y = elapsed * 0.55;
      pichkari.position.y = 0.22 + Math.sin(elapsed * 4.5) * 0.08;

      for (let i = 0; i < burstCount; i++) {
        const life = (elapsed * 0.85 + i / burstCount) % 1;
        const a = i * 2.39996 + elapsed * 1.4;
        const spread = 0.25 + life * 1.45;
        const y = -0.35 + life * 1.9 - life * life * 0.45;
        _dummy.position.set(Math.cos(a) * spread, y, Math.sin(a) * spread);
        _dummy.rotation.set(elapsed * 3 + i, elapsed * 2, i);
        _dummy.scale.setScalar(Math.sin(life * Math.PI) * 1.15);
        _dummy.updateMatrix();
        burstMesh.setMatrixAt(i, _dummy.matrix);
      }
      burstMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 19. CHHATH SURYA ARGHYA (g_chhath_arghya) — Bamboo Soop, Thekuwa, River Ripples & Rising Sun
// ============================================================================
function buildChhathArghyaScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.94, 1.85);

  const sunGroup = new THREE.Group();
  sunGroup.position.set(0, 0.42, -0.85);
  root.add(sunGroup);

  const sunMat = tr.mat(
    new THREE.MeshBasicMaterial({ color: 0xffcf40 })
  );
  const sunSphere = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.54, 32, 24)), sunMat);
  sunGroup.add(sunSphere);

  // 12 rotating solar corona rays
  const rayMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const raysGroup = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const ray = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.09, 0.56, 8)), rayMat);
    ray.position.set(Math.cos(a) * 0.74, Math.sin(a) * 0.74, 0);
    ray.rotation.z = a - Math.PI / 2;
    raysGroup.add(ray);
  }
  sunGroup.add(raysGroup);

  const sunGlowTex = tr.tex(createRadialGlowTexture('rgba(255,214,70,0.85)', 'rgba(255,140,0,0)'));
  const sunHalo = new THREE.Sprite(
    tr.mat(new THREE.SpriteMaterial({ map: sunGlowTex, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false }))
  );
  sunHalo.scale.set(2.9, 2.9, 1);
  sunGroup.add(sunHalo);

  // River Ripples
  const waterMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.14,
      metalness: 0.2,
      clearcoat: 1,
      transparent: true,
      opacity: 0.58,
    })
  );
  const riverRing1 = new THREE.Mesh(tr.geo(new THREE.RingGeometry(0.7, 0.85, 48)), waterMat);
  riverRing1.rotation.x = -Math.PI / 2;
  riverRing1.position.y = -0.82;
  const riverRing2 = new THREE.Mesh(tr.geo(new THREE.RingGeometry(1.15, 1.28, 48)), waterMat);
  riverRing2.rotation.x = -Math.PI / 2;
  riverRing2.position.y = -0.82;
  root.add(riverRing1, riverRing2);

  // Woven Bamboo Soop Tray Offering
  const soopGroup = new THREE.Group();
  soopGroup.position.set(0, -0.34, 0.35);
  soopGroup.rotation.x = 0.24;
  root.add(soopGroup);

  const bambooTex = tr.tex(createBambooWeaveTexture());
  const bambooMat = tr.mat(new THREE.MeshStandardMaterial({ map: bambooTex, roughness: 0.72 }));
  const soopBase = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.86, 0.72, 0.12, 28)), bambooMat);
  soopBase.scale.set(1.15, 1, 0.86);
  soopGroup.add(soopBase);

  // Golden Thekuwa discs inside the Soop
  const thekuwaMat = tr.mat(
    new THREE.MeshStandardMaterial({ map: tr.tex(createSelRotiTexture()), roughness: 0.55 })
  );
  for (let i = 0; i < 4; i++) {
    const tk = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.2, 0.2, 0.065, 16)), thekuwaMat);
    tk.position.set(-0.3 + i * 0.2, 0.1 + (i % 2) * 0.04, (i % 2 === 0 ? 0.12 : -0.1));
    tk.rotation.z = (i - 1.5) * 0.14;
    soopGroup.add(tk);
  }

  // Sugarcane stalks
  const caneMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.45 }));
  for (const offset of [-0.36, 0.36]) {
    const cane = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.055, 0.055, 1.35, 12)), caneMat);
    cane.position.set(offset, 0.32, -0.25);
    cane.rotation.z = offset > 0 ? -0.32 : 0.32;
    cane.rotation.x = -0.28;
    soopGroup.add(cane);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.2, 1.25, 3.75),
    cameraTarget: new THREE.Vector3(0, 0.05, 0),
    fogColor: 0x261205,
    fogDensity: 0.04,
    keyLightColor: 0xffd166,
    keyLightIntensity: 3.1,
    rimLightColor: 0x38bdf8,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.72);
      soopGroup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      soopGroup.position.y = -0.34 + Math.sin(elapsed * 2.1) * 0.06;
      soopGroup.rotation.y = Math.sin(elapsed * 0.8) * 0.24;

      raysGroup.rotation.z = elapsed * 0.45;
      sunGroup.position.y = 0.35 + Math.sin(elapsed * 1.4) * 0.06;
      riverRing1.scale.setScalar(1 + Math.sin(elapsed * 2.4) * 0.08);
      riverRing2.scale.setScalar(1 + Math.cos(elapsed * 2.1) * 0.09);
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 20. STEAMED YOMARI PLATTER (g_yomari) — Sal-Leaf Tapari, 3 Conical Yomaris, Chaku & Steam
// ============================================================================
function buildYomariScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.92, 1.65);

  const stageGroup = new THREE.Group();
  stageGroup.position.set(0, -0.64, 0);
  root.add(stageGroup);

  const leafPlateMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide })
  );
  const brassMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xe6b33c, roughness: 0.24, metalness: 0.9 })
  );
  const doughMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfff8eb,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.28,
      clearcoatRoughness: 0.45,
    })
  );
  const chakuMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0x3f1808, roughness: 0.14, clearcoat: 0.9 })
  );

  // Brass rim + Sal-leaf Tapari base
  const platter = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(1.18, 0.95, 0.12, 36)), brassMat);
  const leafLiner = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(1.1, 0.88, 0.04, 24)), leafPlateMat);
  leafLiner.position.y = 0.06;
  stageGroup.add(platter, leafLiner);

  // Sculpted Yomari Conical-Teardrop Lathe Geometry
  const yomariPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.18, 0.03),
    new THREE.Vector2(0.28, 0.18),
    new THREE.Vector2(0.24, 0.38),
    new THREE.Vector2(0.12, 0.58),
    new THREE.Vector2(0.03, 0.72),
    new THREE.Vector2(0, 0.76),
  ];
  const yomariGeo = tr.geo(new THREE.LatheGeometry(yomariPts, 28));
  const positions = [
    { x: -0.38, z: 0.22, rot: 0.18 },
    { x: 0.36, z: 0.18, rot: -0.2 },
    { x: 0, z: -0.34, rot: 0.08 },
  ];
  positions.forEach((p, idx) => {
    const ym = new THREE.Mesh(yomariGeo, doughMat);
    ym.position.set(p.x, 0.08, p.z);
    ym.rotation.z = p.rot;
    ym.rotation.y = idx * 1.1;
    ym.castShadow = true;
    stageGroup.add(ym);
  });

  // Molten Chaku Bowl
  const chakuBowl = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.26, 0.18, 0.16, 24)), brassMat);
  chakuBowl.position.set(0.02, 0.14, 0.38);
  const chakuTop = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24)), chakuMat);
  chakuTop.position.set(0.02, 0.22, 0.38);
  stageGroup.add(chakuBowl, chakuTop);

  // Rising steam puffs
  const puffTex = tr.tex(createRadialGlowTexture('rgba(255,250,240,0.45)', 'rgba(255,250,240,0)'));
  const puffs = Array.from({ length: 10 }, (_, i) => {
    const sp = new THREE.Sprite(
      tr.mat(new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0.4, depthWrite: false }))
    );
    sp.scale.setScalar(0.45 + (i % 3) * 0.12);
    root.add(sp);
    return { sp, offset: i / 10, xSeed: Math.sin(i * 2.1) * 0.35 };
  });

  return {
    root,
    cameraPos: new THREE.Vector3(0.35, 1.4, 3.55),
    cameraTarget: new THREE.Vector3(0, -0.05, 0),
    fogColor: 0x1b0e08,
    fogDensity: 0.045,
    keyLightColor: 0xfff0d4,
    keyLightIntensity: 2.95,
    rimLightColor: 0xf59e0b,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.62);
      stageGroup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      stageGroup.rotation.y = elapsed * 0.48;

      for (const p of puffs) {
        const life = (elapsed * 0.42 + p.offset) % 1;
        p.sp.position.set(p.xSeed + Math.sin(elapsed * 2 + p.offset * 6) * 0.12, -0.1 + life * 1.45, Math.cos(elapsed + p.offset * 4) * 0.18);
        p.sp.material.opacity = Math.sin(life * Math.PI) * 0.48;
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 21. PASHUPATI SACRED DAMARU (g_damaru_trishul) — Golden Trishul, Hourglass Damaru & Rudraksha Orbit
// ============================================================================
function buildDamaruTrishulScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.95, 1.7);

  const sacredGroup = new THREE.Group();
  sacredGroup.position.set(0, -0.1, 0);
  root.add(sacredGroup);

  const goldMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf4c542, roughness: 0.2, metalness: 0.94, clearcoat: 0.5 })
  );
  const woodMat = tr.mat(
    new THREE.MeshStandardMaterial({ map: tr.tex(createWoodGrainTexture('#4A1C12', '#260C06')), roughness: 0.58 })
  );
  const drumheadMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xf5e8cf, roughness: 0.68, metalness: 0.02 })
  );
  const crimsonCordMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.55 })
  );

  // Golden Trishul
  const staff = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.048, 0.055, 2.25, 16)), goldMat);
  staff.position.y = -0.15;
  const crescent = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.36, 0.045, 12, 28, Math.PI)), goldMat);
  crescent.rotation.z = Math.PI;
  crescent.position.y = 0.72;
  const centerBlade = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.09, 0.76, 8)), goldMat);
  centerBlade.position.y = 1.02;
  const leftProng = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.065, 0.52, 8)), goldMat);
  leftProng.position.set(-0.36, 0.96, 0);
  leftProng.rotation.z = 0.14;
  const rightProng = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.065, 0.52, 8)), goldMat);
  rightProng.position.set(0.36, 0.96, 0);
  rightProng.rotation.z = -0.14;
  sacredGroup.add(staff, crescent, centerBlade, leftProng, rightProng);

  // Hourglass Damaru attached near center-top
  const damaruGroup = new THREE.Group();
  damaruGroup.position.set(0, 0.15, 0.12);
  damaruGroup.rotation.z = Math.PI / 2.2;
  sacredGroup.add(damaruGroup);

  const damaruPts = [
    new THREE.Vector2(0.34, -0.34),
    new THREE.Vector2(0.24, -0.16),
    new THREE.Vector2(0.11, 0),
    new THREE.Vector2(0.24, 0.16),
    new THREE.Vector2(0.34, 0.34),
  ];
  const damaruBody = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(damaruPts, 28)), woodMat);
  const headTop = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 28)), drumheadMat);
  headTop.position.y = 0.34;
  const headBot = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 28)), drumheadMat);
  headBot.position.y = -0.34;
  const waistBand = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.125, 0.035, 10, 24)), crimsonCordMat);
  waistBand.rotation.x = Math.PI / 2;
  damaruGroup.add(damaruBody, headTop, headBot, waistBand);

  // Orbiting Rudraksha beads + Temple Aarti fire sparks
  const beadMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 }));
  const rudrakshaRing = new THREE.Group();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const bead = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.068, 10, 8)), beadMat);
    bead.position.set(Math.cos(a) * 1.15, Math.sin(a) * 0.25, Math.sin(a) * 1.15);
    rudrakshaRing.add(bead);
  }
  root.add(rudrakshaRing);

  return {
    root,
    cameraPos: new THREE.Vector3(0.35, 1.0, 3.75),
    cameraTarget: new THREE.Vector3(0, 0.15, 0),
    fogColor: 0x160926,
    fogDensity: 0.045,
    keyLightColor: 0xffe4b5,
    keyLightIntensity: 3.1,
    rimLightColor: 0xa78bfa,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.65);
      sacredGroup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      sacredGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.35;
      damaruGroup.rotation.z = Math.PI / 2.2 + Math.sin(elapsed * 14) * 0.16;
      rudrakshaRing.rotation.y = elapsed * 0.95;
      rudrakshaRing.position.y = -0.2 + Math.sin(elapsed * 1.8) * 0.08;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 22. TEEJ CRIMSON MADAL (g_teej_madal) — Dhaka-Trimmed Barrel Madal, Stacked Bangles & Sound Rings
// ============================================================================
function buildTeejMadalScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.92, 1.75);

  const stageGroup = new THREE.Group();
  stageGroup.position.set(0, -0.18, 0);
  root.add(stageGroup);

  const madalGroup = new THREE.Group();
  madalGroup.rotation.z = Math.PI / 2 - 0.15;
  madalGroup.rotation.y = 0.28;
  stageGroup.add(madalGroup);

  const crimsonLacquerMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.25, clearcoat: 0.85 })
  );
  const dhakaMat = tr.mat(
    new THREE.MeshStandardMaterial({ map: tr.tex(createDhakaWeaveTexture()), roughness: 0.45 })
  );
  const parchmentMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xf7ecd8, roughness: 0.68 })
  );
  const syahiMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.52 })
  );

  // Asymmetric Madal Barrel (Lathe)
  const madalPts = [
    new THREE.Vector2(0.32, -0.68),
    new THREE.Vector2(0.45, -0.22),
    new THREE.Vector2(0.46, 0.1),
    new THREE.Vector2(0.38, 0.68),
  ];
  const shell = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(madalPts, 32)), crimsonLacquerMat);
  const dhakaWrap = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.468, 0.452, 0.42, 32, 1, true)), dhakaMat);
  dhakaWrap.position.y = -0.05;

  const headA = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.38, 0.38, 0.03, 28)), parchmentMat);
  headA.position.y = 0.68;
  const syahiA = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.18, 0.18, 0.036, 24)), syahiMat);
  syahiA.position.y = 0.685;

  const headB = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 28)), parchmentMat);
  headB.position.y = -0.68;
  const syahiB = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.15, 0.15, 0.036, 24)), syahiMat);
  syahiB.position.y = -0.685;
  madalGroup.add(shell, dhakaWrap, headA, syahiA, headB, syahiB);

  // Stacked Emerald, Crimson & Gold Teej Glass Bangles
  const bangleGroup = new THREE.Group();
  bangleGroup.position.set(0.88, -0.45, 0.42);
  const bangleColors = [0x16a34a, 0xe11d48, 0xfacc15, 0x16a34a, 0xe11d48];
  bangleColors.forEach((hex, idx) => {
    const bangle = new THREE.Mesh(
      tr.geo(new THREE.TorusGeometry(0.26, 0.032, 12, 28)),
      tr.mat(new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.12, clearcoat: 1, metalness: idx === 2 ? 0.85 : 0.15 }))
    );
    bangle.rotation.x = Math.PI / 2;
    bangle.position.y = idx * 0.068;
    bangleGroup.add(bangle);
  });
  stageGroup.add(bangleGroup);

  // Acoustic Beat Rings
  const beatRingMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beatRing1 = new THREE.Mesh(tr.geo(new THREE.RingGeometry(0.7, 0.78, 48)), beatRingMat);
  beatRing1.rotation.x = -Math.PI / 2;
  beatRing1.position.y = -0.78;
  const beatRing2 = new THREE.Mesh(tr.geo(new THREE.RingGeometry(1.05, 1.13, 48)), beatRingMat);
  beatRing2.rotation.x = -Math.PI / 2;
  beatRing2.position.y = -0.78;
  root.add(beatRing1, beatRing2);

  return {
    root,
    cameraPos: new THREE.Vector3(0.35, 1.25, 3.65),
    cameraTarget: new THREE.Vector3(0, -0.1, 0),
    fogColor: 0x260812,
    fogDensity: 0.045,
    keyLightColor: 0xffe4c4,
    keyLightIntensity: 3.0,
    rimLightColor: 0x16a34a,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.62);
      stageGroup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      stageGroup.rotation.y = elapsed * 0.42;

      const beatPulse = Math.abs(Math.sin(elapsed * Math.PI * 2.2));
      madalGroup.scale.setScalar(1 + beatPulse * 0.05);
      bangleGroup.position.y = -0.45 + Math.sin(elapsed * 4.4) * 0.05;

      const r1 = 0.8 + ((elapsed * 0.9) % 1) * 0.85;
      const r2 = 0.8 + ((elapsed * 0.9 + 0.5) % 1) * 0.85;
      beatRing1.scale.setScalar(r1);
      beatRing2.scale.setScalar(r2);
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// 23. GIFT BUNDLE PACKAGE (package) — Royal gift chest opening + orbiting golden coins
// ============================================================================
function buildPackageScene(tr: ResourceTracker, accentHex = '#F23868'): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.92, 1.5);

  const boxGroup = new THREE.Group();
  boxGroup.position.set(0, -0.45, 0);
  root.add(boxGroup);

  const boxMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: new THREE.Color(accentHex), roughness: 0.28, metalness: 0.2, clearcoat: 0.7 })
  );
  const goldMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xffd166, roughness: 0.18, metalness: 0.94, clearcoat: 0.5 })
  );

  const base = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.15, 0.75, 1.15)), boxMat);
  base.castShadow = true;
  boxGroup.add(base);

  // Crossed gold ribbons on base
  const rib1 = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.18, 0.76, 0.18)), goldMat);
  const rib2 = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.18, 0.76, 1.18)), goldMat);
  boxGroup.add(rib1, rib2);

  // Hinged Lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.38, -0.58);
  const lid = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.24, 0.22, 1.24)), boxMat);
  lid.position.set(0, 0.11, 0.58);
  const lidRib1 = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.26, 0.24, 0.18)), goldMat);
  lidRib1.position.set(0, 0.11, 0.58);
  const lidRib2 = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.18, 0.24, 1.26)), goldMat);
  lidRib2.position.set(0, 0.11, 0.58);
  const bow = new THREE.Mesh(tr.geo(new THREE.TorusKnotGeometry(0.18, 0.055, 48, 10)), goldMat);
  bow.position.set(0, 0.32, 0.58);
  lidPivot.add(lid, lidRib1, lidRib2, bow);
  boxGroup.add(lidPivot);

  // Orbiting 3D Golden Coins bursting out
  const coinGeo = tr.geo(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20));
  const coins: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Mesh(coinGeo, goldMat);
    c.rotation.z = Math.PI / 2;
    root.add(c);
    coins.push(c);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.4, 1.35, 3.65),
    cameraTarget: new THREE.Vector3(0, 0, 0),
    fogColor: 0x16071c,
    fogDensity: 0.05,
    keyLightColor: 0xffe4b5,
    keyLightIntensity: 2.9,
    rimLightColor: 0xffd166,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.65);
      boxGroup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      boxGroup.rotation.y = elapsed * 0.62;

      const openT = Math.min(1, Math.max(0, (elapsed - 0.35) / 0.55));
      lidPivot.rotation.x = -easeOutBack(openT) * 0.95;

      for (let i = 0; i < coins.length; i++) {
        const a = elapsed * 1.9 + (i / coins.length) * Math.PI * 2;
        const lift = Math.min(1, Math.max(0, (elapsed - 0.35) / 0.7));
        coins[i].position.set(
          Math.cos(a) * (0.45 + lift * 0.65),
          -0.2 + lift * (0.55 + Math.sin(elapsed * 3 + i) * 0.25),
          Math.sin(a) * (0.45 + lift * 0.65)
        );
        coins[i].rotation.y = elapsed * 3 + i;
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// LOVE COLLECTION (5 BESPOKE 3D ANIMATED SCENES)
// ============================================================================

function createHeartShapeGeometry(tr: ResourceTracker, scale = 1, depth = 0.28): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.25 * scale);
  shape.bezierCurveTo(0, 0.25 * scale, -0.05 * scale, 0.65 * scale, -0.5 * scale, 0.65 * scale);
  shape.bezierCurveTo(-0.98 * scale, 0.65 * scale, -0.98 * scale, 0.05 * scale, -0.98 * scale, 0.05 * scale);
  shape.bezierCurveTo(-0.98 * scale, -0.35 * scale, -0.52 * scale, -0.78 * scale, 0, -1.05 * scale);
  shape.bezierCurveTo(0.52 * scale, -0.78 * scale, 0.98 * scale, -0.35 * scale, 0.98 * scale, 0.05 * scale);
  shape.bezierCurveTo(0.98 * scale, 0.05 * scale, 0.98 * scale, 0.65 * scale, 0.5 * scale, 0.65 * scale);
  shape.bezierCurveTo(0.05 * scale, 0.65 * scale, 0, 0.25 * scale, 0, 0.25 * scale);

  const geo = tr.geo(
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.1 * scale,
      bevelThickness: 0.1 * scale,
    })
  );
  geo.center();
  return geo;
}

// Love 1: Heart Pulse (g_love_heart)
function buildLoveHeartScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.95, 1.35);

  const stage = new THREE.Group();
  root.add(stage);

  const rubyHeartMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xff2e6e,
      emissive: 0x550824,
      emissiveIntensity: 0.65,
      roughness: 0.1,
      metalness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    })
  );
  const goldMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.2, metalness: 0.92 })
  );

  const mainHeart = new THREE.Mesh(createHeartShapeGeometry(tr, 0.85, 0.26), rubyHeartMat);
  mainHeart.position.y = 0.08;
  stage.add(mainHeart);

  const pulseRing = new THREE.Mesh(
    tr.geo(new THREE.TorusGeometry(0.92, 0.024, 12, 48)),
    goldMat
  );
  pulseRing.rotation.x = Math.PI / 2.2;
  stage.add(pulseRing);

  const miniHeartGeo = createHeartShapeGeometry(tr, 0.18, 0.07);
  const miniHearts: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i += 1) {
    const mh = new THREE.Mesh(
      miniHeartGeo,
      tr.mat(new THREE.MeshPhysicalMaterial({ color: i % 2 === 0 ? 0xff6b9d : 0xffd166, roughness: 0.18, clearcoat: 0.9 }))
    );
    root.add(mh);
    miniHearts.push(mh);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.15, 0.45, 3.35),
    cameraTarget: new THREE.Vector3(0, 0.05, 0),
    fogColor: 0x260618,
    fogDensity: 0.045,
    keyLightColor: 0xffd1dc,
    keyLightIntensity: 3.1,
    rimLightColor: 0xff2e6e,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.52);
      const beat = 1 + Math.pow(Math.max(0, Math.sin(elapsed * Math.PI * 2.1)), 4) * 0.16;
      mainHeart.scale.setScalar(Math.max(0.01, easeOutBack(enter)) * beat);
      mainHeart.rotation.y = Math.sin(elapsed * 1.4) * 0.42;

      pulseRing.rotation.z = elapsed * 1.25;
      pulseRing.scale.setScalar(0.94 + Math.sin(elapsed * 3.5) * 0.08);

      miniHearts.forEach((mh, idx) => {
        const a = elapsed * 1.65 + (idx / miniHearts.length) * Math.PI * 2;
        mh.position.set(
          Math.cos(a) * 1.15,
          Math.sin(elapsed * 2.4 + idx) * 0.45 + 0.1,
          Math.sin(a) * 0.95
        );
        mh.rotation.y = -a + Math.PI / 2;
      });
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Love 2: Flying Kiss (g_flying_kiss)
function buildFlyingKissScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.95, 1.35);

  const stage = new THREE.Group();
  root.add(stage);

  const lipMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      emissive: 0x450618,
      emissiveIntensity: 0.5,
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    })
  );
  const goldMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.18, metalness: 0.94 })
  );

  // Sculpted upper lip curve (two cupid bow lobes)
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.78, -0.02, 0.06),
    new THREE.Vector3(-0.34, 0.25, 0.22),
    new THREE.Vector3(0, 0.14, 0.24),
    new THREE.Vector3(0.34, 0.25, 0.22),
    new THREE.Vector3(0.78, -0.02, 0.06),
  ]);
  const upperLip = new THREE.Mesh(tr.geo(new THREE.TubeGeometry(upperCurve, 32, 0.14, 16, false)), lipMat);

  // Fuller lower lip curve
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.74, -0.06, 0.06),
    new THREE.Vector3(-0.3, -0.32, 0.22),
    new THREE.Vector3(0, -0.36, 0.24),
    new THREE.Vector3(0.3, -0.32, 0.22),
    new THREE.Vector3(0.74, -0.06, 0.06),
  ]);
  const lowerLip = new THREE.Mesh(tr.geo(new THREE.TubeGeometry(lowerCurve, 32, 0.175, 16, false)), lipMat);
  stage.add(upperLip, lowerLip);

  const cupidRing = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.95, 0.022, 12, 48)), goldMat);
  cupidRing.rotation.x = Math.PI / 2.4;
  cupidRing.position.y = 0.42;
  stage.add(cupidRing);

  const heartGeo = createHeartShapeGeometry(tr, 0.19, 0.07);
  const kissHearts: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i += 1) {
    const h = new THREE.Mesh(
      heartGeo,
      tr.mat(new THREE.MeshPhysicalMaterial({ color: i % 2 === 0 ? 0xff4d88 : 0xffd166, roughness: 0.16, clearcoat: 0.9 }))
    );
    root.add(h);
    kissHearts.push(h);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.18, 0.4, 3.25),
    cameraTarget: new THREE.Vector3(0, 0.05, 0),
    fogColor: 0x26061a,
    fogDensity: 0.045,
    keyLightColor: 0xffd6e6,
    keyLightIntensity: 3.1,
    rimLightColor: 0xf23868,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.5);
      const kissZoom = 1 + Math.sin(elapsed * 3.8) * 0.09;
      stage.scale.setScalar(Math.max(0.01, easeOutBack(enter)) * kissZoom);
      stage.rotation.y = Math.sin(elapsed * 1.6) * 0.35;
      stage.position.z = Math.sin(elapsed * 2.2) * 0.22;

      cupidRing.rotation.z = elapsed * 1.8;

      kissHearts.forEach((h, i) => {
        const cyc = (elapsed * 0.55 + i / kissHearts.length) % 1;
        h.position.set(
          Math.sin(cyc * Math.PI * 2 + i) * (0.38 + cyc * 0.55),
          -0.25 + cyc * 1.75,
          0.25 + Math.cos(cyc * 4 + i) * 0.35
        );
        const s = Math.sin(cyc * Math.PI) * 1.1;
        h.scale.setScalar(Math.max(0.01, s));
        h.rotation.y = elapsed * 2.2 + i;
      });
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Love 3: Love Letter (g_love_letter)
function buildLoveLetterScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.95, 1.45);

  const envGroup = new THREE.Group();
  envGroup.position.set(0, -0.25, 0);
  root.add(envGroup);

  const silkMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfff3f6,
      roughness: 0.32,
      metalness: 0.04,
      clearcoat: 0.4,
    })
  );
  const goldTrimMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.22, metalness: 0.9 })
  );
  const crimsonSealMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xe11d48, roughness: 0.16, clearcoat: 0.95 })
  );

  // Envelope body
  const pocket = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.5, 0.96, 0.14)), silkMat);
  pocket.castShadow = true;
  envGroup.add(pocket);

  const borderFrame = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.54, 0.04, 0.16)), goldTrimMat);
  borderFrame.position.y = -0.46;
  envGroup.add(borderFrame);

  // Hinged top triangular flap
  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, 0.48, 0.06);
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.74, 0);
  flapShape.lineTo(0.74, 0);
  flapShape.lineTo(0, -0.46);
  flapShape.closePath();
  const flapGeo = tr.geo(
    new THREE.ExtrudeGeometry(flapShape, { depth: 0.025, bevelEnabled: false })
  );
  const flap = new THREE.Mesh(flapGeo, silkMat);
  flapPivot.add(flap);

  const waxSeal = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 24)), crimsonSealMat);
  waxSeal.rotation.x = Math.PI / 2;
  waxSeal.position.set(0, -0.4, 0.04);
  flapPivot.add(waxSeal);
  envGroup.add(flapPivot);

  // Rising folded card + heart emblem emerging from inside envelope
  const card = new THREE.Mesh(
    tr.geo(new THREE.BoxGeometry(1.26, 0.88, 0.05)),
    tr.mat(new THREE.MeshPhysicalMaterial({ color: 0xffe4ec, roughness: 0.25, clearcoat: 0.5 }))
  );
  const cardHeart = new THREE.Mesh(createHeartShapeGeometry(tr, 0.26, 0.06), crimsonSealMat);
  cardHeart.position.set(0, 0.08, 0.05);
  const cardGroup = new THREE.Group();
  cardGroup.add(card, cardHeart);
  envGroup.add(cardGroup);

  const miniGeo = createHeartShapeGeometry(tr, 0.14, 0.05);
  const floatingHearts: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i += 1) {
    const fh = new THREE.Mesh(miniGeo, crimsonSealMat);
    root.add(fh);
    floatingHearts.push(fh);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.25, 0.55, 3.4),
    cameraTarget: new THREE.Vector3(0, 0.1, 0),
    fogColor: 0x240919,
    fogDensity: 0.045,
    keyLightColor: 0xffeef4,
    keyLightIntensity: 3.0,
    rimLightColor: 0xff4d88,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.52);
      envGroup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      envGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.26;

      const openT = Math.min(1, Math.max(0, (elapsed - 0.35) / 0.6));
      flapPivot.rotation.x = -easeOutBack(openT) * 2.15;

      const riseT = Math.min(1, Math.max(0, (elapsed - 0.55) / 0.7));
      cardGroup.position.y = 0.05 + easeOutBack(riseT) * 0.72 + Math.sin(elapsed * 2.5) * 0.04;

      floatingHearts.forEach((fh, idx) => {
        const cyc = (elapsed * 0.45 + idx / floatingHearts.length) % 1;
        fh.position.set(
          Math.sin(cyc * 5 + idx) * 0.65,
          0.15 + cyc * 1.45,
          0.15 + Math.cos(cyc * 4 + idx) * 0.3
        );
        fh.scale.setScalar(Math.max(0.01, Math.sin(cyc * Math.PI)));
        fh.rotation.y = elapsed * 2 + idx;
      });
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Love 4: Promise Ring (g_promise_ring)
function buildPromiseRingScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.98, 1.45);

  const stage = new THREE.Group();
  stage.position.set(0, -0.35, 0);
  root.add(stage);

  const velvetMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x4c0519, roughness: 0.85, metalness: 0.05 })
  );
  const platinumMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.08, metalness: 0.98, clearcoat: 0.8 })
  );
  const goldTrimMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.18, metalness: 0.95 })
  );
  const diamondMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f7ff,
      emissive: 0x1e40af,
      emissiveIntensity: 0.22,
      roughness: 0.02,
      metalness: 0.08,
      transmission: 0.78,
      ior: 2.4,
      clearcoat: 1,
    })
  );

  // Velvet box base & cushion
  const boxBase = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.18, 0.45, 1.12)), velvetMat);
  boxBase.position.y = -0.22;
  const trim = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.22, 0.04, 1.16)), goldTrimMat);
  trim.position.y = 0;
  stage.add(boxBase, trim);

  // Hinged Velvet Lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.02, -0.56);
  const lid = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.18, 0.36, 1.12)), velvetMat);
  lid.position.set(0, 0.18, 0.56);
  lidPivot.add(lid);
  stage.add(lidPivot);

  // Platinum Solitaire Ring floating out of velvet box
  const ringGroup = new THREE.Group();
  ringGroup.position.set(0, 0.45, 0);
  const band = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.42, 0.062, 18, 48)), platinumMat);
  band.rotation.x = Math.PI / 6;
  ringGroup.add(band);

  // Crown setting + Faceted Octahedron Diamond
  const prongs = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.16, 0.09, 0.14, 6)), platinumMat);
  prongs.position.set(0, 0.46, 0.06);
  const diamond = new THREE.Mesh(tr.geo(new THREE.OctahedronGeometry(0.24, 0)), diamondMat);
  diamond.position.set(0, 0.62, 0.08);
  diamond.scale.set(1, 0.85, 1);
  ringGroup.add(prongs, diamond);
  stage.add(ringGroup);

  // Specular sparkle glints
  const glintGeo = tr.geo(new THREE.OctahedronGeometry(0.06, 0));
  const glints: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i += 1) {
    const g = new THREE.Mesh(glintGeo, goldTrimMat);
    root.add(g);
    glints.push(g);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.45, 0.95, 3.35),
    cameraTarget: new THREE.Vector3(0, 0.25, 0),
    fogColor: 0x1c0618,
    fogDensity: 0.045,
    keyLightColor: 0xffffff,
    keyLightIntensity: 3.3,
    rimLightColor: 0x38bdf8,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.58);
      stage.scale.setScalar(Math.max(0.01, easeOutBack(enter)));

      const openT = Math.min(1, Math.max(0, (elapsed - 0.25) / 0.55));
      lidPivot.rotation.x = -easeOutBack(openT) * 1.48;

      const liftT = Math.min(1, Math.max(0, (elapsed - 0.4) / 0.65));
      ringGroup.position.y = 0.22 + easeOutBack(liftT) * 0.44 + Math.sin(elapsed * 2.2) * 0.04;
      ringGroup.rotation.y = elapsed * 0.9;
      diamond.rotation.y = elapsed * 1.6;

      glints.forEach((g, idx) => {
        const a = elapsed * 1.8 + (idx / glints.length) * Math.PI * 2;
        g.position.set(
          Math.cos(a) * 0.85,
          0.45 + Math.sin(elapsed * 3.2 + idx) * 0.35,
          Math.sin(a) * 0.85
        );
        g.scale.setScalar(0.4 + Math.abs(Math.sin(elapsed * 4 + idx)) * 0.9);
      });
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Love 5: Love Wings (g_love_wings)
function buildLoveWingsScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.98, 1.6);

  const stage = new THREE.Group();
  root.add(stage);

  const crystalHeartMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf43f5e,
      emissive: 0x6b082c,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1,
    })
  );
  const goldMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.18, metalness: 0.94 })
  );
  const featherMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfff7ed,
      emissive: 0x3b1e2d,
      emissiveIntensity: 0.2,
      roughness: 0.22,
      clearcoat: 0.7,
    })
  );

  // Center Heart Crown
  const centerHeart = new THREE.Mesh(createHeartShapeGeometry(tr, 0.58, 0.22), crystalHeartMat);
  centerHeart.position.y = 0.05;
  stage.add(centerHeart);

  const crownHalo = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.45, 0.025, 12, 40)), goldMat);
  crownHalo.rotation.x = Math.PI / 2;
  crownHalo.position.y = 0.78;
  stage.add(crownHalo);

  // Articulated Left & Right Feathered Wings
  const buildWing = (dir: -1 | 1) => {
    const wing = new THREE.Group();
    wing.position.set(dir * 0.36, 0.12, -0.05);
    for (let i = 0; i < 6; i += 1) {
      const featherLen = 1.15 - i * 0.12;
      const feather = new THREE.Mesh(
        tr.geo(new THREE.CapsuleGeometry(0.085, featherLen, 6, 12)),
        i % 2 === 0 ? featherMat : goldMat
      );
      feather.rotation.z = dir * (-0.52 - i * 0.19);
      feather.position.set(
        dir * (0.45 + i * 0.09),
        0.34 - i * 0.16,
        -0.06 * (i % 2)
      );
      wing.add(feather);
    }
    return wing;
  };

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  stage.add(leftWing, rightWing);

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.5, 3.85),
    cameraTarget: new THREE.Vector3(0, 0.08, 0),
    fogColor: 0x24081c,
    fogDensity: 0.04,
    keyLightColor: 0xfff1e6,
    keyLightIntensity: 3.2,
    rimLightColor: 0xffd166,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.58);
      stage.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      stage.position.y = Math.sin(elapsed * 2.2) * 0.1;
      stage.rotation.y = Math.sin(elapsed * 0.85) * 0.3;

      const flap = Math.sin(elapsed * 4.4) * 0.32;
      leftWing.rotation.y = flap;
      rightWing.rotation.y = -flap;
      crownHalo.rotation.z = elapsed * 1.4;
      centerHeart.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.05);
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// NEW TIKTOK-STYLE 3D GIFT MODELS (Bike, Moto, Helicopter, Phoenix, DJ, Trophy, Comet, Bouquet, Boba, Paper Jet)
// ============================================================================

// Cyber Sport Bike (g_superbike) — Wheelie entrance, spinning spoke rims, xenon cone & exhaust flames
function buildSuperbikeScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();

  const laneAlpha = tr.tex(createRadialAlphaTexture());
  const laneMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0a1a,
      roughness: 0.25,
      metalness: 0.45,
      alphaMap: laneAlpha,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    })
  );
  const lane = new THREE.Mesh(tr.geo(new THREE.PlaneGeometry(5.6, 3.4)), laneMat);
  lane.rotation.x = -Math.PI / 2;
  lane.position.y = -0.78;
  root.add(lane);

  const bikeGroup = new THREE.Group();
  bikeGroup.position.set(0, -0.74, 0);
  root.add(bikeGroup);

  const fairingMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0x25f4ee,
      emissive: 0x0e7490,
      emissiveIntensity: 0.4,
      roughness: 0.14,
      metalness: 0.85,
      clearcoat: 1.0,
    })
  );
  const crimsonMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf23868,
      emissive: 0x881337,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.7,
      clearcoat: 0.9,
    })
  );
  const carbonMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.65 }));
  const tireMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.82 }));
  const cyanNeon = tr.mat(new THREE.MeshBasicMaterial({ color: 0x25f4ee }));
  const flameNeon = tr.mat(new THREE.MeshBasicMaterial({ color: 0xffd166 }));

  // Pivot around rear axle so wheelie pitches authentically
  const wheeliePivot = new THREE.Group();
  wheeliePivot.position.set(-0.78, 0.32, 0);
  bikeGroup.add(wheeliePivot);

  const chassisLocal = new THREE.Group();
  chassisLocal.position.set(0.78, -0.32, 0);
  wheeliePivot.add(chassisLocal);

  // Tires & Glowing Rim Rings
  const wheels: THREE.Group[] = [];
  for (const [wx, accent] of [
    [-0.78, cyanNeon],
    [0.82, crimsonMat],
  ] as [number, THREE.Material][]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.32, 0);
    const tire = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.28, 0.085, 16, 32)), tireMat);
    const rim = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.2, 0.025, 12, 28)), accent);
    const hub = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12)), carbonMat);
    hub.rotation.x = Math.PI / 2;
    const spoke = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.38, 0.03, 0.03)), cyanNeon);
    const spoke2 = spoke.clone();
    spoke2.rotation.z = Math.PI / 2;
    wg.add(tire, rim, hub, spoke, spoke2);
    chassisLocal.add(wg);
    wheels.push(wg);
  }

  // Sculpted Fairing + Tank + Tail Section
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-0.98, 0.56);
  bodyShape.lineTo(-0.35, 0.54);
  bodyShape.lineTo(0.05, 0.78);
  bodyShape.quadraticCurveTo(0.45, 0.86, 0.75, 0.64);
  bodyShape.lineTo(0.95, 0.44);
  bodyShape.lineTo(0.35, 0.36);
  bodyShape.lineTo(-0.45, 0.38);
  bodyShape.closePath();

  const frameGeo = tr.geo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.3,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    })
  );
  frameGeo.translate(0, 0, -0.15);
  const frameMesh = new THREE.Mesh(frameGeo, fairingMat);
  frameMesh.castShadow = true;
  chassisLocal.add(frameMesh);

  // Seat & Front Fork + Windshield
  const seat = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.55, 0.09, 0.24)), carbonMat);
  seat.position.set(-0.38, 0.61, 0);
  seat.rotation.z = 0.16;
  const fork = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 10)), carbonMat);
  fork.position.set(0.68, 0.56, 0);
  fork.rotation.z = 0.42;
  const visor = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.28, 0.2, 0.24)), crimsonMat);
  visor.position.set(0.72, 0.74, 0);
  visor.rotation.z = -0.58;
  chassisLocal.add(seat, fork, visor);

  // Xenon Headlight Cone
  const coneMat = tr.mat(
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })
  );
  const beamCone = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.52, 1.9, 20, 1, true)), coneMat);
  beamCone.rotation.z = Math.PI / 2;
  beamCone.position.set(1.88, 0.62, 0);
  chassisLocal.add(beamCone);

  // Exhaust Pipe & Flame Plume
  const pipe = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.05, 0.06, 0.52, 12)), carbonMat);
  pipe.rotation.z = Math.PI / 2 - 0.18;
  pipe.position.set(-0.88, 0.42, 0.14);
  const flame = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.075, 0.34, 10)), flameNeon);
  flame.rotation.z = Math.PI / 2;
  flame.position.set(-1.26, 0.36, 0.14);
  chassisLocal.add(pipe, flame);

  // Speed Streak Lines
  const streaks: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i += 1) {
    const line = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.1, 0.02, 0.02)), i % 2 === 0 ? cyanNeon : crimsonMat);
    root.add(line);
    streaks.push(line);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.85, 0.85, 3.65),
    cameraTarget: new THREE.Vector3(0, -0.1, 0),
    fogColor: 0x070a18,
    fogDensity: 0.05,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 3.1,
    rimLightColor: 0xf23868,
    update(elapsed, delta) {
      const enter = Math.min(1, elapsed / 0.85);
      bikeGroup.position.x = -2.8 + easeOutBack(enter) * 2.8;

      const wheelieWave = Math.sin(Math.min(1, elapsed / 1.5) * Math.PI) * 0.42 + Math.sin(elapsed * 2.6) * 0.05;
      wheeliePivot.rotation.z = wheelieWave;
      bikeGroup.rotation.y = -0.25 + Math.sin(elapsed * 1.1) * 0.18;

      for (const w of wheels) {
        w.rotation.z -= delta * 22;
      }

      flame.scale.set(1, 0.8 + Math.abs(Math.sin(elapsed * 28)) * 0.85, 1);

      for (let i = 0; i < streaks.length; i += 1) {
        const cyc = (elapsed * 2.5 + i * 0.22) % 1;
        streaks[i].position.set(3.2 - cyc * 6.4, -0.55 + (i % 4) * 0.34, -0.7 + (i % 3) * 0.65);
      }
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Thamel Street Moto (g_scooter) — Zippy neon retro scooter weaving across street
function buildScooterScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.88, 1.55);

  const motoGroup = new THREE.Group();
  motoGroup.position.set(0, -0.8, 0);
  root.add(motoGroup);

  const coralMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xff7b54, roughness: 0.2, metalness: 0.4, clearcoat: 0.9 })
  );
  const creamMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xfaf3e8, roughness: 0.35 }));
  const tireMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }));
  const glowMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xffd166 }));

  const wheels: THREE.Group[] = [];
  for (const wx of [-0.62, 0.62]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.24, 0);
    const tire = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.21, 0.07, 14, 24)), tireMat);
    const hub = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12)), creamMat);
    hub.rotation.x = Math.PI / 2;
    wg.add(tire, hub);
    motoGroup.add(wg);
    wheels.push(wg);
  }

  const rearBody = new THREE.Mesh(tr.geo(new THREE.CapsuleGeometry(0.24, 0.52, 8, 16)), coralMat);
  rearBody.rotation.z = Math.PI / 2;
  rearBody.position.set(-0.34, 0.42, 0);
  const floorDeck = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.75, 0.08, 0.34)), creamMat);
  floorDeck.position.set(0.05, 0.26, 0);
  const shield = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.16, 0.22, 0.78, 16)), coralMat);
  shield.position.set(0.48, 0.56, 0);
  shield.rotation.z = 0.22;
  const seat = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.54, 0.12, 0.28)), creamMat);
  seat.position.set(-0.28, 0.68, 0);
  const headlamp = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.11, 14, 14)), glowMat);
  headlamp.position.set(0.62, 0.94, 0);
  motoGroup.add(rearBody, floorDeck, shield, seat, headlamp);

  return {
    root,
    cameraPos: new THREE.Vector3(0.55, 0.75, 3.3),
    cameraTarget: new THREE.Vector3(0, -0.15, 0),
    fogColor: 0x1a0e0a,
    fogDensity: 0.045,
    keyLightColor: 0xffe8d6,
    keyLightIntensity: 2.9,
    rimLightColor: 0x25f4ee,
    update(elapsed, delta) {
      const enter = Math.min(1, elapsed / 0.8);
      motoGroup.position.x = -2.4 + easeOutBack(enter) * 2.4;
      motoGroup.position.z = Math.sin(elapsed * 2.8) * 0.22;
      motoGroup.rotation.y = Math.cos(elapsed * 2.8) * 0.22;
      motoGroup.rotation.x = Math.sin(elapsed * 2.8) * 0.12;
      for (const w of wheels) w.rotation.z -= delta * 18;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Everest Helicopter (g_helicopter) — Twin spinning rotors + sweeping searchlight cone
function buildHelicopterScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.96, 1.75);

  const heliGroup = new THREE.Group();
  root.add(heliGroup);

  const bodyMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.2, metalness: 0.65, clearcoat: 0.9 })
  );
  const glassMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.05, metalness: 0.25, clearcoat: 1.0 })
  );
  const goldMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.22, metalness: 0.9 }));
  const rotorMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x25f4ee, emissive: 0x0e7490, emissiveIntensity: 0.5 }));

  const cabin = new THREE.Mesh(tr.geo(new THREE.CapsuleGeometry(0.42, 0.78, 12, 20)), bodyMat);
  cabin.rotation.z = Math.PI / 2;
  const canopy = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.39, 18, 16)), glassMat);
  canopy.position.set(0.38, 0.04, 0);
  const tail = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.08, 0.14, 1.15, 12)), bodyMat);
  tail.rotation.z = Math.PI / 2;
  tail.position.set(-0.92, 0.1, 0);
  heliGroup.add(cabin, canopy, tail);

  // Landing skids
  for (const sz of [-0.32, 0.32]) {
    const skid = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 10)), goldMat);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0.05, -0.52, sz);
    heliGroup.add(skid);
  }

  // Main overhead rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0.05, 0.52, 0);
  const blade1 = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.7, 0.03, 0.11)), rotorMat);
  const blade2 = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.11, 0.03, 2.7)), rotorMat);
  mainRotor.add(blade1, blade2);
  heliGroup.add(mainRotor);

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(-1.45, 0.18, 0.1);
  const tBlade = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.06, 0.55, 0.03)), goldMat);
  tailRotor.add(tBlade);
  heliGroup.add(tailRotor);

  // Downward volumetric searchlight beam
  const beamMat = tr.mat(
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })
  );
  const searchlight = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.75, 1.65, 22, 1, true)), beamMat);
  searchlight.position.set(0.45, -1.05, 0);
  heliGroup.add(searchlight);

  return {
    root,
    cameraPos: new THREE.Vector3(0.75, 0.95, 4.1),
    cameraTarget: new THREE.Vector3(0, -0.05, 0),
    fogColor: 0x061526,
    fogDensity: 0.045,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 3.1,
    rimLightColor: 0xffd166,
    update(elapsed, delta) {
      const enter = Math.min(1, elapsed / 1.0);
      heliGroup.position.set(2.2 - easeOutBack(enter) * 2.2, 0.55 - easeOutBack(enter) * 0.4 + Math.sin(elapsed * 2.4) * 0.08, 0);
      heliGroup.rotation.y = Math.sin(elapsed * 0.8) * 0.25;
      heliGroup.rotation.z = -0.1 + Math.sin(elapsed * 1.8) * 0.06;
      mainRotor.rotation.y += delta * 28;
      tailRotor.rotation.z += delta * 34;
      searchlight.rotation.z = Math.sin(elapsed * 1.9) * 0.22;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Golden Phoenix (g_phoenix) — Articulated fiery golden-crimson wings + rising ember vortex
function buildPhoenixScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  const stage = new THREE.Group();
  root.add(stage);

  const goldMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xffd166, emissive: 0xb45309, emissiveIntensity: 0.45, roughness: 0.16, metalness: 0.88 })
  );
  const crimsonMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf23868, emissive: 0x9f1239, emissiveIntensity: 0.5, roughness: 0.22, metalness: 0.4 })
  );

  const body = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.24, 1.05, 16)), goldMat);
  body.rotation.x = Math.PI / 4;
  const head = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.18, 16, 14)), goldMat);
  head.position.set(0, 0.42, 0.35);
  const crest = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.08, 0.36, 8)), crimsonMat);
  crest.position.set(0, 0.65, 0.28);
  crest.rotation.x = -0.5;
  stage.add(body, head, crest);

  const buildWing = (dir: -1 | 1) => {
    const wg = new THREE.Group();
    wg.position.set(dir * 0.18, 0.15, 0.05);
    for (let i = 0; i < 6; i += 1) {
      const feather = new THREE.Mesh(
        tr.geo(new THREE.CapsuleGeometry(0.08, 1.15 - i * 0.11, 6, 10)),
        i % 2 === 0 ? goldMat : crimsonMat
      );
      feather.rotation.z = dir * (-0.55 - i * 0.2);
      feather.position.set(dir * (0.48 + i * 0.11), 0.25 - i * 0.14, -i * 0.04);
      wg.add(feather);
    }
    return wg;
  };
  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  stage.add(leftWing, rightWing);

  const emberGeo = tr.geo(new THREE.OctahedronGeometry(0.06, 0));
  const embers: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i += 1) {
    const e = new THREE.Mesh(emberGeo, i % 2 === 0 ? goldMat : crimsonMat);
    root.add(e);
    embers.push(e);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.55, 3.85),
    cameraTarget: new THREE.Vector3(0, 0.05, 0),
    fogColor: 0x260912,
    fogDensity: 0.045,
    keyLightColor: 0xffe4b5,
    keyLightIntensity: 3.2,
    rimLightColor: 0xf23868,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.65);
      stage.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      stage.position.y = Math.sin(elapsed * 2.4) * 0.14;
      stage.rotation.y = Math.sin(elapsed * 0.9) * 0.35;
      const flap = Math.sin(elapsed * 5.2) * 0.42;
      leftWing.rotation.y = flap;
      rightWing.rotation.y = -flap;
      embers.forEach((em, idx) => {
        const cyc = (elapsed * 0.65 + idx / embers.length) % 1;
        const angle = cyc * 6 + idx;
        em.position.set(Math.cos(angle) * (0.6 + cyc * 0.9), -0.9 + cyc * 2.2, Math.sin(angle) * (0.6 + cyc * 0.9));
        em.scale.setScalar(Math.max(0.01, 1 - cyc));
      });
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Neon DJ Drop (g_dj_booth) — Spinning twin vinyl decks + animated 3D EQ visualizer columns
function buildDjBoothScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.9, 1.7);

  const stage = new THREE.Group();
  stage.position.set(0, -0.45, 0);
  root.add(stage);

  const deckMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.75 }));
  const cyanMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0x25f4ee }));
  const pinkMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xf23868 }));
  const goldMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.2, metalness: 0.9 }));

  const consoleBox = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(2.35, 0.24, 1.1)), deckMat);
  stage.add(consoleBox);

  const vinyls: THREE.Group[] = [];
  for (const vx of [-0.66, 0.66]) {
    const vg = new THREE.Group();
    vg.position.set(vx, 0.14, 0.04);
    const platter = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 28)), deckMat);
    const ring = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.39, 0.02, 10, 32)), vx < 0 ? pinkMat : cyanMat);
    ring.rotation.x = Math.PI / 2;
    const label = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 16)), goldMat);
    const marker = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.32, 0.055, 0.03)), goldMat);
    vg.add(platter, ring, label, marker);
    stage.add(vg);
    vinyls.push(vg);
  }

  // 10 animated 3D EQ pillars behind console
  const eqBars: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i += 1) {
    const bar = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.14, 1.0, 0.14)), i % 2 === 0 ? cyanMat : pinkMat);
    bar.position.set(-0.9 + i * 0.2, 0.5, -0.58);
    stage.add(bar);
    eqBars.push(bar);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.35, 0.95, 3.55),
    cameraTarget: new THREE.Vector3(0, 0.05, 0),
    fogColor: 0x0f081e,
    fogDensity: 0.045,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 2.9,
    rimLightColor: 0x25f4ee,
    update(elapsed, delta) {
      const enter = Math.min(1, elapsed / 0.55);
      stage.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      stage.rotation.y = Math.sin(elapsed * 0.7) * 0.24;
      vinyls.forEach((v, idx) => {
        v.rotation.y += delta * (idx === 0 ? 5.5 : -6.2);
      });
      eqBars.forEach((b, idx) => {
        const h = 0.25 + Math.abs(Math.sin(elapsed * 6.5 + idx * 0.75)) * 1.15;
        b.scale.y = h;
        b.position.y = 0.14 + h * 0.5;
      });
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Clutch MVP Trophy (g_trophy) — Lathe gold chalice + sweeping handles + floating confetti stars
function buildTrophyScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.95, 1.4);

  const stage = new THREE.Group();
  stage.position.set(0, -0.65, 0);
  root.add(stage);

  const goldMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xffd166, roughness: 0.14, metalness: 0.96, clearcoat: 0.85 })
  );
  const marbleMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.3, metalness: 0.35 }));

  const base = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.55, 0.65, 0.32, 24)), marbleMat);
  base.position.y = 0.16;
  const cupPts = [
    new THREE.Vector2(0, 0.32),
    new THREE.Vector2(0.18, 0.34),
    new THREE.Vector2(0.14, 0.66),
    new THREE.Vector2(0.52, 1.08),
    new THREE.Vector2(0.62, 1.48),
    new THREE.Vector2(0.54, 1.48),
    new THREE.Vector2(0.42, 1.1),
    new THREE.Vector2(0, 0.92),
  ];
  const chalice = new THREE.Mesh(tr.geo(new THREE.LatheGeometry(cupPts, 36)), goldMat);
  stage.add(base, chalice);

  for (const dir of [-1, 1]) {
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 0.55, 1.38, 0),
      new THREE.Vector3(dir * 0.86, 1.25, 0),
      new THREE.Vector3(dir * 0.78, 0.92, 0),
      new THREE.Vector3(dir * 0.32, 0.82, 0),
    ]);
    const handle = new THREE.Mesh(tr.geo(new THREE.TubeGeometry(handleCurve, 20, 0.045, 10, false)), goldMat);
    stage.add(handle);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.25, 0.65, 3.4),
    cameraTarget: new THREE.Vector3(0, 0.15, 0),
    fogColor: 0x1e1406,
    fogDensity: 0.04,
    keyLightColor: 0xfff8dc,
    keyLightIntensity: 3.3,
    rimLightColor: 0xffd166,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.6);
      stage.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      stage.rotation.y = elapsed * 0.9;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Shooting Star (g_shooting_star) — Arcing faceted comet + glowing golden stardust trail
function buildShootingStarScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  const goldMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xffd166, emissive: 0xf59e0b, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.85 })
  );
  const tailMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }));

  const starHead = new THREE.Mesh(tr.geo(new THREE.OctahedronGeometry(0.45, 1)), goldMat);
  root.add(starHead);

  const tailNodes: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i += 1) {
    const node = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.16 * (1 - i / 14), 10, 10)), i % 2 === 0 ? tailMat : goldMat);
    root.add(node);
    tailNodes.push(node);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.3, 3.6),
    cameraTarget: new THREE.Vector3(0, 0, 0),
    fogColor: 0x071026,
    fogDensity: 0.04,
    keyLightColor: 0xfffbeb,
    keyLightIntensity: 3.0,
    rimLightColor: 0x38bdf8,
    update(elapsed) {
      const t = (elapsed * 0.55) % 1;
      const arcX = -1.6 + Math.sin(t * Math.PI) * 3.1;
      const arcY = -0.35 + Math.sin(t * Math.PI * 2) * 0.45 + t * 0.7;
      starHead.position.set(arcX, arcY, Math.cos(t * Math.PI) * 0.4);
      starHead.rotation.y = elapsed * 2.5;
      starHead.rotation.z = elapsed * 1.8;

      tailNodes.forEach((n, idx) => {
        const dt = Math.max(0, t - (idx + 1) * 0.025);
        n.position.set(
          -1.6 + Math.sin(dt * Math.PI) * 3.1,
          -0.35 + Math.sin(dt * Math.PI * 2) * 0.45 + dt * 0.7,
          Math.cos(dt * Math.PI) * 0.4
        );
      });
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Paper Jet (g_paper_plane) — Origami glider banking smoothly in figure-8 flight
function buildPaperPlaneScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  const planeGroup = new THREE.Group();
  root.add(planeGroup);

  const paperMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, emissive: 0x0ea5e9, emissiveIntensity: 0.25, roughness: 0.25, side: THREE.DoubleSide })
  );
  const cyanMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0x25f4ee }));

  const wingGeo = tr.geo(new THREE.ConeGeometry(0.62, 1.35, 3));
  wingGeo.rotateZ(-Math.PI / 2);
  wingGeo.scale(1, 0.2, 1.2);
  const planeMesh = new THREE.Mesh(wingGeo, paperMat);
  const keel = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.95, 0.16, 0.03)), cyanMat);
  keel.position.y = -0.08;
  planeGroup.add(planeMesh, keel);

  return {
    root,
    cameraPos: new THREE.Vector3(0.4, 0.65, 3.3),
    cameraTarget: new THREE.Vector3(0, 0, 0),
    fogColor: 0x071426,
    fogDensity: 0.04,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 2.9,
    rimLightColor: 0x25f4ee,
    update(elapsed) {
      planeGroup.position.set(Math.sin(elapsed * 2.1) * 0.95, Math.sin(elapsed * 4.2) * 0.28, Math.cos(elapsed * 2.1) * 0.45);
      planeGroup.rotation.y = Math.cos(elapsed * 2.1) * 0.65;
      planeGroup.rotation.x = Math.sin(elapsed * 2.1) * 0.32;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Velvet Rose Bouquet (g_bouquet) — Cone wrap + multi-rose cluster + floating petals
function buildBouquetScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.95, 1.35);
  const stage = new THREE.Group();
  stage.position.y = -0.2;
  root.add(stage);

  const wrapMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x831843, roughness: 0.65 }));
  const roseMat = tr.mat(new THREE.MeshPhysicalMaterial({ color: 0xf23868, roughness: 0.22, clearcoat: 0.7 }));
  const goldMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.25, metalness: 0.9 }));

  const cone = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.58, 1.15, 20, 1, true)), wrapMat);
  cone.rotation.x = Math.PI;
  cone.position.y = -0.18;
  const ribbon = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(0.28, 0.045, 10, 24)), goldMat);
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.y = -0.25;
  stage.add(cone, ribbon);

  const bloomOffsets: [number, number, number][] = [
    [0, 0.55, 0],
    [-0.32, 0.44, 0.16],
    [0.32, 0.44, 0.16],
    [0, 0.42, -0.3],
    [-0.22, 0.46, -0.22],
    [0.22, 0.46, -0.22],
  ];
  for (const [bx, by, bz] of bloomOffsets) {
    const bloom = new THREE.Mesh(tr.geo(new THREE.DodecahedronGeometry(0.22, 1)), roseMat);
    bloom.position.set(bx, by, bz);
    stage.add(bloom);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.2, 0.7, 3.35),
    cameraTarget: new THREE.Vector3(0, 0.15, 0),
    fogColor: 0x260818,
    fogDensity: 0.045,
    keyLightColor: 0xffe4ec,
    keyLightIntensity: 3.1,
    rimLightColor: 0xffd166,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.55);
      stage.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      stage.rotation.y = elapsed * 0.65;
      stage.position.y = -0.2 + Math.sin(elapsed * 2.4) * 0.06;
    },
    dispose() {
      tr.dispose();
    },
  };
}

// Iced Boba & Matcha (g_boba) — Frosted cup, matcha fill, floating pearls & straw
function buildBobaScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.94, 1.3);
  const cup = new THREE.Group();
  cup.position.y = -0.2;
  root.add(cup);

  const matchaMat = tr.mat(new THREE.MeshPhysicalMaterial({ color: 0x34d399, roughness: 0.18, clearcoat: 0.85 }));
  const lidMat = tr.mat(new THREE.MeshPhysicalMaterial({ color: 0xecfdf5, roughness: 0.12, transparent: true, opacity: 0.7 }));
  const pearlMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.25 }));
  const strawMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xf23868, roughness: 0.3 }));

  const body = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.52, 0.38, 1.15, 28)), matchaMat);
  const dome = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.52, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2)), lidMat);
  dome.position.y = 0.58;
  const straw = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.065, 0.065, 1.45, 14)), strawMat);
  straw.position.set(0.12, 0.62, 0);
  straw.rotation.z = -0.18;
  cup.add(body, dome, straw);

  const pearls: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i += 1) {
    const p = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.085, 12, 12)), pearlMat);
    const a = (i / 8) * Math.PI * 2;
    p.position.set(Math.cos(a) * 0.25, -0.36 + (i % 2) * 0.14, Math.sin(a) * 0.25);
    cup.add(p);
    pearls.push(p);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0.3, 0.5, 3.25),
    cameraTarget: new THREE.Vector3(0, 0.1, 0),
    fogColor: 0x07241a,
    fogDensity: 0.04,
    keyLightColor: 0xecfdf5,
    keyLightIntensity: 3.0,
    rimLightColor: 0x25f4ee,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.55);
      cup.scale.setScalar(Math.max(0.01, easeOutBack(enter)));
      cup.rotation.y = elapsed * 0.75;
      cup.rotation.z = Math.sin(elapsed * 2.5) * 0.07;
      pearls.forEach((p, idx) => {
        p.position.y = -0.34 + Math.abs(Math.sin(elapsed * 3.5 + idx)) * 0.22;
      });
    },
    dispose() {
      tr.dispose();
    },
  };
}

// ============================================================================
// NEPAL + TIKTOK 4-TIER ADDITIONAL 3D SCENES (Money Gun, Rocket, Lion, Planet, Universe, AR Glasses, Cake)
// ============================================================================

function buildMoneyGunScene(tr: ResourceTracker, isDiamond = false): Gift3DInstance {
  const root = new THREE.Group();
  const blaster = new THREE.Group();
  blaster.position.set(-0.35, 0.08, 0);
  root.add(blaster);

  const bodyColor = isDiamond ? 0x38bdf8 : 0xffd166;
  const trimColor = isDiamond ? 0xe0f2fe : 0xf59e0b;
  const bodyMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: bodyColor, roughness: 0.14, metalness: 0.92, clearcoat: 0.8 })
  );
  const trimMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.2, metalness: 0.85 })
  );
  const billMat = tr.mat(
    new THREE.MeshStandardMaterial({
      color: isDiamond ? 0x25f4ee : 0x22c55e,
      emissive: isDiamond ? 0x0e7490 : 0x15803d,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    })
  );

  const barrel = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(1.1, 0.42, 0.28)), bodyMat);
  const grip = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.28, 0.62, 0.24)), trimMat);
  grip.position.set(-0.3, -0.42, 0);
  grip.rotation.z = -0.25;
  const nozzle = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 16)), trimMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.set(0.62, 0.05, 0);
  blaster.add(barrel, grip, nozzle);

  const noteGeo = tr.geo(isDiamond ? new THREE.OctahedronGeometry(0.11, 0) : new THREE.PlaneGeometry(0.32, 0.16));
  const noteCount = 26;
  const notes = new THREE.InstancedMesh(noteGeo, billMat, noteCount);
  notes.frustumCulled = false;
  root.add(notes);

  return {
    root,
    cameraPos: new THREE.Vector3(0.4, 0.6, 3.55),
    cameraTarget: new THREE.Vector3(0.1, 0.1, 0),
    fogColor: isDiamond ? 0x071828 : 0x0b1f12,
    fogDensity: 0.045,
    keyLightColor: isDiamond ? 0xe0f2fe : 0xfef3c7,
    keyLightIntensity: 3.1,
    rimLightColor: isDiamond ? 0x25f4ee : 0x4ade80,
    update(elapsed) {
      const kick = Math.sin(elapsed * 12) * 0.08;
      blaster.position.x = -0.35 - Math.max(0, kick);
      blaster.rotation.z = Math.max(0, kick) * 0.8 + 0.12;
      blaster.rotation.y = Math.sin(elapsed * 1.4) * 0.22;

      for (let i = 0; i < noteCount; i += 1) {
        const cyc = (elapsed * 0.95 + i / noteCount) % 1;
        const spread = ((i % 7) - 3) * 0.24;
        _dummy.position.set(
          0.35 + cyc * 2.1,
          0.18 + Math.sin(cyc * Math.PI) * 0.85 - cyc * 0.9 + (i % 3) * 0.12,
          spread
        );
        _dummy.rotation.set(elapsed * 5 + i, elapsed * 4 + i, elapsed * 3);
        _dummy.scale.setScalar(0.8 + (i % 3) * 0.22);
        _dummy.updateMatrix();
        notes.setMatrixAt(i, _dummy.matrix);
      }
      notes.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      tr.dispose();
    },
  };
}

function buildRocketScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  const rocket = new THREE.Group();
  root.add(rocket);

  const hullMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0.55, clearcoat: 0.95 })
  );
  const noseMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xf23868, roughness: 0.2, metalness: 0.65 })
  );
  const finMat = tr.mat(new THREE.MeshStandardMaterial({ color: 0xff7b54, roughness: 0.3 }));
  const flameMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0xffd166 }));

  const body = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.32, 0.36, 1.25, 24)), hullMat);
  const nose = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.32, 0.62, 24)), noseMat);
  nose.position.y = 0.93;
  const windowRing = new THREE.Mesh(
    tr.geo(new THREE.SphereGeometry(0.14, 16, 16)),
    tr.mat(new THREE.MeshStandardMaterial({ color: 0x25f4ee, emissive: 0x0e7490, emissiveIntensity: 0.8 }))
  );
  windowRing.position.set(0, 0.22, 0.28);
  rocket.add(body, nose, windowRing);

  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const fin = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.08, 0.42, 0.36)), finMat);
    fin.position.set(Math.sin(a) * 0.4, -0.45, Math.cos(a) * 0.4);
    fin.rotation.y = a;
    rocket.add(fin);
  }

  const flame = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.24, 0.72, 16)), flameMat);
  flame.rotation.x = Math.PI;
  flame.position.y = -0.96;
  rocket.add(flame);

  return {
    root,
    cameraPos: new THREE.Vector3(0.4, 0.6, 3.65),
    cameraTarget: new THREE.Vector3(0, 0.1, 0),
    fogColor: 0x090b1f,
    fogDensity: 0.045,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 3.0,
    rimLightColor: 0xff7b54,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.7);
      rocket.position.y = -1.2 + easeOutBack(enter) * 1.2 + Math.sin(elapsed * 4) * 0.08;
      rocket.rotation.y = elapsed * 1.2;
      rocket.rotation.z = -0.15;
      flame.scale.set(1, 0.85 + Math.abs(Math.sin(elapsed * 24)) * 0.7, 1);
    },
    dispose() {
      tr.dispose();
    },
  };
}

function buildSunglassesScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  const glasses = new THREE.Group();
  root.add(glasses);

  const frameMat = tr.mat(new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.8, clearcoat: 1 }));
  const lensMatCyan = tr.mat(new THREE.MeshPhysicalMaterial({ color: 0x25f4ee, emissive: 0x0e7490, emissiveIntensity: 0.65, roughness: 0.08, clearcoat: 1 }));
  const lensMatPink = tr.mat(new THREE.MeshPhysicalMaterial({ color: 0xf23868, emissive: 0x881337, emissiveIntensity: 0.65, roughness: 0.08, clearcoat: 1 }));

  const leftLens = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.82, 0.48, 0.08)), lensMatCyan);
  leftLens.position.set(-0.56, 0, 0);
  const rightLens = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.82, 0.48, 0.08)), lensMatPink);
  rightLens.position.set(0.56, 0, 0);
  const bridge = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.32, 0.1, 0.08)), frameMat);
  bridge.position.set(0, 0.08, 0);
  glasses.add(leftLens, rightLens, bridge);

  for (const dir of [-1, 1]) {
    const arm = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.08, 0.1, 1.05)), frameMat);
    arm.position.set(dir * 0.98, 0.08, -0.52);
    glasses.add(arm);
  }

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.35, 3.2),
    cameraTarget: new THREE.Vector3(0, 0, 0),
    fogColor: 0x090b18,
    fogDensity: 0.04,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 3.1,
    rimLightColor: 0x25f4ee,
    update(elapsed) {
      const drop = Math.min(1, elapsed / 0.55);
      glasses.position.y = (1 - easeOutBack(drop)) * 1.6 + Math.sin(elapsed * 2.5) * 0.06;
      glasses.rotation.y = Math.sin(elapsed * 1.5) * 0.45;
    },
    dispose() {
      tr.dispose();
    },
  };
}

function buildLionScene(tr: ResourceTracker): Gift3DInstance {
  const root = new THREE.Group();
  addContactShadow(tr, root, -0.98, 1.75);
  const lion = new THREE.Group();
  root.add(lion);

  const goldMat = tr.mat(
    new THREE.MeshPhysicalMaterial({ color: 0xffd166, emissive: 0x92400e, emissiveIntensity: 0.4, roughness: 0.18, metalness: 0.92, clearcoat: 0.8 })
  );
  const maneMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45, metalness: 0.45 })
  );
  const eyeMat = tr.mat(new THREE.MeshBasicMaterial({ color: 0x25f4ee }));

  const head = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.62, 24, 20)), goldMat);
  const snout = new THREE.Mesh(tr.geo(new THREE.BoxGeometry(0.42, 0.32, 0.44)), goldMat);
  snout.position.set(0, -0.14, 0.52);
  lion.add(head, snout);

  // Sculpted radial mane spikes
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const spike = new THREE.Mesh(tr.geo(new THREE.ConeGeometry(0.2, 0.56, 6)), maneMat);
    spike.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, -0.08);
    spike.rotation.z = a - Math.PI / 2;
    lion.add(spike);
  }

  // Crown + glowing eyes
  const crown = new THREE.Mesh(tr.geo(new THREE.CylinderGeometry(0.32, 0.25, 0.2, 6)), goldMat);
  crown.position.set(0, 0.72, 0.05);
  const leftEye = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.075, 10, 10)), eyeMat);
  leftEye.position.set(-0.22, 0.14, 0.54);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.22;
  lion.add(crown, leftEye, rightEye);

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.45, 3.65),
    cameraTarget: new THREE.Vector3(0, 0.05, 0),
    fogColor: 0x210d04,
    fogDensity: 0.045,
    keyLightColor: 0xfef3c7,
    keyLightIntensity: 3.3,
    rimLightColor: 0xf23868,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.65);
      const roarPulse = 1 + Math.sin(elapsed * 6) * 0.05;
      lion.scale.setScalar(Math.max(0.01, easeOutBack(enter) * roarPulse));
      lion.rotation.y = Math.sin(elapsed * 1.4) * 0.38;
    },
    dispose() {
      tr.dispose();
    },
  };
}

function buildUniverseScene(tr: ResourceTracker, isPlanet = false): Gift3DInstance {
  const root = new THREE.Group();
  const stage = new THREE.Group();
  root.add(stage);

  const coreMat = tr.mat(
    new THREE.MeshPhysicalMaterial({
      color: isPlanet ? 0x0ea5e9 : 0xe879f9,
      emissive: isPlanet ? 0x0369a1 : 0x7e22ce,
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.5,
      clearcoat: 1,
    })
  );
  const goldRingMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xb45309, emissiveIntensity: 0.5, metalness: 0.9, roughness: 0.2 })
  );
  const cyanRingMat = tr.mat(
    new THREE.MeshStandardMaterial({ color: 0x25f4ee, emissive: 0x0e7490, emissiveIntensity: 0.7, metalness: 0.85, roughness: 0.2 })
  );

  const sphere = new THREE.Mesh(tr.geo(new THREE.SphereGeometry(0.68, 32, 24)), coreMat);
  const ring1 = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.22, 0.045, 12, 64)), goldRingMat);
  ring1.rotation.set(1.2, 0.25, 0);
  const ring2 = new THREE.Mesh(tr.geo(new THREE.TorusGeometry(1.52, 0.032, 12, 64)), cyanRingMat);
  ring2.rotation.set(-0.95, -0.35, 0);
  stage.add(sphere, ring1, ring2);

  const starCount = 120;
  const stars = new THREE.InstancedMesh(
    tr.geo(new THREE.OctahedronGeometry(0.03, 0)),
    tr.mat(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    starCount
  );
  stars.frustumCulled = false;
  stage.add(stars);

  return {
    root,
    cameraPos: new THREE.Vector3(0, 0.85, 3.95),
    cameraTarget: new THREE.Vector3(0, 0, 0),
    fogColor: 0x050214,
    fogDensity: 0.045,
    keyLightColor: 0xf5d0fe,
    keyLightIntensity: 3.1,
    rimLightColor: 0x25f4ee,
    update(elapsed) {
      const enter = Math.min(1, elapsed / 0.75);
      stage.scale.setScalar(easeOutBack(enter));
      sphere.rotation.y = elapsed * 0.7;
      ring1.rotation.z = elapsed * 0.9;
      ring2.rotation.z = -elapsed * 0.75;

      for (let i = 0; i < starCount; i += 1) {
        const a = elapsed * 0.55 + (i / starCount) * Math.PI * 6;
        const r = 0.9 + (i % 12) * 0.12;
        _dummy.position.set(Math.cos(a) * r, Math.sin(i * 1.7 + elapsed) * 0.8, Math.sin(a) * r);
        _dummy.scale.setScalar(0.6 + Math.sin(elapsed * 4 + i) * 0.4);
        _dummy.updateMatrix();
        stars.setMatrixAt(i, _dummy.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      tr.dispose();
    },
  };
}

export function buildGift3DScene(
  giftId: string | undefined,
  options: { accentHex: string; isPackage?: boolean }
): Gift3DInstance {
  const tr = new ResourceTracker();

  if (options.isPackage || giftId === 'package') {
    return buildPackageScene(tr, options.accentHex);
  }

  switch (giftId) {
    case 'g_superbike':
      return buildSuperbikeScene(tr);
    case 'g_scooter':
      return buildScooterScene(tr);
    case 'g_helicopter':
    case 'g_diamond_flight':
      return buildHelicopterScene(tr);
    case 'g_phoenix':
    case 'g_thunder_garuda':
      return buildPhoenixScene(tr);
    case 'g_dj_booth':
    case 'g_gg_pulse':
      return buildDjBoothScene(tr);
    case 'g_trophy':
    case 'g_confetti_blast':
    case 'g_birthday_stage':
      return buildTrophyScene(tr);
    case 'g_shooting_star':
      return buildShootingStarScene(tr);
    case 'g_paper_plane':
      return buildPaperPlaneScene(tr);
    case 'g_bouquet':
    case 'g_perfume':
      return buildBouquetScene(tr);
    case 'g_boba':
    case 'g_ice_cream':
      return buildBobaScene(tr);
    case 'g_love_heart':
    case 'g_heart_me':
    case 'g_finger_heart':
      return buildLoveHeartScene(tr);
    case 'g_flying_kiss':
      return buildFlyingKissScene(tr);
    case 'g_love_letter':
      return buildLoveLetterScene(tr);
    case 'g_promise_ring':
      return buildPromiseRingScene(tr);
    case 'g_love_wings':
      return buildLoveWingsScene(tr);
    case 'g_chiya':
      return buildChiyaScene(tr);
    case 'g_momo':
      return buildMomoScene(tr);
    case 'g_rose':
      return buildRoseScene(tr);
    case 'g_selroti':
      return buildSelrotiScene(tr);
    case 'g_laphing':
      return buildLaphingScene(tr);
    case 'g_marigold':
    case 'g_friendship_band':
      return buildMarigoldScene(tr);
    case 'g_khukuri':
      return buildKhukuriScene(tr);
    case 'g_dhaka':
      return buildDhakaScene(tr);
    case 'g_lantern':
      return buildLanternScene(tr);
    case 'g_sarangi':
      return buildSarangiScene(tr);
    case 'g_yacht':
      return buildYachtScene(tr);
    case 'g_supercar':
      return buildSupercarScene(tr);
    case 'g_palace':
      return buildPalaceScene(tr);
    case 'g_everest':
      return buildEverestScene(tr);
    case 'g_galaxy':
      return buildGalaxyScene(tr);
    case 'g_tika_jamara':
      return buildTikaJamaraScene(tr);
    case 'g_tihar_diyo':
      return buildTiharDiyoScene(tr);
    case 'g_holi_abir':
      return buildHoliAbirScene(tr);
    case 'g_chhath_arghya':
      return buildChhathArghyaScene(tr);
    case 'g_yomari':
      return buildYomariScene(tr);
    case 'g_damaru_trishul':
      return buildDamaruTrishulScene(tr);
    case 'g_teej_madal':
      return buildTeejMadalScene(tr);
    case 'g_money_gun':
      return buildMoneyGunScene(tr, false);
    case 'g_diamond_gun':
      return buildMoneyGunScene(tr, true);
    case 'g_rocket':
    case 'g_interstellar':
      return buildRocketScene(tr);
    case 'g_sunglasses_ar':
      return buildSunglassesScene(tr);
    case 'g_lion':
      return buildLionScene(tr);
    case 'g_planet':
      return buildUniverseScene(tr, true);
    case 'g_universe':
      return buildUniverseScene(tr, false);
    default:
      return buildPackageScene(tr, options.accentHex);
  }
}
