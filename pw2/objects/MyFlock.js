import * as THREE from 'three';
import { MyFish } from './MyFish.js';

class MyFlock extends THREE.Group {
  constructor(options = {}) {
    super();
    const count = options.count || 10;
    this.center = options.center || new THREE.Vector3(0, 5, 0);
    this.spread = options.spread || 2.0;
    this.avoidTarget = null; // can be a THREE.Object3D, a THREE.Vector3, or an Array of such targets
    this.avoidRadius = options.avoidRadius !== undefined ? options.avoidRadius : 1.2;
    this.avoidStrength = options.avoidStrength !== undefined ? options.avoidStrength : 4.0;
    // panic factor controls how abruptly velocity is changed (>=1)
    this.avoidPanic = options.avoidPanic !== undefined ? options.avoidPanic : 2.0;
    
    // boids parameters
    this.separationRadius = options.separationRadius || 0.6;
    this.alignmentRadius = options.alignmentRadius || 1.2;
    this.cohesionRadius = options.cohesionRadius || 1.5;

    this.sepWeight = options.sepWeight || 1.2;
    this.alignWeight = options.alignWeight || 0.6;
    this.cohWeight = options.cohWeight || 0.5;

    this.maxSpeed = options.maxSpeed || 1.2; // units/sec
    this.maxForce = options.maxForce || 1.5; // steering limit

    // posSmoothRate is an exponential smoothing rate (higher -> faster follow)
    this.posSmoothRate = options.posSmoothRate !== undefined ? options.posSmoothRate : 4.0;
    // orientationSlerp is a rate used to compute slerp factor for quaternion smoothing
    this.orientationSlerp = options.orientationSlerp !== undefined ? options.orientationSlerp : 3.0;
    // velocityDamping reduces sudden velocity changes (0 = no damping)
    this.velocityDamping = options.velocityDamping !== undefined ? options.velocityDamping : 0.3;

    this.boids = [];
    this.lastTime = null;
    this.camera = null; // camera for LOD updates
    this._meshToBoid = new Map(); // maps fish mesh -> boid index
    this.proximityQuery = null; // optional function(center: Vector3, radius: number) -> [meshes]

    // apply initial derived neighbor radii from spread
    this._applySpread(this.spread);

    for (let i = 0; i < count; i++) {
      // random color
      const bodyColor = Math.floor(Math.random() * 0xffffff);
      const finColor = Math.floor(Math.random() * 0xffffff);
    // create a full-sized MyFish using positional args and set its size to half
    // of the default (default size is 0.4, so half-size is 0.2)
    const fish = new MyFish(1.0, bodyColor, 0.4, finColor, 0.2);

      // random initial position around center
      const pos = new THREE.Vector3(
        this.center.x + (Math.random() - 0.5) * this.spread * 2,
        this.center.y + (Math.random() - 0.5) * (this.spread * 0.4),
        this.center.z + (Math.random() - 0.5) * this.spread * 2
      );
      fish.position.copy(pos);

      // small random velocity
      const vel = new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.5);

      // Add the full MyFish directly to the flock group. MyFish now contains
      // its own internal LOD levels, so there's no need for an external LOD wrapper.
      const idx = this.boids.length;
      this.boids.push({ fish, position: pos.clone(), renderPosition: pos.clone(), velocity: vel, acceleration: new THREE.Vector3() });
        // Map the boid root and all descendant mesh objects to this boid index
      this._meshToBoid.set(fish, idx);
      fish.traverse((child) => {
        if (child && child.isMesh) this._meshToBoid.set(child, idx);
      });
      this.add(fish);
    }
  }

  // set a proximity query function used to retrieve nearby meshes fast
  setProximityQuery(fn) {
    this.proximityQuery = fn;
  }

  // helper to limit vector length
  _limit(v, max) {
    const len = v.length();
    if (len > max) v.multiplyScalar(max / len);
  }

  // derive separation/alignment/cohesion radii from the user-facing `spread` value
  // The intent: `spread` controls how far apart fish try to stay from each other.
  _applySpread(spread) {
    // separation controls the personal space. Keep a sensible minimum.
    this.separationRadius = Math.max(0.12, spread * 0.25);
    // alignment is typically a bit larger than separation
    this.alignmentRadius = Math.max(this.separationRadius * 1.6, this.separationRadius * 2.0);
    // cohesion covers a larger neighborhood
    this.cohesionRadius = Math.max(this.separationRadius * 2.5, spread * 0.9);
  }

  update(time) {
    if (this.lastTime === null) this.lastTime = time;
    const dt = Math.min(0.1, time - this.lastTime);
    this.lastTime = time;
    if (dt <= 0) return;

    // For neighbor queries: use proximityQuery (BVH) when available to avoid O(N^2)
    const N = this.boids.length;
    for (let i = 0; i < N; i++) {
      const b = this.boids[i];
      // reset acceleration
      b.acceleration.set(0, 0, 0);

      // accumulate neighbors
      let sep = new THREE.Vector3();
      let align = new THREE.Vector3();
      let coh = new THREE.Vector3();

      let sepCount = 0;
      let alignCount = 0;
      let cohCount = 0;

      if (this.proximityQuery) {
        // query for candidates within the largest needed radius (pass world-space center)
        const worldCenter = this.localToWorld(b.position.clone());
        const candidates = this.proximityQuery(worldCenter, this.cohesionRadius) || [];
        for (const mesh of candidates) {
          if (!mesh) continue;
          // skip self
          // find boid index for this mesh by direct mapping
          if (mesh === b.fish) continue;
          const j = this._meshToBoid.has(mesh) ? this._meshToBoid.get(mesh) : -1;
          if (j >= 0) {
            const bj = this.boids[j];
            const offset = new THREE.Vector3().subVectors(b.position, bj.position);
            const dist = offset.length();
            if (dist < 1e-6) continue;
            if (dist < this.separationRadius) { sep.add(offset.clone().divideScalar(dist)); sepCount++; }
            if (dist < this.alignmentRadius) { align.add(bj.velocity); alignCount++; }
            if (dist < this.cohesionRadius) { coh.add(bj.position); cohCount++; }
          } else {
            // non-boid mesh (coral, rock, submarine, larger fish). Treat as obstacle for separation
            const box = new THREE.Box3().setFromObject(mesh);
            if (box.isEmpty()) continue;
            // compute obstacle center in flock-local coordinates so we compare with b.position (local)
            const centerWorld = new THREE.Vector3();
            box.getCenter(centerWorld);
            const centerLocal = this.worldToLocal(centerWorld.clone());
            const away = new THREE.Vector3().subVectors(b.position, centerLocal);
            const dist = Math.max(1e-6, away.length());
            if (dist < this.separationRadius) {
              sep.add(away.divideScalar(dist));
              sepCount++;
            }
          }
        }
      } else {
        for (let j = 0; j < N; j++) {
          if (i === j) continue;
          const bj = this.boids[j];
          const offset = new THREE.Vector3().subVectors(b.position, bj.position);
          const dist = offset.length();
          if (dist < 1e-6) continue;

          // separation
          if (dist < this.separationRadius) {
            // steer away inversely proportional to distance
            sep.add(offset.clone().divideScalar(dist));
            sepCount++;
          }

          // alignment
          if (dist < this.alignmentRadius) {
            align.add(bj.velocity);
            alignCount++;
          }

          // cohesion
          if (dist < this.cohesionRadius) {
            coh.add(bj.position);
            cohCount++;
          }
        }
      }

      // compute separation force
      if (sepCount > 0) {
        sep.divideScalar(sepCount);
        sep.normalize();
        sep.multiplyScalar(this.maxSpeed);
        sep.sub(b.velocity);
        this._limit(sep, this.maxForce);
        sep.multiplyScalar(this.sepWeight);
        b.acceleration.add(sep);
      }

      // alignment
      if (alignCount > 0) {
        align.divideScalar(alignCount);
        align.normalize();
        align.multiplyScalar(this.maxSpeed);
        align.sub(b.velocity);
        this._limit(align, this.maxForce);
        align.multiplyScalar(this.alignWeight);
        b.acceleration.add(align);
      }

      // cohesion
      if (cohCount > 0) {
        coh.divideScalar(cohCount);
        const desired = new THREE.Vector3().subVectors(coh, b.position);
        desired.normalize();
        desired.multiplyScalar(this.maxSpeed);
        desired.sub(b.velocity);
        this._limit(desired, this.maxForce);
        desired.multiplyScalar(this.cohWeight);
        b.acceleration.add(desired);
      }

      // simple bounding toward center if too far
      const toCenter = new THREE.Vector3().subVectors(this.center, b.position);
      const distCenter = toCenter.length();
      if (distCenter > this.spread * 1.5) {
        toCenter.normalize();
        toCenter.multiplyScalar(this.maxSpeed);
        toCenter.sub(b.velocity);
        this._limit(toCenter, this.maxForce);
        toCenter.multiplyScalar(0.8);
        b.acceleration.add(toCenter);
      }

      // avoidance: if an avoidance target is set (e.g., submarine), apply
      // a strong repulsive force that makes fish steer away abruptly.
      if (this.avoidTarget) {
        // support single target or array of targets
        const targets = Array.isArray(this.avoidTarget) ? this.avoidTarget : [this.avoidTarget];
        for (const tgt of targets) {
          let targetPos = null;
          if (tgt instanceof THREE.Object3D) {
            const worldPos = new THREE.Vector3().setFromMatrixPosition(tgt.matrixWorld);
            // convert to flock-local coordinates before comparing with b.position (which is local)
            targetPos = this.worldToLocal(worldPos.clone());
          } else if (tgt instanceof THREE.Vector3) {
            // assume provided Vector3 is in world coords; convert to local
            targetPos = this.worldToLocal(tgt.clone());
          }
          if (!targetPos) continue;

          // compute away vector in flock-local coords (both in same space now)
          const away = new THREE.Vector3().subVectors(b.position, targetPos);
          const d = away.length();
          if (d > 1e-6 && d < this.avoidRadius) {
            away.normalize();
            const inv = 1 - d / this.avoidRadius;
            // sharper squared falloff for abrupt reaction
            const repulse = away.multiplyScalar(this.avoidStrength * inv * inv);
            this._limit(repulse, this.maxForce * 2.0);
            b.acceleration.add(repulse);
            // immediate velocity impulse to feel abrupt
            const panicScale = Math.min(this.avoidPanic * 0.5, 2.0);
            const impulse = repulse.clone().multiplyScalar(panicScale);
            b.velocity.add(impulse);
            this._limit(b.velocity, Math.max(this.maxSpeed * this.avoidPanic, this.maxSpeed));
          }
        }
      }
    }

    // integrate
    for (let i = 0; i < N; i++) {
      const b = this.boids[i];
      // v += a * dt
      const dv = b.acceleration.clone().multiplyScalar(dt);
      b.velocity.add(dv);
      // limit speed
      this._limit(b.velocity, this.maxSpeed);
      // p += v * dt
      const dp = b.velocity.clone().multiplyScalar(dt);
      b.position.add(dp);

      // apply velocity damping to reduce sudden jerks
      const dampFactor = Math.max(0, 1 - this.velocityDamping * dt);
      b.velocity.multiplyScalar(dampFactor);

      // update render position with exponential smoothing to visually smooth movement
      const posLerp = 1 - Math.exp(-this.posSmoothRate * dt);
      if (!b.renderPosition) b.renderPosition = b.position.clone();
      b.renderPosition.lerp(b.position, posLerp);

      // set the visual position (fish root) to the smoothed render position
      b.fish.position.copy(b.renderPosition);

      // orientation: align +X with velocity, using a smoothed slerp factor
      if (b.velocity.lengthSq() > 1e-6) {
        const dir = b.velocity.clone().normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
        const slerpFactor = 1 - Math.exp(-this.orientationSlerp * dt);
        // slerp the fish quaternion
        b.fish.quaternion.slerp(q, slerpFactor);
      }

      // call internal fish update (pass camera so internal LOD can update)
      if (typeof b.fish.update === 'function') b.fish.update(time, this.camera);
    }
  }

  // Set flock spread and optionally redistribute members immediately.
  // If redistribute is true, boids are placed randomly within the new spread
  // and their velocities are zeroed to avoid teleport/jitter.
  setSpread(spread, redistribute = false) {
    this.spread = spread;
    // update neighbor radii so spread now controls inter-boid spacing
    this._applySpread(spread);
    if (!redistribute) return;
    for (let i = 0; i < this.boids.length; i++) {
      const b = this.boids[i];
      const pos = new THREE.Vector3(
        this.center.x + (Math.random() - 0.5) * this.spread * 2,
        this.center.y + (Math.random() - 0.5) * (this.spread * 0.4),
        this.center.z + (Math.random() - 0.5) * this.spread * 2
      );
      b.position.copy(pos);
      if (!b.renderPosition) b.renderPosition = pos.clone();
      b.renderPosition.copy(pos);
      if (b.velocity) b.velocity.set(0, 0, 0);
      if (b.fish) b.fish.position.copy(pos);
    }
  }

  // Provide camera for LOD distance checks
  setCamera(camera) {
    this.camera = camera;
  }
}

export { MyFlock };
