import * as THREE from 'three';
import {
  createStrawTexture,
  createStripedTexture,
  createSignTexture,
  createCoinFaceTexture,
  createWaterTexture,
} from './textures.js';
import { POWERUP_META } from './constants.js';

export class AssetFactory {
  constructor() {
    this.strawTex = createStrawTexture();
    this.hazardTex = createStripedTexture('#d62828', '#fff5e0', false);
    this.canopyTexA = createStripedTexture('#e63946', '#ffd166', true);
    this.canopyTexB = createStripedTexture('#0ea5e9', '#fef08a', true);
    this.stopSignTex = createSignTexture('STOP', '#d62828', '#fff7e6', '#ffd166');
    this.railSignTex = createSignTexture('RAIL', '#f59e0b', '#1c1917', '#dc2626');
    this.coinFaceTex = createCoinFaceTexture();
    this.puddleTex = createWaterTexture('#3e6875');

    // Shared geometries for mobile-friendly performance
    this.coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.11, 16);
    this.coinGeo.rotateX(Math.PI / 2);
    this.coinMatEdge = new THREE.MeshStandardMaterial({
      color: '#e69f00',
      metalness: 0.72,
      roughness: 0.25,
      emissive: '#a15c00',
      emissiveIntensity: 0.18,
    });
    this.coinMatFace = new THREE.MeshStandardMaterial({
      map: this.coinFaceTex,
      metalness: 0.65,
      roughness: 0.22,
      emissive: '#ffaa00',
      emissiveIntensity: 0.22,
    });
  }

  createCoin() {
    const mesh = new THREE.Mesh(this.coinGeo, [
      this.coinMatEdge,
      this.coinMatFace,
      this.coinMatFace,
    ]);
    mesh.castShadow = false;
    return mesh;
  }

  createPowerup(type) {
    const meta = POWERUP_META[type];
    const group = new THREE.Group();

    // Glowing halo ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: meta.accent, transparent: true, opacity: 0.85 })
    );
    group.add(ring);

    const baseMat = new THREE.MeshStandardMaterial({
      color: meta.color,
      emissive: meta.color,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.35,
    });

    if (type === 'magnet') {
      const u = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 10, 18, Math.PI), baseMat);
      u.rotation.z = Math.PI;
      u.position.y = 0.06;
      const tipMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', metalness: 0.7, roughness: 0.25 });
      const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), tipMat);
      tipL.position.set(-0.32, 0.18, 0);
      const tipR = tipL.clone();
      tipR.position.x = 0.32;
      group.add(u, tipL, tipR);
    } else if (type === 'speed') {
      // Brass kulhad chai turbo / flame bolt
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.56, 12), baseMat);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.04, 8, 16),
        new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd166', emissiveIntensity: 0.5 })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.28;
      group.add(cup, rim);
    } else if (type === 'shield') {
      const disc = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), baseMat);
      disc.scale.set(1, 1.1, 0.5);
      group.add(disc);
    } else if (type === 'double') {
      const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 18), baseMat);
      medallion.rotation.x = Math.PI / 2;
      const inner = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.14, 0.2),
        new THREE.MeshStandardMaterial({ color: '#fff7ed', emissive: '#fde047', emissiveIntensity: 0.4 })
      );
      const inner2 = inner.clone();
      inner2.rotation.z = Math.PI / 2;
      group.add(medallion, inner, inner2);
    } else if (type === 'fly') {
      // Miniature festive patang kite
      const diamond = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.08), baseMat);
      diamond.rotation.z = Math.PI / 4;
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.34, 4),
        new THREE.MeshStandardMaterial({ color: '#ffeb3b', emissive: '#eab308', emissiveIntensity: 0.3 })
      );
      tail.position.y = -0.46;
      group.add(diamond, tail);
    }

    return group;
  }

  /**
   * Builds an obstacle and returns { mesh, type, action, halfW, halfD, minY, maxY, speed, isTrain }
   * action: 'dodge' | 'jump' | 'slide' | 'jump_or_dodge'
   */
  createObstacle(type, world) {
    const g = new THREE.Group();
    const darkMat = new THREE.MeshStandardMaterial({ color: '#262322', roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#8f5932', roughness: 0.85 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#4c5259', metalness: 0.55, roughness: 0.45 });

    if (type === 'tractor') {
      const bodyColor = world.id === 'punjab' ? '#1d4ed8' : '#c92a2a';
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.15 });
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.85, 2.75), bodyMat);
      chassis.position.set(0, 1.05, 0);
      chassis.castShadow = true;
      g.add(chassis);

      // Hood
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.72, 1.75), bodyMat);
      hood.position.set(0, 1.65, 0.5);
      hood.castShadow = true;
      g.add(hood);

      // Roof canopy
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.45), new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 }));
      roof.position.set(0, 2.85, -0.58);
      roof.castShadow = true;
      g.add(roof);
      [[-0.78, -1.2], [0.78, -1.2], [-0.78, 0.0], [0.78, 0.0]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.4, 6), ironMat);
        post.position.set(px, 2.15, pz);
        g.add(post);
      });

      // Exhaust pipe
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8), ironMat);
      exhaust.position.set(0.45, 2.25, 0.75);
      g.add(exhaust);

      // Huge rear wheels & small front wheels
      const rearGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.42, 14);
      rearGeo.rotateZ(Math.PI / 2);
      [-0.95, 0.95].forEach((wx) => {
        const w = new THREE.Mesh(rearGeo, darkMat);
        w.position.set(wx, 0.75, -0.68);
        w.castShadow = true;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.46, 10), new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.4 }));
        rim.rotation.z = Math.PI / 2;
        rim.position.set(wx, 0.75, -0.68);
        g.add(w, rim);
      });
      const frontGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
      frontGeo.rotateZ(Math.PI / 2);
      [-0.82, 0.82].forEach((wx) => {
        const w = new THREE.Mesh(frontGeo, darkMat);
        w.position.set(wx, 0.42, 1.05);
        w.castShadow = true;
        g.add(w);
      });

      // Headlights facing player (+Z)
      const lightMat = new THREE.MeshBasicMaterial({ color: '#fff3a8' });
      [-0.42, 0.42].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.CircleGeometry(0.14, 10), lightMat);
        hl.position.set(lx, 1.55, 1.39);
        g.add(hl);
      });

      return { mesh: g, type, action: 'dodge', halfW: 1.02, halfD: 1.55, minY: 0, maxY: 2.9, speed: 0 };
    }

    if (type === 'bullock') {
      // Traditional wooden cart loaded with colorful sacks
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 2.4), woodMat);
      bed.position.set(0, 0.95, 0);
      bed.castShadow = true;
      g.add(bed);

      // Side slats
      [-0.88, 0.88].forEach((sx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 2.4), woodMat);
        rail.position.set(sx, 1.32, 0);
        rail.castShadow = true;
        g.add(rail);
      });

      // Stacked burlap grain sacks / harvest
      const sackColors = ['#d8b982', '#c79b5b', '#e6c88d', '#a66b3a'];
      for (let i = 0; i < 4; i++) {
        const sack = new THREE.Mesh(
          new THREE.BoxGeometry(0.76, 0.46, 0.92),
          new THREE.MeshStandardMaterial({ color: sackColors[i % sackColors.length], roughness: 0.95 })
        );
        sack.position.set((i % 2 === 0 ? -0.38 : 0.38), 1.3 + Math.floor(i / 2) * 0.4, (i < 2 ? -0.2 : 0.25));
        sack.rotation.y = (i - 1.5) * 0.08;
        sack.castShadow = true;
        g.add(sack);
      }

      // Large wooden spoked wheels
      const wheelGeo = new THREE.TorusGeometry(0.78, 0.09, 8, 16);
      wheelGeo.rotateY(Math.PI / 2);
      [-1.02, 1.02].forEach((wx) => {
        const rim = new THREE.Mesh(wheelGeo, woodMat);
        rim.position.set(wx, 0.84, 0);
        rim.castShadow = true;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 8), ironMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0.84, 0);
        g.add(rim, hub);
        for (let s = 0; s < 4; s++) {
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.48, 0.06), woodMat);
          spoke.position.set(wx, 0.84, 0);
          spoke.rotation.x = (s / 4) * Math.PI;
          g.add(spoke);
        }
      });

      // Twin cute stylized oxen resting in front (+Z)
      const oxMat = new THREE.MeshStandardMaterial({ color: '#ece5d8', roughness: 0.8 });
      const hornMat = new THREE.MeshStandardMaterial({ color: '#c48f3d', roughness: 0.6 });
      [-0.55, 0.55].forEach((ox) => {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 1.05), oxMat);
        body.position.set(ox, 0.88, 1.8);
        body.castShadow = true;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.42), oxMat);
        head.position.set(ox, 1.08, 2.42);
        const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 6), hornMat);
        h1.position.set(ox - 0.18, 1.32, 2.4);
        h1.rotation.z = 0.45;
        const h2 = h1.clone();
        h2.position.x = ox + 0.18;
        h2.rotation.z = -0.45;
        const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), woodMat);
        yoke.position.set(0, 1.24, 1.55);
        g.add(body, head, h1, h2, yoke);
        [-0.18, 0.18].forEach((lx) => {
          [-0.32, 0.32].forEach((lz) => {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 0.14), oxMat);
            leg.position.set(ox + lx, 0.3, 1.8 + lz);
            g.add(leg);
          });
        });
      });

      return { mesh: g, type, action: 'dodge', halfW: 1.06, halfD: 2.1, minY: 0, maxY: 2.0, speed: 0 };
    }

    if (type === 'haystack') {
      const strawMat = new THREE.MeshStandardMaterial({ map: this.strawTex, roughness: 0.96 });
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.08, 1.3, 14), strawMat);
      b1.position.y = 0.65;
      b1.castShadow = true;
      const b2 = new THREE.Mesh(new THREE.ConeGeometry(0.98, 1.05, 14), strawMat);
      b2.position.y = 1.8;
      b2.castShadow = true;
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.055, 6, 16), new THREE.MeshStandardMaterial({ color: '#b45309' }));
      rope.rotation.x = Math.PI / 2;
      rope.position.y = 0.72;
      g.add(b1, b2, rope);
      return { mesh: g, type, action: 'dodge', halfW: 0.92, halfD: 0.95, minY: 0, maxY: 2.35, speed: 0 };
    }

    if (type === 'lowHay') {
      const strawMat = new THREE.MeshStandardMaterial({ map: this.strawTex, roughness: 0.96 });
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.25, 14), strawMat);
      bale.rotation.z = Math.PI / 2;
      bale.position.y = 0.55;
      bale.castShadow = true;
      const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.035, 6, 16), new THREE.MeshStandardMaterial({ color: '#9a3412' }));
      band1.rotation.y = Math.PI / 2;
      band1.position.set(-0.62, 0.55, 0);
      const band2 = band1.clone();
      band2.position.x = 0.62;
      g.add(bale, band1, band2);
      return { mesh: g, type, action: 'jump', halfW: 1.08, halfD: 0.62, minY: 0, maxY: 1.02, speed: 0 };
    }

    if (type === 'marketCart') {
      // Colorful Indian village fruit/veg thela cart with striped canopy
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.25, 2.2), woodMat);
      base.position.y = 0.85;
      base.castShadow = true;
      g.add(base);

      // Produce crates
      const produceColors = ['#f97316', '#ef4444', '#22c55e', '#facc15', '#ec4899'];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const mound = new THREE.Mesh(
            new THREE.SphereGeometry(0.28, 8, 8),
            new THREE.MeshStandardMaterial({ color: produceColors[(r * 3 + c) % produceColors.length], roughness: 0.6 })
          );
          mound.position.set((c - 1) * 0.56, 1.15, (r - 0.5) * 0.72);
          mound.scale.set(1, 0.7, 1);
          g.add(mound);
        }
      }

      // Canopy poles & striped awning
      const canopyMat = new THREE.MeshStandardMaterial({
        map: Math.random() > 0.5 ? this.canopyTexA : this.canopyTexB,
        roughness: 0.78,
        side: THREE.DoubleSide,
      });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 2.55), canopyMat);
      roof.position.y = 2.45;
      roof.castShadow = true;
      g.add(roof);

      [[-0.92, -1.0], [0.92, -1.0], [-0.92, 1.0], [0.92, 1.0]].forEach(([px, pz]) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), woodMat);
        p.position.set(px, 1.65, pz);
        g.add(p);
      });

      const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12);
      wGeo.rotateZ(Math.PI / 2);
      [-1.02, 1.02].forEach((wx) => {
        const w = new THREE.Mesh(wGeo, ironMat);
        w.position.set(wx, 0.42, 0);
        g.add(w);
      });

      return { mesh: g, type, action: 'dodge', halfW: 1.08, halfD: 1.18, minY: 0, maxY: 2.55, speed: 0 };
    }

    if (type === 'pothole') {
      // Water-filled muddy village pothole (jump over!)
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 1.28, 0.1, 16),
        new THREE.MeshStandardMaterial({ color: '#6b4728', roughness: 0.95 })
      );
      rim.scale.set(1.05, 1, 1.35);
      rim.position.y = 0.03;
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(0.98, 0.98, 0.12, 16),
        new THREE.MeshStandardMaterial({
          map: this.puddleTex,
          roughness: 0.12,
          metalness: 0.35,
          transparent: true,
          opacity: 0.9,
        })
      );
      water.scale.set(1.05, 1, 1.35);
      water.position.y = 0.04;
      // Floating lotus leaf / ripple ring
      const ripple = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.03, 6, 20),
        new THREE.MeshBasicMaterial({ color: '#e0f7fa', transparent: true, opacity: 0.65 })
      );
      ripple.rotation.x = Math.PI / 2;
      ripple.position.y = 0.11;
      g.add(rim, water, ripple);

      return { mesh: g, type, action: 'jump', halfW: 0.95, halfD: 1.22, minY: 0, maxY: 0.55, speed: 0 };
    }

    if (type === 'barrierLow') {
      // Jumpable striped bamboo/road barricade
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(2.45, 0.42, 0.22),
        new THREE.MeshStandardMaterial({ map: this.hazardTex, roughness: 0.55 })
      );
      plank.position.y = 0.78;
      plank.castShadow = true;
      g.add(plank);
      [-1.08, 1.08].forEach((px) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.35), woodMat);
        leg.position.set(px, 0.52, 0);
        leg.castShadow = true;
        g.add(leg);
      });
      return { mesh: g, type, action: 'jump', halfW: 1.16, halfD: 0.34, minY: 0, maxY: 1.0, speed: 0 };
    }

    if (type === 'barrierHigh') {
      // Overhead village festoon/road sign barrier — SLIDE under!
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.55, 0.92, 0.24),
        new THREE.MeshStandardMaterial({ map: this.stopSignTex, roughness: 0.5 })
      );
      board.position.y = 2.02;
      board.castShadow = true;
      g.add(board);
      const hazardTop = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.22, 0.26),
        new THREE.MeshStandardMaterial({ map: this.hazardTex, roughness: 0.5 })
      );
      hazardTop.position.y = 1.48;
      g.add(hazardTop);
      [-1.2, 1.2].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.75, 8), ironMat);
        post.position.set(px, 1.37, 0);
        post.castShadow = true;
        g.add(post);
      });
      return { mesh: g, type, action: 'slide', halfW: 1.18, halfD: 0.35, minY: 1.25, maxY: 2.7, speed: 0 };
    }

    if (type === 'auto') {
      // Iconic Indian green & yellow moving auto-rickshaw!
      const greenMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.45 });
      const yellowMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.72, 2.55), greenMat);
      base.position.y = 0.68;
      base.castShadow = true;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.92, 2.05), yellowMat);
      cabin.position.set(0, 1.42, -0.18);
      cabin.castShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.18, 2.28), new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.85 }));
      roof.position.set(0, 1.92, -0.12);
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(1.38, 0.56, 0.08),
        new THREE.MeshStandardMaterial({ color: '#93c5fd', roughness: 0.15, metalness: 0.5 })
      );
      glass.position.set(0, 1.46, 0.88);
      const hl = new THREE.Mesh(
        new THREE.CircleGeometry(0.18, 12),
        new THREE.MeshBasicMaterial({ color: '#fef9c3' })
      );
      hl.position.set(0, 0.72, 1.29);
      const wGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12);
      wGeo.rotateZ(Math.PI / 2);
      [[-0.86, -0.78], [0.86, -0.78], [0, 1.0]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wGeo, darkMat);
        w.position.set(wx, 0.28, wz);
        g.add(w);
      });
      g.add(base, cabin, roof, glass, hl);

      return { mesh: g, type, action: 'dodge', halfW: 0.92, halfD: 1.35, minY: 0, maxY: 2.05, speed: 7.5 };
    }

    // Passing Indian Express Train!
    const engineMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.42, metalness: 0.2 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.85, 11.2), engineMat);
    body.position.set(0, 1.75, 0);
    body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.42, 11.24), stripeMat);
    stripe.position.set(0, 1.35, 0);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.6, 1.0), redMat);
    nose.position.set(0, 1.2, 5.75);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.35, 11.0), ironMat);
    roof.position.set(0, 3.3, 0);
    const windowMat = new THREE.MeshBasicMaterial({ color: '#ffe599' });
    for (let i = 0; i < 5; i++) {
      const wz = -3.8 + i * 1.95;
      [-1.24, 1.24].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.72), windowMat);
        win.position.set(wx, 2.2, wz);
        win.rotation.y = wx > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(win);
      });
    }
    const frontLight = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 14),
      new THREE.MeshBasicMaterial({ color: '#fffde7' })
    );
    frontLight.position.set(0, 2.45, 5.62);
    const windshield = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.8),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.2 })
    );
    windshield.position.set(0, 2.45, 5.61);
    const cowcatcher = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.38, 0.6), new THREE.MeshStandardMaterial({ map: this.hazardTex }));
    cowcatcher.position.set(0, 0.38, 6.28);

    // Steel wheels
    const twGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.22, 12);
    twGeo.rotateZ(Math.PI / 2);
    [-4.2, -1.6, 1.6, 4.2].forEach((wz) => {
      [-1.18, 1.18].forEach((wx) => {
        const w = new THREE.Mesh(twGeo, darkMat);
        w.position.set(wx, 0.38, wz);
        g.add(w);
      });
    });

    g.add(body, stripe, nose, roof, frontLight, windshield, cowcatcher);
    return {
      mesh: g,
      type: 'train',
      action: 'dodge',
      halfW: 1.24,
      halfD: 5.95,
      minY: 0,
      maxY: 3.45,
      speed: 14,
      isTrain: true,
    };
  }
}
