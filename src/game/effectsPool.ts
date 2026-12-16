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
  color: THREE.Color;
}

interface ShockwaveRing {
  active: boolean;
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
  maxRadius: number;
}

const MAX_PARTICLES = 480;
const MAX_CONTRAILS = 280;
const MAX_SHOCKWAVES = 24;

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
      opacity: 0.42,
      depthWrite: false,
    });
    this.contrailMesh = new THREE.InstancedMesh(contrailGeo, contrailMat, MAX_CONTRAILS);
    this.contrailMesh.frustumCulled = false;
    this.contrailMesh.count = 0;
    this.scene.add(this.contrailMesh);

    const shockGeo = new THREE.RingGeometry(0.75, 1.0, 28);
    shockGeo.rotateX(-Math.PI / 2);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.65,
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
      p.color.setHex(hexColor);
    }
  }

  public spawnShockwave(x: number, y: number, z: number, scale = 1): void {
    for (const s of this.shockwaves) {
      if (s.active) continue;
      s.active = true;
      s.pos.set(x, y, z);
      s.maxLife = 0.48 + scale * 0.14;
      s.life = s.maxLife;
      s.maxRadius = 42 * scale;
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
