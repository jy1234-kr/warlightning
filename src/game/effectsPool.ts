import * as THREE from 'three';

interface PooledParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  grow: number;
  drag: number;
  gravity: number;
  color: THREE.Color;
}

interface ShockwaveRing {
  active: boolean;
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
  maxRadius: number;
}

const MAX_PARTICLES = 850;
const MAX_CONTRAILS = 360;
const MAX_SHOCKWAVES = 40;

const _dummy = new THREE.Object3D();

export class CombatEffectsPool {
  private scene: THREE.Scene;
  private particleMesh: THREE.InstancedMesh;
  private contrailMesh: THREE.InstancedMesh;
  private shockwaveMesh: THREE.InstancedMesh;

  private particles: PooledParticle[] = [];
  private contrails: PooledParticle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private particleCursor = 0;
  private contrailCursor = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    const particleGeo = new THREE.IcosahedronGeometry(1, 0);
    const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    this.scene.add(this.particleMesh);

    const contrailGeo = new THREE.IcosahedronGeometry(0.65, 0);
    const contrailMat = new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.contrailMesh = new THREE.InstancedMesh(contrailGeo, contrailMat, MAX_CONTRAILS);
    this.contrailMesh.frustumCulled = false;
    this.contrailMesh.count = 0;
    this.scene.add(this.contrailMesh);

    const shockGeo = new THREE.RingGeometry(0.75, 1.0, 32);
    shockGeo.rotateX(-Math.PI / 2);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shockwaveMesh = new THREE.InstancedMesh(shockGeo, shockMat, MAX_SHOCKWAVES);
    this.shockwaveMesh.frustumCulled = false;
    this.shockwaveMesh.count = 0;
    this.scene.add(this.shockwaveMesh);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        grow: 1.8,
        drag: 0.96,
        gravity: 0,
        color: new THREE.Color(0xffffff),
      });
    }

    for (let i = 0; i < MAX_CONTRAILS; i++) {
      this.contrails.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 1,
        grow: 2.2,
        drag: 0.985,
        gravity: 0,
        color: new THREE.Color(0xf8fafc),
      });
    }

    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      this.shockwaves.push({
        active: false,
        pos: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        maxRadius: 60,
      });
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    hexColor: number,
    speedScale: number,
    sizeScale = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.pos.set(x, y, z);
      p.vel
        .set(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5)
        .normalize()
        .multiplyScalar((0.35 + Math.random() * 0.85) * speedScale);
      p.maxLife = 0.42 + Math.random() * 0.72;
      p.life = p.maxLife;
      p.size = (1.5 + Math.random() * 2.5) * sizeScale;
      p.grow = 1.8;
      p.drag = 0.95;
      p.gravity = 0;
      p.color.setHex(hexColor);
    }
  }

  public spawnBombExplosion(x: number, y: number, z: number, scale = 3.0): void {
    const s = Math.max(1.5, scale);
    // 1. White-hot flash core
    for (let i = 0; i < 12; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.pos.set(x + (Math.random() - 0.5) * 6, y + 2, z + (Math.random() - 0.5) * 6);
      p.vel.set((Math.random() - 0.5) * 24, 15 + Math.random() * 35, (Math.random() - 0.5) * 24);
      p.maxLife = 0.28 + Math.random() * 0.22;
      p.life = p.maxLife;
      p.size = (3.5 + Math.random() * 3.0) * (s * 0.55);
      p.grow = 2.6;
      p.drag = 0.94;
      p.gravity = 0;
      p.color.setHex(0xfff3b0);
    }

    // 2. Blazing fireball & rising thermal plume
    for (let i = 0; i < 38; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.pos.set(x + (Math.random() - 0.5) * 14, y + 3, z + (Math.random() - 0.5) * 14);
      p.vel.set(
        (Math.random() - 0.5) * 48 * (s * 0.45),
        22 + Math.random() * 54 * (s * 0.48),
        (Math.random() - 0.5) * 48 * (s * 0.45),
      );
      p.maxLife = 0.8 + Math.random() * 0.9;
      p.life = p.maxLife;
      p.size = (2.8 + Math.random() * 3.6) * (s * 0.48);
      p.grow = 2.3;
      p.drag = 0.955;
      p.gravity = -6; // Buoyant rise
      p.color.setHex(i % 3 === 0 ? 0xfbbf24 : i % 3 === 1 ? 0xf97316 : 0xea580c);
    }

    // 3. Heavy dark billowing smoke mushroom column
    for (let i = 0; i < 28; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.pos.set(x + (Math.random() - 0.5) * 18, y + 5, z + (Math.random() - 0.5) * 18);
      p.vel.set(
        (Math.random() - 0.5) * 32 * (s * 0.4),
        18 + Math.random() * 44 * (s * 0.42),
        (Math.random() - 0.5) * 32 * (s * 0.4),
      );
      p.maxLife = 1.6 + Math.random() * 1.4;
      p.life = p.maxLife;
      p.size = (3.8 + Math.random() * 4.5) * (s * 0.52);
      p.grow = 2.8;
      p.drag = 0.968;
      p.gravity = -4;
      p.color.setHex(i % 2 === 0 ? 0x1e242b : 0x374151);
    }

    // 4. Ballistic shrapnel / glowing ground debris arcs
    for (let i = 0; i < 22; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.pos.set(x, y + 2.5, z);
      const ang = Math.random() * Math.PI * 2;
      const spd = (35 + Math.random() * 75) * (s * 0.45);
      p.vel.set(Math.cos(ang) * spd, 28 + Math.random() * 68, Math.sin(ang) * spd);
      p.maxLife = 0.9 + Math.random() * 0.75;
      p.life = p.maxLife;
      p.size = 1.1 + Math.random() * 1.4;
      p.grow = 0.5;
      p.drag = 0.985;
      p.gravity = 58;
      p.color.setHex(i % 2 === 0 ? 0xff9f43 : 0x52525b);
    }

    // Concentric blast shockwave rings
    this.spawnShockwave(x, y, z, s * 1.15);
    this.spawnShockwave(x, y + 1.5, z, s * 0.65);
  }

  public spawnFlakCloud(x: number, y: number, z: number): void {
    // Dense black/charcoal AA flak burst puff + hot proximity-fuze flash
    for (let i = 0; i < 16; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.pos.set(
        x + (Math.random() - 0.5) * 8,
        y + (Math.random() - 0.5) * 8,
        z + (Math.random() - 0.5) * 8,
      );
      p.vel.set(
        (Math.random() - 0.5) * 26,
        (Math.random() - 0.5) * 22,
        (Math.random() - 0.5) * 26,
      );
      p.maxLife = 1.2 + Math.random() * 0.9;
      p.life = p.maxLife;
      p.size = 2.6 + Math.random() * 2.8;
      p.grow = 2.1;
      p.drag = 0.95;
      p.gravity = 0;
      p.color.setHex(i % 3 === 0 ? 0x111827 : 0x27272a);
    }
    for (let i = 0; i < 8; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.pos.set(x, y, z);
      p.vel
        .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(22 + Math.random() * 34);
      p.maxLife = 0.22 + Math.random() * 0.16;
      p.life = p.maxLife;
      p.size = 1.8 + Math.random() * 1.4;
      p.grow = 1.5;
      p.drag = 0.92;
      p.gravity = 0;
      p.color.setHex(i % 2 === 0 ? 0xfbbf24 : 0xff6b2b);
    }
  }

  public spawnShockwave(x: number, y: number, z: number, scale = 1): void {
    for (const s of this.shockwaves) {
      if (s.active) continue;
      s.active = true;
      s.pos.set(x, y, z);
      s.maxLife = 0.48 + scale * 0.16;
      s.life = s.maxLife;
      s.maxRadius = 46 * scale;
      return;
    }
  }

  public spawnContrail(
    x: number,
    y: number,
    z: number,
    vx = 0,
    vy = 0,
    vz = 0,
    size = 0.85,
    hexColor = 0xf1f5f9,
    maxLife = 1.15,
  ): void {
    const c = this.contrails[this.contrailCursor];
    this.contrailCursor = (this.contrailCursor + 1) % MAX_CONTRAILS;
    c.active = true;
    c.pos.set(x, y, z);
    c.vel.set(vx, vy, vz);
    c.maxLife = maxLife;
    c.life = maxLife;
    c.size = size;
    c.grow = 2.6;
    c.drag = 0.985;
    c.gravity = 0;
    c.color.setHex(hexColor);
  }

  public spawnSmokeTrail(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size = 1.5,
    dark = true,
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.pos.set(x, y, z);
    p.vel.set(
      vx * 0.12 + (Math.random() - 0.5) * 8,
      vy * 0.12 + 4 + Math.random() * 5,
      vz * 0.12 + (Math.random() - 0.5) * 8,
    );
    p.maxLife = 0.9 + Math.random() * 0.65;
    p.life = p.maxLife;
    p.size = size;
    p.grow = 2.4;
    p.drag = 0.97;
    p.gravity = 0;
    p.color.setHex(dark ? 0x334155 : 0xf97316);
  }

  public update(dt: number): void {
    let pCount = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.pow(p.drag, dt * 60));
      const t = p.life / p.maxLife;
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(t * 2, t * 3, 0);
      _dummy.scale.setScalar(p.size * (0.4 + (1 - t) * p.grow));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(pCount, _dummy.matrix);
      this.particleMesh.setColorAt(pCount, p.color);
      pCount++;
    }
    this.particleMesh.count = pCount;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    let cCount = 0;
    for (let i = 0; i < MAX_CONTRAILS; i++) {
      const c = this.contrails[i];
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }
      c.pos.addScaledVector(c.vel, dt);
      c.vel.multiplyScalar(Math.pow(c.drag, dt * 60));
      const t = c.life / c.maxLife;
      _dummy.position.copy(c.pos);
      _dummy.rotation.set(0, 0, 0);
      const shrink = t < 0.25 ? t * 4 : 1;
      _dummy.scale.setScalar(c.size * (0.65 + (1 - t) * c.grow) * shrink);
      _dummy.updateMatrix();
      this.contrailMesh.setMatrixAt(cCount, _dummy.matrix);
      this.contrailMesh.setColorAt(cCount, c.color);
      cCount++;
    }
    this.contrailMesh.count = cCount;
    this.contrailMesh.instanceMatrix.needsUpdate = true;
    if (this.contrailMesh.instanceColor) this.contrailMesh.instanceColor.needsUpdate = true;

    let sCount = 0;
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      _dummy.position.set(s.pos.x, s.pos.y + 1.5, s.pos.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(4 + progress * s.maxRadius);
      _dummy.updateMatrix();
      this.shockwaveMesh.setMatrixAt(sCount++, _dummy.matrix);
    }
    this.shockwaveMesh.count = sCount;
    this.shockwaveMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.scene.remove(this.particleMesh);
    this.scene.remove(this.contrailMesh);
    this.scene.remove(this.shockwaveMesh);
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.contrailMesh.geometry.dispose();
    (this.contrailMesh.material as THREE.Material).dispose();
    this.shockwaveMesh.geometry.dispose();
    (this.shockwaveMesh.material as THREE.Material).dispose();
  }
}
