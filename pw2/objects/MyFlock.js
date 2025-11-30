import * as THREE from 'three';
import { MyFish } from './MyFish.js';

// Import BVH essentials
import { 
    MeshBVH, 
    acceleratedRaycast, 
    computeBoundsTree, 
    disposeBoundsTree 
} from 'three-mesh-bvh';

// Apply patches
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

// Reusable vectors
const _diff = new THREE.Vector3();
const _sep = new THREE.Vector3();
const _align = new THREE.Vector3();
const _coh = new THREE.Vector3();
const _obsForce = new THREE.Vector3();
const _checkPos = new THREE.Vector3();
const _targetPos = new THREE.Vector3();

// Auxiliaries for Heavy Brute Force
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _tri = new THREE.Triangle();
const _closestPoint = new THREE.Vector3();

class MyFlock extends THREE.Group {
  constructor(options = {}) {
    super();
    
    // Increased default count to ensure lag in brute force
    const count = options.count || 50; 
    this.center = options.center || new THREE.Vector3(0, 5, 0);
    this.spread = options.spread || 2.0;
    
    this.avoidTarget = null; 
    this.avoidRadius = options.avoidRadius !== undefined ? options.avoidRadius : 1.2;
    this.panicFactor = options.panicFactor !== undefined ? options.panicFactor : 3.0;

    this.softObstacles = []; 
    this.softObstacleRadius = options.softObstacleRadius !== undefined ? options.softObstacleRadius : 0.5;
    this.softObstacleWeight = options.softObstacleWeight !== undefined ? options.softObstacleWeight : 0.8;
    
    this.sepWeight = options.sepWeight || 1.2;
    this.alignWeight = options.alignWeight || 0.6;
    this.cohWeight = options.cohWeight || 0.5;

    this.maxSpeed = options.maxSpeed || 1.2; 
    this.maxForce = options.maxForce || 1.5; 

    this.posSmoothRate = 4.0;
    this.orientationSlerp = 3.0;
    this.velocityDamping = 0.3;

    this.boids = [];
    this.lastTime = null;
    this.camera = null; 

    this.useBVH = false; 
    this.worldColliderMesh = null; 

    this._applySpread(this.spread);

    for (let i = 0; i < count; i++) {
      const bodyColor = Math.floor(Math.random() * 0xffffff);
      const finColor = Math.floor(Math.random() * 0xffffff);
      const fish = new MyFish(1.0, bodyColor, 0.4, finColor, 0.2);

      const pos = new THREE.Vector3(
        this.center.x + (Math.random() - 0.5) * this.spread * 2,
        this.center.y + (Math.random() - 0.5) * (this.spread * 0.4),
        this.center.z + (Math.random() - 0.5) * this.spread * 2
      );
      fish.position.copy(pos);
      
      const vel = new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.5);

      this.boids.push({ 
        fish, 
        position: pos.clone(), 
        renderPosition: pos.clone(), 
        velocity: vel, 
        acceleration: new THREE.Vector3() 
      });
      this.add(fish);
    }
  }

  _limit(v, max) {
    const lenSq = v.lengthSq();
    if (lenSq > max * max) {
      v.multiplyScalar(max / Math.sqrt(lenSq));
    }
  }

  _applySpread(spread) {
    this.separationRadius = Math.max(0.12, spread * 0.25);
    this.alignmentRadius = Math.max(this.separationRadius * 1.6, this.separationRadius * 2.0);
    this.cohesionRadius = Math.max(this.separationRadius * 2.5, spread * 0.9);
  }

  setWorldCollider(mesh) {
    this.worldColliderMesh = mesh;
  }

  update(time, camera) {
    if (this.lastTime === null) this.lastTime = time;
    const dt = Math.min(0.1, time - this.lastTime);
    this.lastTime = time;
    if (dt <= 0) return;

    const N = this.boids.length;

    // --- 1. NEIGHBOR CALCULATION ---
    for (let i = 0; i < N; i++) {
      const b = this.boids[i];
      b.acceleration.set(0, 0, 0);

      _sep.set(0, 0, 0); _align.set(0, 0, 0); _coh.set(0, 0, 0);
      let sepCount = 0; let alignCount = 0; let cohCount = 0;

      for (let j = 0; j < N; j++) {
        if (i === j) continue;
        const bj = this.boids[j];

        const dx = b.position.x - bj.position.x;
        const dy = b.position.y - bj.position.y;
        const dz = b.position.z - bj.position.z;
        const distSq = dx*dx + dy*dy + dz*dz;

        if (distSq > this.cohesionRadius * this.cohesionRadius) continue;
        if (distSq < 0.00001) continue;

        const dist = Math.sqrt(distSq);

        if (dist < this.separationRadius) {
            _diff.set(dx, dy, dz).multiplyScalar(1 / dist); 
            _sep.add(_diff); sepCount++;
        }
        if (dist < this.alignmentRadius) {
            _align.add(bj.velocity); alignCount++;
        }
        if (dist < this.cohesionRadius) {
            _coh.add(bj.position); cohCount++;
        }
      }

      if (sepCount > 0) {
        _sep.divideScalar(sepCount).normalize().multiplyScalar(this.maxSpeed).sub(b.velocity);
        this._limit(_sep, this.maxForce);
        b.acceleration.add(_sep.multiplyScalar(this.sepWeight));
      }
      if (alignCount > 0) {
        _align.divideScalar(alignCount).normalize().multiplyScalar(this.maxSpeed).sub(b.velocity);
        this._limit(_align, this.maxForce);
        b.acceleration.add(_align.multiplyScalar(this.alignWeight));
      }
      if (cohCount > 0) {
        _coh.divideScalar(cohCount).sub(b.position).normalize().multiplyScalar(this.maxSpeed).sub(b.velocity);
        this._limit(_coh, this.maxForce);
        b.acceleration.add(_coh.multiplyScalar(this.cohWeight));
      }

      _diff.subVectors(this.center, b.position);
      if (_diff.lengthSq() > (this.spread * 1.5) ** 2) {
        _diff.normalize().multiplyScalar(this.maxSpeed).sub(b.velocity);
        this._limit(_diff, this.maxForce);
        b.acceleration.add(_diff.multiplyScalar(0.8));
      }

      if (this.avoidTarget) {
         _targetPos.copy(
             (this.avoidTarget instanceof THREE.Object3D) ? 
             this.avoidTarget.position : this.avoidTarget 
         );
         const distSq = b.position.distanceToSquared(_targetPos);
         if (distSq < this.avoidRadius * this.avoidRadius) {
            const dist = Math.sqrt(distSq);
            _diff.subVectors(b.position, _targetPos).normalize();
            const inv = 1.0 - dist / this.avoidRadius;
            _diff.multiplyScalar(this.panicFactor * 1.6 * inv * inv);
            this._limit(_diff, this.maxForce * 2.0);
            b.acceleration.add(_diff);
            b.velocity.add(_diff.multiplyScalar(0.2)); 
         }
      }

      // --- 2. OBSTACLE AVOIDANCE ---
      _checkPos.copy(b.position).addScaledVector(b.velocity, 0.5);

      if (this.useBVH && this.worldColliderMesh && this.worldColliderMesh.geometry.boundsTree) {
         // === VERSÃO ACELERADA (BVH) ===
         this.worldColliderMesh.geometry.boundsTree.shapecast({
             intersectsBounds: (box) => {
                 // Verifica se a caixa está perto
                 return box.distanceToPoint(_checkPos) < this.softObstacleRadius + 1.0;
             },
             intersectsTriangle: (tri, i, batch) => {
                 tri.closestPointToPoint(_checkPos, _closestPoint);
                 const distSq = _checkPos.distanceToSquared(_closestPoint);
                 const radiusSq = this.softObstacleRadius * this.softObstacleRadius;

                 if (distSq < radiusSq) {
                     const dist = Math.sqrt(distSq);
                     _obsForce.subVectors(_checkPos, _closestPoint).normalize();
                     const strength = (1.0 - dist / this.softObstacleRadius) * this.softObstacleWeight;
                     b.acceleration.addScaledVector(_obsForce, strength * this.maxForce * 4.0);
                     
                     // O SEGREDO DA VELOCIDADE:
                     // Retornar TRUE faz o BVH parar de procurar mais triângulos para este peixe.
                     // Isto poupa milhares de cálculos.
                     return true; 
                 }
                 return false;
             }
         });

      } else if (!this.useBVH && this.softObstacles.length > 0) {
        
        // === MODO LENTO (BRUTE FORCE) ===
        for (let k = 0; k < this.softObstacles.length; k++) {
            const obs = this.softObstacles[k];
            
            // CRÍTICO: Comenta ou apaga qualquer linha que verifique distâncias simples!
            // if (_diff.lengthSq() > ...) continue;  <-- NÃO USAR ISTO

            if (obs.object && obs.object.geometry) {
                const geo = obs.object.geometry;
                const posAttr = geo.attributes.position;
                const index = geo.index;
                const matrixWorld = obs.object.matrixWorld;

                if (index) {
                    // Vamos iterar MILHARES de triângulos inutilmente
                    for (let t = 0; t < index.count; t += 3) {
                        
                        // 1. Ler índices (Lento em JS puro dentro de loops gigantes)
                        const i1 = index.getX(t);
                        const i2 = index.getX(t+1);
                        const i3 = index.getX(t+2);

                        // 2. Extrair vértices
                        _vA.fromBufferAttribute(posAttr, i1);
                        _vB.fromBufferAttribute(posAttr, i2);
                        _vC.fromBufferAttribute(posAttr, i3);

                        // 3. Multiplicação de Matrizes (MUITO LENTO se feito milhares de vezes)
                        _vA.applyMatrix4(matrixWorld);
                        _vB.applyMatrix4(matrixWorld);
                        _vC.applyMatrix4(matrixWorld);

                        // 4. Matemática de Triângulo
                        _tri.set(_vA, _vB, _vC);
                        _tri.closestPointToPoint(_checkPos, _closestPoint);

                        const distSq = _checkPos.distanceToSquared(_closestPoint);
                        
                        // Só aplicamos força se estiver perto, MAS já pagámos o preço do cálculo acima
                        if (distSq < this.softObstacleRadius * this.softObstacleRadius) {
                             const dist = Math.sqrt(distSq);
                             _obsForce.subVectors(_checkPos, _closestPoint).normalize();
                             const strength = (1.0 - dist / this.softObstacleRadius) * this.softObstacleWeight;
                             b.acceleration.addScaledVector(_obsForce, strength * this.maxForce * 4.0);
                        }
                    }
                }
            }
        }
      }

    } // End main loop

    // --- 3. INTEGRATION ---
    for (let i = 0; i < N; i++) {
      const b = this.boids[i];
      _diff.copy(b.acceleration).multiplyScalar(dt);
      b.velocity.add(_diff);
      this._limit(b.velocity, this.maxSpeed);
      
      _diff.copy(b.velocity).multiplyScalar(dt);
      b.position.add(_diff);

      const dampFactor = Math.max(0, 1 - this.velocityDamping * dt);
      b.velocity.multiplyScalar(dampFactor);

      const posLerp = 1 - Math.exp(-this.posSmoothRate * dt);
      if (!b.renderPosition) b.renderPosition = b.position.clone();
      b.renderPosition.lerp(b.position, posLerp);
      b.fish.position.copy(b.renderPosition);

      if (b.velocity.lengthSq() > 0.0001) {
        _diff.copy(b.velocity).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), _diff);
        b.fish.quaternion.slerp(q, 1 - Math.exp(-this.orientationSlerp * dt));
      }
      
      if (b.fish.update) b.fish.update(time, this.camera);
    }
  }

  setSpread(spread, redistribute = false) {
    this.spread = spread;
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
      if(b.renderPosition) b.renderPosition.copy(pos);
      b.velocity.set(0,0,0);
    }
  }
  
  setCamera(camera) { this.camera = camera; }
}

export { MyFlock };