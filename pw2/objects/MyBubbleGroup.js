// pw2/objects/MyBubbleGroup.js
import * as THREE from 'three';
import { MyBubble } from './MyBubble.js';

class MyBubbleGroup extends THREE.Object3D {
  /**
   * @param {object} o
   * @param {number} o.count              - nº of bubbles (default 8)
   * @param {[number,number]} o.radiusRange - [min,max] radius (default [0.02,0.06])
   * @param {{x:number,y:number,z:number}} o.spread - half-extent of the volume (default {x:0.2,y:0.5,z:0.2})
   * @param {number} o.minSeparation      - minimum distance between centers (default 0.04)
   * @param {number} o.ascendSpeed        - ascend speed (units/sec) for future use (default 0.25)
   * @param {number} o.brightness         - 0..1 affects specular/shine (default 0.6)
   * @param {number} o.opacity            - opacity of the bubbles (default 0.55)
   * @param {number} o.color              - base color (default 0xaee9ff)
   */
  constructor(o = {}) {
    super();
    this.isBubbleGroup = true;
    const count         = o.count         ?? 8;
    const radiusRange   = o.radiusRange   ?? [0.02, 0.06];
    const spread        = o.spread        ?? { x: 0.2, y: 0.5, z: 0.2 };
    const minSep        = o.minSeparation ?? 0.04;
    const ascendSpeed   = o.ascendSpeed   ?? 1;
    const brightness    = o.brightness    ?? 0.6;
    const baseOpacity   = o.opacity       ?? 0.55;
    const baseColor     = o.color         ?? 0xaee9ff;
    const riseHeight    = o.riseHeight    ?? 20.0;
    // bubbles spawned per second (0 = only respawn on life/end)
    const spawnRate     = o.spawnRate     ?? 8.0;
    const lifeRange     = o.lifeRange     ?? [5, 10];

    // template material (we'll clone per-bubble so we can fade independently)
    const matTemplate = new THREE.MeshPhongMaterial({
      color: baseColor,
      specular: new THREE.Color().setScalar(brightness),
      shininess: 60 + 80 * brightness,
      transparent: true,
      opacity: baseOpacity,
      reflectivity: 0.25
    });

    // simple helper to place initial bubbles near the base (avoid overlaps)
    const pts = [];
    const tryPlace = () => {
      for (let t = 0; t < 40; t++) {
        const x = (Math.random() * 2 - 1) * spread.x;
        const y = (Math.random() * 0.5) * spread.y; // near ground
        const z = (Math.random() * 2 - 1) * spread.z;
        let ok = true;
        for (const p of pts) {
          if (p.distanceToSquared(new THREE.Vector3(x, y, z)) < minSep * minSep) { ok = false; break; }
        }
        if (ok) return new THREE.Vector3(x, y, z);
      }
      return null;
    };

    // pool of bubbles with independent materials and state
    this._bubbles = [];
    for (let i = 0; i < count; i++) {
      const p = tryPlace();
      if (!p) continue;
      pts.push(p);

      const r = THREE.MathUtils.lerp(radiusRange[0], radiusRange[1], Math.random());
      const bubble = new MyBubble({ radius: r, opacity: baseOpacity, color: baseColor });
      // ensure per-bubble material so we can fade individually
      bubble.traverse(o => { if (o.isMesh) o.material = matTemplate.clone(); });

      bubble.position.copy(p);
      // per-bubble state
      const life = THREE.MathUtils.lerp(lifeRange[0], lifeRange[1], Math.random());
      const speed = ascendSpeed * THREE.MathUtils.lerp(0.9, 1.2, Math.random());
      const drift = new THREE.Vector3((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08);
      // pick a random age in [0,life) so bubbles are staggered and create a continuous stream
      const age = Math.random() * life;
      const baseY = bubble.position.y;
      bubble.userData = { age, life, speed, drift, baseY, baseOpacity };

      // position bubble according to its age (so not all start at the same height)
      bubble.position.y = baseY + speed * age;
      // set initial opacity and scale according to the chosen age
      const t0 = Math.min(1, age / Math.max(0.0001, life));
      const fade0 = 1 - t0;
      bubble.traverse(o => { if (o.isMesh && o.material && o.material.transparent) o.material.opacity = baseOpacity * fade0; });
      const s0 = 1.0 - 0.25 * t0;
      bubble.scale.setScalar(s0);

      this._bubbles.push(bubble);
      this.add(bubble);
    }

    this._ascendSpeed = ascendSpeed;
    this._spread = spread;
    this._riseHeight = riseHeight;
    this._spawnRate = spawnRate;
    this._spawnAccum = 0;
    this._maxCount = count;
    this._lifeRange = lifeRange;
    this._activeCount = this._bubbles.length;
  }

  update(dt = 0) {
    if (!dt) return;
    const activeCount = Math.min(this._activeCount ?? this._bubbles.length, this._bubbles.length);
    const riseH = this._riseHeight;
    const lifeR = this._lifeRange;
    for (let i = 0; i < activeCount; i++) {
      const b = this._bubbles[i];
      if (!b) continue;
      const st = b.userData || (b.userData = { age: 0, life: 2, speed: this._ascendSpeed, drift: new THREE.Vector3(), baseY: b.position.y, baseOpacity: 1 });
      st.age += dt;
      // vertical motion
      b.position.y += st.speed * dt;
      // horizontal drift
      b.position.x += st.drift.x * dt;
      b.position.z += st.drift.z * dt;

      const t = Math.min(1, st.age / Math.max(0.0001, st.life));
      const fade = 1 - t; // linear fade by default
      b.traverse(o => { if (o.isMesh && o.material && o.material.transparent) o.material.opacity = st.baseOpacity * fade; });
      const s = 1.0 - 0.25 * t;
      b.scale.setScalar(s);

      // respawn when life ends or reached rise height
      if (st.age >= st.life || b.position.y >= st.baseY + riseH) {
        // respawn at base around origin within spread
        const x = (Math.random() * 2 - 1) * this._spread.x;
        const z = (Math.random() * 2 - 1) * this._spread.z;
        b.position.set(x, st.baseY, z);
        st.age = 0;
        st.life = THREE.MathUtils.lerp(lifeR[0], lifeR[1], Math.random());
        st.speed = this._ascendSpeed * THREE.MathUtils.lerp(0.9, 1.2, Math.random());
        st.drift.set((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08);
        // restore
        b.traverse(o => { if (o.isMesh && o.material && o.material.transparent) o.material.opacity = st.baseOpacity; });
        b.scale.setScalar(1);
      }
    }

    // continuous emission: spawn new bubbles at the configured rate by resetting the oldest
    if (this._spawnRate > 0 && activeCount > 0) {
      this._spawnAccum += dt;
      const interval = 1 / this._spawnRate;
      while (this._spawnAccum >= interval) {
        this._spawnAccum -= interval;
        this._spawnOne(activeCount);
      }
    }
  }

  // reset one bubble (choose the one with largest age so emission looks natural)
  _spawnOne(activeCount = this._bubbles.length) {
    if (!this._bubbles || this._bubbles.length === 0) return;
    const limit = Math.min(activeCount, this._bubbles.length);
    let idx = 0;
    let maxAge = -Infinity;
    for (let i = 0; i < limit; i++) {
      const st = this._bubbles[i].userData;
      if (st && st.age > maxAge) { maxAge = st.age; idx = i; }
    }
    const b = this._bubbles[idx];
    const st = b.userData;
    if (!st) return;
    const x = (Math.random() * 2 - 1) * this._spread.x;
    const z = (Math.random() * 2 - 1) * this._spread.z;
    b.position.set(x, st.baseY, z);
    st.age = 0;
    st.life = THREE.MathUtils.lerp(this._lifeRange[0], this._lifeRange[1], Math.random());
    st.speed = this._ascendSpeed * THREE.MathUtils.lerp(0.9, 1.2, Math.random());
    st.drift.set((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08);
    b.traverse(o => { if (o.isMesh && o.material && o.material.transparent) o.material.opacity = st.baseOpacity; });
    b.scale.setScalar(1);
  }

  setActiveFraction(fraction) {
    const clamped = Math.max(0, Math.min(1, fraction));
    const target = Math.max(0, Math.round((this._maxCount || this._bubbles.length) * clamped));
    if (target === this._activeCount) return;
    this._activeCount = target;
    this._applyActiveCount();
  }

  _applyActiveCount() {
    const limit = Math.min(this._activeCount ?? this._bubbles.length, this._bubbles.length);
    for (let i = 0; i < this._bubbles.length; i++) {
      const b = this._bubbles[i];
      if (!b) continue;
      b.visible = i < limit;
    }
  }

  setSpawnRate(rate) {
    this._spawnRate = Math.max(0, rate);
    return this;
  }

  setPos(x, y, z) { this.position.set(x, y, z); return this; }
}

export { MyBubbleGroup };
