import * as THREE from 'three';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
}

export class VivekCharacter {
  constructor(skin) {
    this.skin = skin;
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.animTime = 0;
    this.state = 'idle'; // idle | run | jump | slide | fly | fall
    this.fallTime = 0;
    this.blinkTimer = 2.4;
    this.blinkAmount = 0;
    this.landSquash = 0;
    this.leanTarget = 0;
    this.leanCurrent = 0;
    this.coinFlash = 0;

    this._materials = {};
    this._buildRig();
    this._buildPowerupEffects();
    this.applySkin(skin);
  }

  _buildRig() {
    this._materials.skin = mat(this.skin.skin, { roughness: 0.62 });
    this._materials.hair = mat(this.skin.hair, { roughness: 0.55 });
    this._materials.shirt = mat(this.skin.shirt, { roughness: 0.72 });
    this._materials.shirtAccent = mat(this.skin.shirtAccent, { roughness: 0.58 });
    this._materials.pants = mat(this.skin.pants, { roughness: 0.82 });
    this._materials.backpack = mat(this.skin.backpack, { roughness: 0.75 });
    this._materials.backpackTrim = mat(this.skin.backpackTrim, { roughness: 0.55 });
    this._materials.shoes = mat(this.skin.shoes, { roughness: 0.45 });
    this._materials.shoeSole = mat(this.skin.shoeSole, { roughness: 0.68 });
    const whiteMat = mat('#ffffff', { roughness: 0.25 });
    const pupilMat = mat('#1a1210', { roughness: 0.15 });
    const smileMat = mat('#6e2c1b', { roughness: 0.5 });

    // Hips / Pelvis
    this.hips = new THREE.Group();
    this.hips.position.y = 0.96;
    this.bodyPivot.add(this.hips);

    const pelvis = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.26, 0.34),
      this._materials.pants
    );
    pelvis.castShadow = true;
    this.hips.add(pelvis);

    // Belt
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(0.59, 0.08, 0.36),
      mat('#4a2d1b', { roughness: 0.6 })
    );
    belt.position.y = 0.11;
    this.hips.add(belt);
    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.09, 0.04),
      mat('#f5b82e', { metalness: 0.65, roughness: 0.3 })
    );
    buckle.position.set(0, 0.11, -0.185);
    this.hips.add(buckle);

    // Torso
    this.torso = new THREE.Group();
    this.torso.position.y = 0.14;
    this.hips.add(this.torso);

    const chest = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.68, 0.38),
      this._materials.shirt
    );
    chest.position.y = 0.34;
    chest.castShadow = true;
    this.torso.add(chest);

    // Modern Indian kurta-tee front placket & collar trim
    const placket = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.36, 0.04),
      this._materials.shirtAccent
    );
    placket.position.set(0, 0.48, -0.195);
    this.torso.add(placket);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.22, 0.1, 14),
      this._materials.shirtAccent
    );
    collar.position.set(0, 0.69, 0);
    this.torso.add(collar);

    // Bottom hem accent stripe
    const hem = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.07, 0.4),
      this._materials.shirtAccent
    );
    hem.position.set(0, 0.06, 0);
    this.torso.add(hem);

    // Flowing small saffron scarf/tag at neck back
    this.scarf = new THREE.Group();
    this.scarf.position.set(0, 0.66, 0.18);
    const scarfBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.05, 0.42),
      mat('#ff9933', { roughness: 0.55 })
    );
    scarfBand.position.set(0, -0.02, 0.21);
    const scarfTip = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.05, 0.24),
      mat('#138808', { roughness: 0.55 })
    );
    scarfTip.position.set(0, -0.04, 0.48);
    scarfBand.add(scarfTip);
    this.scarf.add(scarfBand);
    this.torso.add(this.scarf);

    // Backpack (prominently visible during gameplay chase cam!)
    this.backpack = new THREE.Group();
    this.backpack.position.set(0, 0.36, 0.29);
    const bagMain = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.54, 0.24),
      this._materials.backpack
    );
    bagMain.castShadow = true;
    this.backpack.add(bagMain);

    const bagTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.12, 0.26),
      this._materials.backpackTrim
    );
    bagTop.position.set(0, 0.24, 0.01);
    this.backpack.add(bagTop);

    const bagPocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.22, 0.08),
      this._materials.backpackTrim
    );
    bagPocket.position.set(0, -0.1, 0.13);
    this.backpack.add(bagPocket);

    const zipLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.025, 0.09),
      mat('#ffd166', { metalness: 0.7, roughness: 0.25 })
    );
    zipLine.position.set(0, -0.01, 0.13);
    this.backpack.add(zipLine);

    // Shoulder straps
    [-0.18, 0.18].forEach((sx) => {
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.56, 0.46),
        this._materials.backpackTrim
      );
      strap.position.set(sx, 0.04, -0.2);
      this.backpack.add(strap);
    });

    // Side bottle holder
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.05, 0.2, 10),
      mat('#38bdf8', { roughness: 0.3 })
    );
    bottle.position.set(0.28, -0.1, 0.0);
    this.backpack.add(bottle);

    this.torso.add(this.backpack);

    // Head Group (Note: front of Vivek faces -Z in Three.js runner direction)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.72, 0);
    this.torso.add(this.headGroup);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 0.14, 10),
      this._materials.skin
    );
    neck.position.y = 0.06;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.48, 0.46),
      this._materials.skin
    );
    head.position.y = 0.34;
    head.castShadow = true;
    this.headGroup.add(head);

    // Ears
    [-0.26, 0.26].forEach((ex) => {
      const ear = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.14, 0.1),
        this._materials.skin
      );
      ear.position.set(ex, 0.33, 0.0);
      this.headGroup.add(ear);
    });

    // Nose
    const nose = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.09, 0.07),
      this._materials.skin
    );
    nose.position.set(0, 0.3, -0.25);
    this.headGroup.add(nose);

    // Eyes (facing -Z)
    this.leftEye = new THREE.Group();
    this.rightEye = new THREE.Group();
    this.leftEye.position.set(-0.11, 0.36, -0.235);
    this.rightEye.position.set(0.11, 0.36, -0.235);
    [this.leftEye, this.rightEye].forEach((eyeGroup) => {
      const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.09, 0.02), whiteMat);
      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.025), pupilMat);
      pupil.position.set(0, -0.005, -0.01);
      eyeGroup.add(sclera, pupil);
      this.headGroup.add(eyeGroup);
    });

    // Eyebrows
    [-0.11, 0.11].forEach((bx, idx) => {
      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.032, 0.03),
        this._materials.hair
      );
      brow.position.set(bx, 0.44, -0.238);
      brow.rotation.z = idx === 0 ? -0.1 : 0.1;
      this.headGroup.add(brow);
    });

    // Friendly confident smile
    const smile = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.02), smileMat);
    smile.position.set(0, 0.21, -0.235);
    this.headGroup.add(smile);

    // Styled thick black hair
    const hairTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.18, 0.52),
      this._materials.hair
    );
    hairTop.position.set(0, 0.58, 0.02);
    hairTop.castShadow = true;
    this.headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.38, 0.14),
      this._materials.hair
    );
    hairBack.position.set(0, 0.39, 0.21);
    this.headGroup.add(hairBack);

    const hairSweep = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.2),
      this._materials.hair
    );
    hairSweep.position.set(0.05, 0.62, -0.18);
    hairSweep.rotation.z = -0.18;
    hairSweep.rotation.x = 0.25;
    this.headGroup.add(hairSweep);

    // Arms
    this.leftArm = this._buildArm(-0.42);
    this.rightArm = this._buildArm(0.42);
    this.torso.add(this.leftArm.shoulder, this.rightArm.shoulder);

    // Legs
    this.leftLeg = this._buildLeg(-0.16);
    this.rightLeg = this._buildLeg(0.16);
    this.hips.add(this.leftLeg.hip, this.rightLeg.hip);

    // Ground contact shadow blob
    const shadowGeo = new THREE.CircleGeometry(0.58, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x1a1008,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.shadowBlob = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowBlob.rotation.x = -Math.PI / 2;
    this.shadowBlob.position.y = 0.04;
    this.root.add(this.shadowBlob);

    // Dizzy stars for fall animation
    this.dizzyGroup = new THREE.Group();
    this.dizzyGroup.position.set(0, 1.85, 0);
    this.dizzyGroup.visible = false;
    for (let i = 0; i < 4; i++) {
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        mat('#ffd166', { emissive: '#ff9800', emissiveIntensity: 0.8 })
      );
      const a = (i / 4) * Math.PI * 2;
      star.position.set(Math.cos(a) * 0.48, 0, Math.sin(a) * 0.48);
      this.dizzyGroup.add(star);
    }
    this.root.add(this.dizzyGroup);
  }

  _buildArm(xOffset) {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOffset, 0.56, 0);

    const sleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.28, 0.2),
      this._materials.shirt
    );
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const elbow = new THREE.Group();
    elbow.position.y = -0.24;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.28, 0.16),
      this._materials.skin
    );
    forearm.position.y = -0.14;
    forearm.castShadow = true;
    elbow.add(forearm);

    const wrist = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.055, 0.18),
      mat(xOffset < 0 ? '#ff9933' : '#138808', { roughness: 0.5 })
    );
    wrist.position.y = -0.26;
    elbow.add(wrist);

    const hand = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.14, 0.14),
      this._materials.skin
    );
    hand.position.y = -0.34;
    elbow.add(hand);

    return { shoulder, elbow };
  }

  _buildLeg(xOffset) {
    const hip = new THREE.Group();
    hip.position.set(xOffset, -0.1, 0);

    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(0.23, 0.44, 0.24),
      this._materials.pants
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.4;
    hip.add(knee);

    const shin = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.36, 0.21),
      this._materials.pants
    );
    shin.position.y = -0.18;
    shin.castShadow = true;
    knee.add(shin);

    // Sneaker
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.39, -0.05);
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.13, 0.38),
      this._materials.shoes
    );
    upper.castShadow = true;
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.06, 0.41),
      this._materials.shoeSole
    );
    sole.position.y = -0.065;
    shoeGroup.add(upper, sole);
    knee.add(shoeGroup);

    return { hip, knee };
  }

  _buildPowerupEffects() {
    // Shield bubble
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 22, 18),
      new THREE.MeshBasicMaterial({
        color: '#29b6f6',
        transparent: true,
        opacity: 0.24,
        wireframe: false,
      })
    );
    this.shieldBubble.position.y = 1.05;
    this.shieldBubble.visible = false;
    const ringGeo = new THREE.TorusGeometry(1.18, 0.04, 8, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#80deea', transparent: true, opacity: 0.65 });
    const shieldRing = new THREE.Mesh(ringGeo, ringMat);
    shieldRing.rotation.x = Math.PI / 2;
    this.shieldBubble.add(shieldRing);
    this.root.add(this.shieldBubble);

    // Magnet aura ring
    this.magnetRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.045, 8, 36),
      new THREE.MeshBasicMaterial({ color: '#ff5252', transparent: true, opacity: 0.72 })
    );
    this.magnetRing.rotation.x = Math.PI / 2;
    this.magnetRing.position.y = 0.85;
    this.magnetRing.visible = false;
    this.root.add(this.magnetRing);

    // Speed turbo flames behind backpack
    this.turboFlames = new THREE.Group();
    this.turboFlames.position.set(0, 1.1, 0.65);
    this.turboFlames.visible = false;
    [-0.18, 0.18].forEach((fx) => {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.85, 8),
        new THREE.MeshBasicMaterial({ color: '#ff9800', transparent: true, opacity: 0.85 })
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.set(fx, 0, 0.25);
      const inner = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.55, 8),
        new THREE.MeshBasicMaterial({ color: '#fff3b0' })
      );
      inner.rotation.x = Math.PI / 2;
      inner.position.set(fx, 0, 0.12);
      this.turboFlames.add(cone, inner);
    });
    this.root.add(this.turboFlames);

    // Festive Indian Patang Kite glider for Flight power-up!
    this.kiteGroup = new THREE.Group();
    this.kiteGroup.position.set(0, 2.55, 0.2);
    this.kiteGroup.visible = false;
    const kiteShape = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.05, 1.5),
      mat('#ec4899', { emissive: '#db2777', emissiveIntensity: 0.22, roughness: 0.4 })
    );
    kiteShape.rotation.y = Math.PI / 4;
    const kiteAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.06, 0.85),
      mat('#facc15', { emissive: '#eab308', emissiveIntensity: 0.2, roughness: 0.4 })
    );
    kiteAccent.rotation.y = Math.PI / 4;
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.07, 2.05),
      mat('#7c4a1d')
    );
    const cross = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.07, 0.05),
      mat('#7c4a1d')
    );
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.55, 4),
      mat('#22d3ee')
    );
    tail.rotation.x = Math.PI / 2;
    tail.position.z = 1.2;
    const stringLeft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 1.65, 5),
      mat('#fff7ed')
    );
    stringLeft.position.set(-0.36, -0.78, -0.05);
    stringLeft.rotation.z = -0.22;
    const stringRight = stringLeft.clone();
    stringRight.position.x = 0.36;
    stringRight.rotation.z = 0.22;
    this.kiteGroup.add(kiteShape, kiteAccent, spine, cross, tail, stringLeft, stringRight);
    this.root.add(this.kiteGroup);
  }

  applySkin(skin) {
    this.skin = skin;
    this._materials.skin.color.set(skin.skin);
    this._materials.hair.color.set(skin.hair);
    this._materials.shirt.color.set(skin.shirt);
    this._materials.shirtAccent.color.set(skin.shirtAccent);
    this._materials.pants.color.set(skin.pants);
    this._materials.backpack.color.set(skin.backpack);
    this._materials.backpackTrim.color.set(skin.backpackTrim);
    this._materials.shoes.color.set(skin.shoes);
    this._materials.shoeSole.color.set(skin.shoeSole);
  }

  setState(newState) {
    if (this.state !== newState) {
      if (this.state === 'jump' && newState === 'run') {
        this.landSquash = 1.0;
      }
      this.state = newState;
      if (newState === 'fall') {
        this.fallTime = 0;
        this.dizzyGroup.visible = true;
      } else {
        this.dizzyGroup.visible = false;
      }
    }
  }

  triggerCoinFlash() {
    this.coinFlash = 1.0;
  }

  setPowerupVisuals({ shield, magnet, speed, fly }) {
    this.shieldBubble.visible = !!shield;
    this.magnetRing.visible = !!magnet;
    this.turboFlames.visible = !!speed;
    this.kiteGroup.visible = !!fly;
  }

  update(dt, speedFactor = 1, lean = 0, groundHeight = 0) {
    this.animTime += dt;
    this.leanTarget = lean;
    this.leanCurrent += (this.leanTarget - this.leanCurrent) * Math.min(1, dt * 12);

    // Shadow stays on ground below Vivek
    const elev = Math.max(0, this.root.position.y - groundHeight);
    this.shadowBlob.position.y = -elev + 0.04;
    const sScale = Math.max(0.35, 1 - elev * 0.12);
    this.shadowBlob.scale.set(sScale, sScale, 1);
    this.shadowBlob.material.opacity = Math.max(0.12, 0.36 - elev * 0.045);

    // Blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkAmount = 1;
      this.blinkTimer = 2.6 + Math.random() * 2.5;
    }
    this.blinkAmount = Math.max(0, this.blinkAmount - dt * 8);
    const eyeScaleY = this.blinkAmount > 0.4 ? 0.15 : 1;
    this.leftEye.scale.y = eyeScaleY;
    this.rightEye.scale.y = eyeScaleY;

    // Squash recovery
    this.landSquash = Math.max(0, this.landSquash - dt * 5.5);
    const squashY = 1 - this.landSquash * 0.16;
    const squashXZ = 1 + this.landSquash * 0.1;
    this.bodyPivot.scale.set(squashXZ, squashY, squashXZ);

    // Coin collect subtle warm flash on chest
    if (this.coinFlash > 0) {
      this.coinFlash = Math.max(0, this.coinFlash - dt * 5);
      this._materials.shirtAccent.emissive.set('#ffd166');
      this._materials.shirtAccent.emissiveIntensity = this.coinFlash * 0.55;
    } else {
      this._materials.shirtAccent.emissiveIntensity = 0;
    }

    // Power-up fx anim
    if (this.shieldBubble.visible) {
      this.shieldBubble.rotation.y += dt * 1.8;
      const p = 1 + Math.sin(this.animTime * 6) * 0.04;
      this.shieldBubble.scale.setScalar(p);
    }
    if (this.magnetRing.visible) {
      this.magnetRing.rotation.z += dt * 3.5;
      const p = 0.92 + Math.sin(this.animTime * 9) * 0.12;
      this.magnetRing.scale.set(p, p, 1);
    }
    if (this.turboFlames.visible) {
      const flick = 0.85 + Math.random() * 0.45;
      this.turboFlames.scale.set(1, 1, flick);
    }
    if (this.kiteGroup.visible) {
      this.kiteGroup.rotation.z = Math.sin(this.animTime * 4) * 0.12 - this.leanCurrent * 0.25;
      this.kiteGroup.position.y = 2.55 + Math.sin(this.animTime * 5) * 0.08;
    }

    // Reset base pivot rotations
    this.bodyPivot.rotation.set(0, 0, -this.leanCurrent * 0.34);
    this.bodyPivot.position.set(0, 0, 0);

    if (this.state === 'idle') {
      const b = Math.sin(this.animTime * 2.6);
      this.hips.position.y = 0.96 + b * 0.02;
      this.torso.rotation.set(0.03 + b * 0.02, 0, 0);
      this.headGroup.rotation.set(-0.02, Math.sin(this.animTime * 1.1) * 0.22, 0);
      this.leftArm.shoulder.rotation.set(0.08 + b * 0.04, 0, 0.14);
      this.leftArm.elbow.rotation.set(-0.22, 0, 0);
      this.rightArm.shoulder.rotation.set(-0.18 + Math.sin(this.animTime * 2.1) * 0.08, 0, -0.2);
      this.rightArm.elbow.rotation.set(-0.35, 0, 0);
      this.leftLeg.hip.rotation.set(-0.04, 0, 0);
      this.leftLeg.knee.rotation.set(0.08, 0, 0);
      this.rightLeg.hip.rotation.set(0.05, 0, 0);
      this.rightLeg.knee.rotation.set(0.06, 0, 0);
      this.scarf.rotation.set(Math.sin(this.animTime * 3) * 0.08, Math.sin(this.animTime * 2.2) * 0.18, 0);
      this.backpack.rotation.set(0, 0, 0);
    } else if (this.state === 'run') {
      const cycle = this.animTime * (11.5 + speedFactor * 3.8);
      const s = Math.sin(cycle);
      const c = Math.cos(cycle);
      this.hips.position.y = 0.96 + Math.abs(c) * 0.11;
      this.hips.rotation.set(0, s * 0.12, 0);
      this.torso.rotation.set(0.2 + Math.abs(c) * 0.05, -s * 0.1, 0);
      this.headGroup.rotation.set(-0.14, s * 0.06, 0);

      // Legs
      this.leftLeg.hip.rotation.set(s * 0.95, 0, 0);
      this.leftLeg.knee.rotation.set(Math.max(0.1, -c * 1.1), 0, 0);
      this.rightLeg.hip.rotation.set(-s * 0.95, 0, 0);
      this.rightLeg.knee.rotation.set(Math.max(0.1, c * 1.1), 0, 0);

      // Arms counter-swing
      this.leftArm.shoulder.rotation.set(-s * 0.95, 0, 0.14);
      this.leftArm.elbow.rotation.set(-0.85 - Math.max(0, s) * 0.35, 0, 0);
      this.rightArm.shoulder.rotation.set(s * 0.95, 0, -0.14);
      this.rightArm.elbow.rotation.set(-0.85 - Math.max(0, -s) * 0.35, 0, 0);

      this.backpack.rotation.set(Math.abs(c) * 0.08, 0, s * 0.06);
      this.scarf.rotation.set(0.25 + Math.sin(cycle * 1.6) * 0.18, Math.sin(cycle) * 0.25, 0);
    } else if (this.state === 'jump') {
      this.hips.position.y = 1.02;
      this.torso.rotation.set(0.28, 0, 0);
      this.headGroup.rotation.set(-0.18, 0, 0);
      this.leftArm.shoulder.rotation.set(-2.1, 0, 0.38);
      this.leftArm.elbow.rotation.set(-0.5, 0, 0);
      this.rightArm.shoulder.rotation.set(-1.7, 0, -0.38);
      this.rightArm.elbow.rotation.set(-0.6, 0, 0);
      this.leftLeg.hip.rotation.set(-0.75, 0, 0);
      this.leftLeg.knee.rotation.set(1.25, 0, 0);
      this.rightLeg.hip.rotation.set(0.45, 0, 0);
      this.rightLeg.knee.rotation.set(0.85, 0, 0);
      this.scarf.rotation.set(0.42 + Math.sin(this.animTime * 16) * 0.2, 0, 0);
    } else if (this.state === 'slide') {
      this.bodyPivot.position.y = -0.38;
      this.hips.position.y = 0.56;
      this.torso.rotation.set(-1.05, 0, 0.14);
      this.headGroup.rotation.set(0.68, 0, -0.1);
      this.leftLeg.hip.rotation.set(-1.25, 0, -0.15);
      this.leftLeg.knee.rotation.set(0.15, 0, 0);
      this.rightLeg.hip.rotation.set(-0.65, 0, 0.2);
      this.rightLeg.knee.rotation.set(1.4, 0, 0);
      this.leftArm.shoulder.rotation.set(-0.6, 0, 0.7);
      this.rightArm.shoulder.rotation.set(-0.2, 0, -0.8);
      this.scarf.rotation.set(0.55 + Math.sin(this.animTime * 14) * 0.2, 0, 0);
    } else if (this.state === 'fly') {
      this.hips.position.y = 1.02 + Math.sin(this.animTime * 5) * 0.08;
      this.torso.rotation.set(0.95, 0, 0);
      this.headGroup.rotation.set(-0.72, 0, 0);
      this.leftArm.shoulder.rotation.set(-2.3, 0, 0.42);
      this.rightArm.shoulder.rotation.set(-2.3, 0, -0.42);
      this.leftLeg.hip.rotation.set(0.2 + Math.sin(this.animTime * 8) * 0.1, 0, 0);
      this.leftLeg.knee.rotation.set(0.2, 0, 0);
      this.rightLeg.hip.rotation.set(0.2 - Math.sin(this.animTime * 8) * 0.1, 0, 0);
      this.rightLeg.knee.rotation.set(0.2, 0, 0);
      this.scarf.rotation.set(0.35 + Math.sin(this.animTime * 18) * 0.25, 0, 0);
    } else if (this.state === 'fall') {
      this.fallTime += dt;
      const t = Math.min(1, this.fallTime * 3.5);
      this.bodyPivot.rotation.set(t * 1.48, 0, Math.sin(t * 5) * 0.15);
      this.bodyPivot.position.y = -t * 0.58;
      this.leftArm.shoulder.rotation.set(-1.5, 0, 0.8);
      this.rightArm.shoulder.rotation.set(-1.2, 0, -0.8);
      this.leftLeg.hip.rotation.set(-0.4, 0, 0);
      this.rightLeg.hip.rotation.set(0.3, 0, 0);
      this.dizzyGroup.rotation.y += dt * 4.5;
      this.dizzyGroup.position.y = 1.05 + Math.sin(this.animTime * 6) * 0.06;
    }
  }
}
