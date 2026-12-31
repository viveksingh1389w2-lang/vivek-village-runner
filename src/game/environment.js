import * as THREE from 'three';
import { ROAD_WIDTH, CHUNK_LENGTH } from './constants.js';
import {
  createRoadTexture,
  createGroundTexture,
  createBuildingFacadeTexture,
  createWaterTexture,
  createRailTieTexture,
  createStripedTexture,
} from './textures.js';

export class EnvironmentBuilder {
  constructor() {
    this.worldCache = new Map();
    this.railTex = createRailTieTexture();
    this.buntingTex = createStripedTexture('#f97316', '#facc15', true);
    this.festivalColors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#ff924c'];
  }

  getWorldMats(world) {
    if (this.worldCache.has(world.id)) return this.worldCache.get(world.id);

    const roadMat = new THREE.MeshStandardMaterial({
      map: createRoadTexture(world),
      roughness: 0.92,
      metalness: 0.02,
    });
    const groundMat = new THREE.MeshStandardMaterial({
      map: createGroundTexture(world),
      roughness: 0.96,
      metalness: 0.0,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: world.trimColor, roughness: 0.65 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: world.foliageColor, roughness: 0.85 });
    const foliageAltMat = new THREE.MeshStandardMaterial({ color: world.foliageAlt, roughness: 0.85 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.92 });
    const waterMat = new THREE.MeshStandardMaterial({
      map: createWaterTexture(world.waterColor),
      roughness: 0.18,
      metalness: 0.25,
    });
    const railMat = new THREE.MeshStandardMaterial({ map: this.railTex, roughness: 0.88 });
    const buildingMats = world.buildingColors.map(
      (col) =>
        new THREE.MeshStandardMaterial({
          map: createBuildingFacadeTexture(col, world.trimColor, world.ambientStyle === 'gujarat' ? 'hut' : 'haveli'),
          roughness: 0.78,
        })
    );

    const mats = {
      roadMat,
      groundMat,
      trimMat,
      foliageMat,
      foliageAltMat,
      trunkMat,
      waterMat,
      railMat,
      buildingMats,
    };
    this.worldCache.set(world.id, mats);
    return mats;
  }

  buildChunk(world, index, hasRailCrossing = false) {
    const mats = this.getWorldMats(world);
    const group = new THREE.Group();
    const isFestivalChunk = index % 3 === 1;
    const isCanalChunk = (world.id === 'kerala' || world.id === 'punjab') && index % 2 === 0;
    const isTempleChunk = index > 0 && index % 5 === 0;
    const isSchoolChunk = index > 0 && index % 7 === 0;

    // Road surface
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LENGTH);
    const road = new THREE.Mesh(roadGeo, mats.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    group.add(road);

    // Side countryside terrain planes
    const sideWidth = 68;
    const sideGeo = new THREE.PlaneGeometry(sideWidth, CHUNK_LENGTH);
    const leftGround = new THREE.Mesh(sideGeo, mats.groundMat);
    leftGround.rotation.x = -Math.PI / 2;
    leftGround.position.set(-(ROAD_WIDTH / 2 + sideWidth / 2), -0.04, 0);
    leftGround.receiveShadow = true;

    const rightGround = new THREE.Mesh(sideGeo, mats.groundMat);
    rightGround.rotation.x = -Math.PI / 2;
    rightGround.position.set(ROAD_WIDTH / 2 + sideWidth / 2, -0.04, 0);
    rightGround.receiveShadow = true;
    group.add(leftGround, rightGround);

    // Optional Railway Track corridor crossing beneath / along center lane when train event is active
    if (hasRailCrossing) {
      const railStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, CHUNK_LENGTH),
        mats.railMat
      );
      railStrip.rotation.x = -Math.PI / 2;
      railStrip.position.set(0, 0.025, 0);
      railStrip.receiveShadow = true;
      group.add(railStrip);
    }

    // Irrigation Canal / Kerala Backwater flanking the road!
    if (isCanalChunk) {
      [-1, 1].forEach((side) => {
        const canal = new THREE.Mesh(
          new THREE.PlaneGeometry(7.2, CHUNK_LENGTH),
          mats.waterMat
        );
        canal.rotation.x = -Math.PI / 2;
        canal.position.set(side * (ROAD_WIDTH / 2 + 4.2), -0.01, 0);
        group.add(canal);

        if (world.id === 'kerala' && Math.random() > 0.45) {
          const boat = this._createBoat(side);
          boat.position.set(side * (ROAD_WIDTH / 2 + 4.4), 0.15, (Math.random() - 0.5) * 18);
          group.add(boat);
        }
      });
    }

    // Populate roadside architecture, trees, camels, wells, stalls, schools, temples!
    const zSlots = [-12, 0, 12];
    const animables = [];

    zSlots.forEach((zOff, sIdx) => {
      [-1, 1].forEach((side) => {
        const baseX = side * (ROAD_WIDTH / 2 + (isCanalChunk ? 12.2 : 6.2));
        const jitterZ = zOff + (Math.random() - 0.5) * 2.5;
        const rotY = side === -1 ? Math.PI / 2 : -Math.PI / 2;

        if (isTempleChunk && sIdx === 1 && side === 1) {
          const temple = this._createTemple(mats, world);
          temple.position.set(baseX + side * 2.2, 0, jitterZ);
          temple.rotation.y = rotY;
          group.add(temple);
          return;
        }
        if (isSchoolChunk && sIdx === 1 && side === -1) {
          const school = this._createRuralSchool(mats);
          school.position.set(baseX + side * 2.2, 0, jitterZ);
          school.rotation.y = rotY;
          group.add(school);
          return;
        }

        const r = Math.random();
        if (r < 0.36) {
          const building = this._createBuilding(world, mats);
          building.position.set(baseX + side * (Math.random() * 2.2), 0, jitterZ);
          building.rotation.y = rotY;
          group.add(building);
        } else if (r < 0.6) {
          const tree = this._createTree(world, mats);
          tree.position.set(baseX - side * 1.1, 0, jitterZ);
          group.add(tree);
        } else if (r < 0.72 && world.hasCamels) {
          const camel = this._createCamel();
          camel.position.set(baseX - side * 1.8, 0, jitterZ);
          camel.rotation.y = side === -1 ? 0.5 : -0.5;
          group.add(camel);
        } else if (r < 0.84) {
          const stall = this._createVillageStall(mats);
          stall.position.set(baseX - side * 1.6, 0, jitterZ);
          stall.rotation.y = rotY;
          group.add(stall);
        } else {
          const well = this._createWell(mats);
          well.position.set(baseX - side * 1.4, 0, jitterZ);
          group.add(well);
        }

        // Far background tree / dune / haystack silhouette for depth!
        if (Math.random() > 0.35) {
          const bgTree = this._createTree(world, mats);
          const s = 1.15 + Math.random() * 0.5;
          bgTree.scale.setScalar(s);
          bgTree.position.set(baseX + side * (12 + Math.random() * 14), 0, jitterZ + (Math.random() - 0.5) * 6);
          group.add(bgTree);
        }
      });
    });

    // Overhead festive marigold bunting / fairy light arches!
    if (isFestivalChunk || world.id === 'gujarat') {
      const arch = this._createFestivalArch(world);
      arch.position.set(0, 0, 0);
      group.add(arch);
      animables.push(arch);
    }

    // Gujarat / festive kites soaring high overhead
    if (world.id === 'gujarat' || (isFestivalChunk && Math.random() > 0.45)) {
      for (let k = 0; k < 2; k++) {
        const kite = this._createSkyKite(this.festivalColors[(index + k) % this.festivalColors.length]);
        kite.position.set((k === 0 ? -1 : 1) * (6 + Math.random() * 8), 11 + Math.random() * 5, (Math.random() - 0.5) * 20);
        group.add(kite);
        animables.push(kite);
      }
    }

    // Glowing roadside diyas / lamp posts (shine warmly at sunset & festival night!)
    [-12, 12].forEach((lz) => {
      [-1, 1].forEach((side) => {
        const lamp = this._createLampPost(world);
        lamp.position.set(side * (ROAD_WIDTH / 2 + 0.8), 0, lz);
        group.add(lamp);
      });
    });

    // Roadside earthen pots & marigolds near curb
    [-6, 6].forEach((pz) => {
      [-1, 1].forEach((side) => {
        if (Math.random() > 0.4) {
          const pot = this._createPotCluster();
          pot.position.set(side * (ROAD_WIDTH / 2 + 1.15), 0, pz);
          group.add(pot);
        }
      });
    });

    // Railway crossing yellow/black warning poles
    if (hasRailCrossing) {
      [-1, 1].forEach((side) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.12, 3.6, 8),
          new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 })
        );
        post.position.set(side * (ROAD_WIDTH / 2 + 0.5), 1.8, 12);
        const cross1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.12), new THREE.MeshStandardMaterial({ color: '#dc2626' }));
        cross1.position.set(side * (ROAD_WIDTH / 2 + 0.5), 3.3, 12);
        cross1.rotation.z = Math.PI / 4;
        const cross2 = cross1.clone();
        cross2.rotation.z = -Math.PI / 4;
        group.add(post, cross1, cross2);
      });
    }

    return { group, animables, hasRailCrossing };
  }

  _createBuilding(world, mats) {
    const g = new THREE.Group();
    const bMat = mats.buildingMats[Math.floor(Math.random() * mats.buildingMats.length)];

    if (world.id === 'gujarat') {
      // Iconic circular mud Bhunga hut with conical thatched roof!
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.95, 3.6, 14), bMat);
      wall.position.y = 1.8;
      wall.castShadow = true;
      wall.receiveShadow = true;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(3.45, 2.6, 14),
        new THREE.MeshStandardMaterial({ color: '#c48f3d', roughness: 0.95 })
      );
      roof.position.y = 4.9;
      roof.castShadow = true;
      g.add(wall, roof);
      return g;
    }

    if (world.id === 'himachal' || world.id === 'kerala') {
      // Sloped terracotta / slate-roof house
      const w = 5.4 + Math.random() * 1.4;
      const h = 3.8 + Math.random() * 1.2;
      const d = 5.2;
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
      base.position.y = h / 2;
      base.castShadow = true;
      base.receiveShadow = true;
      const roofColor = world.id === 'kerala' ? '#b5452e' : '#4a5568';
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.4, 4),
        new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.78 })
      );
      roof.position.y = h + 1.15;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(base, roof);
      return g;
    }

    // Rajasthani Haveli / UP Village House with jharokha roof domes (chhatri)!
    const w = 5.4 + Math.random() * 2.2;
    const h = 4.8 + Math.random() * 3.4;
    const d = 5.2;
    const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
    main.position.y = h / 2;
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.55, d + 0.4), mats.trimMat);
    parapet.position.y = h + 0.25;
    g.add(parapet);

    // Traditional domed chhatri turret on taller havelis
    if (h > 5.8 || world.id === 'rajasthan') {
      const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 1.2, 8), mats.trimMat);
      domeBase.position.set(0, h + 1.0, 0);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        mats.trimMat
      );
      dome.position.set(0, h + 1.55, 0);
      dome.castShadow = true;
      const finial = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.6, 6),
        new THREE.MeshStandardMaterial({ color: '#f5b82e', metalness: 0.6, roughness: 0.3 })
      );
      finial.position.set(0, h + 2.8, 0);
      g.add(domeBase, dome, finial);
    }

    return g;
  }

  _createTree(world, mats) {
    const g = new THREE.Group();
    if (world.id === 'rajasthan' || world.id === 'kerala') {
      // Stylized Palm / Coconut tree
      const height = 6.2 + Math.random() * 2.2;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, height, 8), mats.trunkMat);
      trunk.position.y = height / 2;
      trunk.rotation.z = (Math.random() - 0.5) * 0.16;
      trunk.castShadow = true;
      g.add(trunk);

      const crown = new THREE.Group();
      crown.position.set(Math.sin(-trunk.rotation.z) * height * 0.45, height, 0);
      // Coconuts nestled beneath crown
      const nutMat = new THREE.MeshStandardMaterial({ color: '#5c3a1e', roughness: 0.85 });
      for (let c = 0; c < 3; c++) {
        const na = (c / 3) * Math.PI * 2;
        const nut = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), nutMat);
        nut.position.set(Math.sin(na) * 0.3, -0.25, Math.cos(na) * 0.3);
        crown.add(nut);
      }
      // Fuller arched 2-tier palm fronds
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const fMat = i % 2 === 0 ? mats.foliageMat : mats.foliageAltMat;
        const frondGroup = new THREE.Group();
        frondGroup.rotation.y = a;
        const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 1.85), fMat);
        seg1.position.set(0, 0.15, 0.92);
        seg1.rotation.x = -0.18;
        seg1.castShadow = true;
        const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 1.6), fMat);
        seg2.position.set(0, -0.28, 2.38);
        seg2.rotation.x = 0.52;
        seg2.castShadow = true;
        frondGroup.add(seg1, seg2);
        crown.add(frondGroup);
      }
      g.add(crown);
      return g;
    }

    if (world.id === 'himachal') {
      // Deodar / Pine tree
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 2.4, 7), mats.trunkMat);
      trunk.position.y = 1.2;
      g.add(trunk);
      [0, 1, 2].forEach((tier) => {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(2.1 - tier * 0.48, 2.6, 8),
          tier % 2 === 0 ? mats.foliageMat : mats.foliageAltMat
        );
        cone.position.y = 2.6 + tier * 1.5;
        cone.castShadow = true;
        g.add(cone);
      });
      return g;
    }

    // Lush Indian Banyan / Mango tree with wide canopy!
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 3.6, 8), mats.trunkMat);
    trunk.position.y = 1.8;
    trunk.castShadow = true;
    g.add(trunk);
    [[0, 4.4, 0, 2.4], [-1.3, 3.9, 0.6, 1.6], [1.2, 4.0, -0.5, 1.55], [0.2, 5.2, 0.2, 1.5]].forEach(([x, y, z, r], i) => {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 1),
        i % 2 === 0 ? mats.foliageMat : mats.foliageAltMat
      );
      puff.position.set(x, y, z);
      puff.castShadow = true;
      g.add(puff);
    });
    return g;
  }

  _createCamel() {
    const g = new THREE.Group();
    const camelMat = new THREE.MeshStandardMaterial({ color: '#c68a4d', roughness: 0.88 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 2.1), camelMat);
    body.position.y = 1.85;
    body.castShadow = true;
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), camelMat);
    hump.position.set(0, 2.45, -0.1);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.35, 1.15), saddleMat);
    saddle.position.set(0, 2.38, -0.1);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.65, 0.48), camelMat);
    neck.position.set(0, 2.55, 1.15);
    neck.rotation.x = 0.22;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.78), camelMat);
    head.position.set(0, 3.28, 1.55);
    g.add(body, hump, saddle, neck, head);
    [[-0.35, -0.7], [0.35, -0.7], [-0.35, 0.7], [0.35, 0.7]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.65, 0.2), camelMat);
      leg.position.set(lx, 0.82, lz);
      leg.castShadow = true;
      g.add(leg);
    });
    return g;
  }

  _createVillageStall(mats) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.1, 2.2),
      new THREE.MeshStandardMaterial({ color: '#9c6644', roughness: 0.85 })
    );
    base.position.y = 0.55;
    base.castShadow = true;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.18, 2.8),
      new THREE.MeshStandardMaterial({ map: this.buntingTex, roughness: 0.75 })
    );
    canopy.position.y = 2.95;
    canopy.rotation.x = 0.14;
    canopy.castShadow = true;
    g.add(base, canopy);
    [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.95, 6), mats.trunkMat);
      p.position.set(px, 1.48, pz);
      g.add(p);
    });
    return g;
  }

  _createWell(mats) {
    const g = new THREE.Group();
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.55, 1.1, 14),
      new THREE.MeshStandardMaterial({ color: '#c9b399', roughness: 0.92 })
    );
    stone.position.y = 0.55;
    stone.castShadow = true;
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.12, 12), mats.waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 1.04;
    [-1.1, 1.1].forEach((px) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), mats.trunkMat);
      p.position.set(px, 1.8, 0);
      g.add(p);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.2), mats.trunkMat);
    beam.position.y = 3.05;
    g.add(stone, water, beam);
    return g;
  }

  _createTemple(mats, world) {
    const g = new THREE.Group();
    const sandstone = new THREE.MeshStandardMaterial({ color: '#f3c178', roughness: 0.72 });
    const saffron = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.55 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.0, 6.2), sandstone);
    base.position.y = 0.5;
    base.receiveShadow = true;
    const sanctum = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.6, 4.4), sandstone);
    sanctum.position.y = 2.8;
    sanctum.castShadow = true;
    const shikhara1 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.0, 3.5), sandstone);
    shikhara1.position.y = 5.6;
    shikhara1.castShadow = true;
    const shikhara2 = new THREE.Mesh(new THREE.ConeGeometry(2.15, 3.4, 4), saffron);
    shikhara2.rotation.y = Math.PI / 4;
    shikhara2.position.y = 8.2;
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.08), new THREE.MeshStandardMaterial({ color: '#ef4444', side: THREE.DoubleSide }));
    flag.position.set(0.45, 10.1, 0);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), mats.trimMat);
    pole.position.y = 9.9;
    g.add(base, sanctum, shikhara1, shikhara2, pole, flag);
    return g;
  }

  _createRuralSchool(mats) {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 3.6, 5.2),
      new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.8 })
    );
    wall.position.y = 1.8;
    wall.castShadow = true;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.5, 5.3),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.65 })
    );
    band.position.y = 0.35;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 0.4, 5.8),
      new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.72 })
    );
    roof.position.y = 3.75;
    // Flagpole with Indian tricolor hint
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.5, 8), mats.trimMat);
    pole.position.set(0, 2.75, 3.6);
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.04), new THREE.MeshBasicMaterial({ color: '#ff9933' }));
    f1.position.set(0.58, 5.25, 3.6);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.04), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    f2.position.set(0.58, 5.0, 3.6);
    const f3 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.04), new THREE.MeshBasicMaterial({ color: '#138808' }));
    f3.position.set(0.58, 4.75, 3.6);
    g.add(wall, band, roof, pole, f1, f2, f3);
    return g;
  }

  _createBoat(side) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.55, 5.6),
      new THREE.MeshStandardMaterial({ color: '#7f4f24', roughness: 0.85 })
    );
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 2.8, 10, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#d4a373', roughness: 0.92 })
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.y = 0.25;
    g.add(hull, roof);
    g.rotation.y = side > 0 ? 0.04 : -0.04;
    return g;
  }

  _createFestivalArch(world) {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: '#7c4324', roughness: 0.8 });
    const halfSpan = ROAD_WIDTH / 2 + 0.55;
    [-halfSpan, halfSpan].forEach((px) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.8, 8), poleMat);
      pole.position.set(px, 3.4, 0);
      pole.castShadow = true;
      g.add(pole);
    });

    const bulbGeo = new THREE.SphereGeometry(0.16, 8, 8);
    const count = 13;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = -halfSpan + t * halfSpan * 2;
      const sag = Math.sin(t * Math.PI) * 1.15;
      const y = 6.6 - sag;
      const color = this.festivalColors[i % this.festivalColors.length];
      const bulb = new THREE.Mesh(
        bulbGeo,
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.95,
          roughness: 0.3,
        })
      );
      bulb.position.set(x, y, 0);
      g.add(bulb);
    }

    // Top cross string
    const rope = new THREE.Mesh(
      new THREE.BoxGeometry(halfSpan * 2, 0.06, 0.06),
      new THREE.MeshBasicMaterial({ color: '#3b2416' })
    );
    rope.position.y = 6.5;
    g.add(rope);
    g.userData.kind = 'arch';
    return g;
  }

  _createSkyKite(color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.15, 0.06),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    body.rotation.z = Math.PI / 4;
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.65, 4),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    tail.position.y = -0.95;
    g.add(body, tail);
    g.userData.kind = 'kite';
    g.userData.phase = Math.random() * Math.PI * 2;
    return g;
  }

  _createLampPost(world) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 3.8, 7),
      new THREE.MeshStandardMaterial({ color: '#3d3028', roughness: 0.7 })
    );
    post.position.y = 1.9;
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      new THREE.MeshStandardMaterial({
        color: '#ffe599',
        emissive: '#ffaa00',
        emissiveIntensity: 1.1,
        roughness: 0.25,
      })
    );
    lantern.position.y = 3.92;
    g.add(post, lantern);
    return g;
  }

  _createPotCluster() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: '#b55632', roughness: 0.8 });
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat);
    p1.position.set(0, 0.28, 0);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat);
    p2.position.set(0.38, 0.21, 0.18);
    const flower = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.6 })
    );
    flower.position.set(-0.22, 0.18, 0.28);
    g.add(p1, p2, flower);
    return g;
  }
}
