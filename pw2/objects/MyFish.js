import * as THREE from 'three';
import { applyFishNoise } from '../shaders/FishNoise.js';

class MyFish extends THREE.Object3D {
  constructor(
    body_length = 1.0,
    body_color = 0xffa500,
    fin_size = 0.5,
    fin_color = 0xff4500,
    size = 0.4,
    texture = new THREE.TextureLoader().load('textures/fish.png')
  ) {
    super(); 

    // --- MATERIALS ---
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: body_color,
      flatShading: true,
      map: texture
    });

    // move shader injection into centralized helper (pw2/shaders/FishNoise.js)
    try { applyFishNoise(bodyMaterial, { scale: this.fishNoiseScale || 1.5, amp: this.fishNoiseAmp || 0.18, speed: 0.15 }); } catch (e) { /* ignore */ }

    const finMaterial = new THREE.MeshStandardMaterial({
      color: fin_color,
      flatShading: true
    });

    const bodyVerts = new Float32Array([
      0, 0, 0,      // Nose tip
      -0.5, 0, 0.2, // Head left
      -0.5, 0, -0.2, // Head right
      -0.5, 0.4, 0, // Head top
      -0.5, -0.4, 0, // Head bottom

      -1.5*body_length, 0, 0,     // Tail tip
      -0.5, 0.4, 0,            // Upper mid
      -0.5, -0.4, 0,           // Lower mid
      -0.5, 0, 0.2,               // Upper front
      -0.5, 0, -0.2,               // Lower front

      -1.5*body_length, 0, 0,              // Tail tip
      (-1.5*body_length)-0.3, 0, 0,
      (-1.5*body_length)-0.5, 0.4, 0,
      (-1.5*body_length)-0.5, -0.4, 0,
    ]);

    const bodyIndices = [
      // Head
        3, 1, 0,
        0, 1, 4,
        4, 2, 0,
        2, 3, 0,
      // Body
        5,7,8,
        5,6,9,
        5,9,7,
        5,8,6,
      // Tail
        10,12,11,
        10,11,12,
        10,13,11,
        10,11,13
    ];

    const bodyGeometry = new THREE.BufferGeometry();
    bodyGeometry.setAttribute('position', new THREE.BufferAttribute(bodyVerts, 3));
    bodyGeometry.setIndex(bodyIndices);
    bodyGeometry.computeVertexNormals();

    // Generate simple UVs so textures can be applied
    (function generateUVs() {
      const pos = bodyGeometry.attributes.position.array;
      const vcount = pos.length / 3;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < vcount; i++) {
        const x = pos[i * 3];
        const y = pos[i * 3 + 1];
        const z = pos[i * 3 + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      const spanX = maxX - minX || 1;
      const spanZ = maxZ - minZ || 1;
      const spanY = maxY - minY || 1;

      const uvs = new Float32Array(vcount * 2);
      for (let i = 0; i < vcount; i++) {
        const x = pos[i * 3];
        const y = pos[i * 3 + 1];
        const z = pos[i * 3 + 2];
        const u = (maxX - x) / spanX;
        const v = (z - minZ) / spanZ;
        uvs[i * 2] = u;
        uvs[i * 2 + 1] = v;
      }
      bodyGeometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    })();

    const bodyMesh = new THREE.SkinnedMesh(bodyGeometry, bodyMaterial);

  // 3-bone spine: root -> mid -> tail
  const spineRoot = new THREE.Bone();
  spineRoot.position.set(0, 0, 0);

  const spineMid = new THREE.Bone();
  spineMid.position.set(-body_length * 0.6, 0, 0);
  spineRoot.add(spineMid);

  const spineTail = new THREE.Bone();
  spineTail.position.set(-body_length * 1.3, 0, 0);
  spineMid.add(spineTail);

  const bones = [spineRoot, spineMid, spineTail];

    // =============================
    // SKIN WEIGHTS AND INDICES
    // =============================

    const skinIndices = [];
    const skinWeights = [];

    // Compute skin indices/weights
    const pos = bodyGeometry.attributes.position.array;
    const vertexCount = pos.length / 3;

    let minX = Infinity;
    let maxX = -Infinity;
    for (let i = 0; i < vertexCount; i++) {
      const x = pos[i * 3];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    const span = maxX - minX || 1;

    for (let i = 0; i < vertexCount; i++) {
      const x = pos[i * 3];
      const t = THREE.MathUtils.clamp((maxX - x) / span, 0, 1);
      const w0 = Math.max(0, 1 - 2 * t); // head
      const w2 = Math.max(0, 2 * t - 1); // tail
      const w1 = Math.max(0, 1 - w0 - w2); // midsection

      skinIndices.push(0, 1, 2, 0);
      skinWeights.push(w0, w1, w2, 0);
    }

    bodyGeometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    bodyGeometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  const skeleton = new THREE.Skeleton(bones);

  bodyMesh.add(spineRoot);
  bodyMesh.bind(skeleton);

  // Default LOD
  const detailedGroup = new THREE.Group();
  detailedGroup.add(bodyMesh);

  // Mid LOD (no skinning)
  const midMat = new THREE.MeshStandardMaterial({ color: body_color, flatShading: true });
  const midMesh = new THREE.Mesh(bodyGeometry, midMat);
  const midGroup = new THREE.Group();
  midGroup.add(midMesh);

  // Simple LOD (small cone)
  const simpleGroup = new THREE.Group();
  const simpleGeom = new THREE.ConeGeometry(0.12 * body_length, 0.3 * body_length, 6);
  const simpleMat = new THREE.MeshBasicMaterial({ color: body_color });
  const simpleMesh = new THREE.Mesh(simpleGeom, simpleMat);
  simpleMesh.rotation.z = Math.PI / 2;
  simpleGroup.add(simpleMesh);

  const lod = new THREE.LOD();
  const midDist = 8.0;
  const farDist = 20.0;
  lod.addLevel(detailedGroup, 0);
  lod.addLevel(midGroup, midDist);
  lod.addLevel(simpleGroup, farDist);
  this.add(lod);
  this.lod = lod;
  this.lodDistances = { mid: midDist, far: farDist };

    //DORSAL FIN
    const dorsalVerts = new Float32Array([
      -0.6, 0.3, 0,              
      -0.8, 0.2, 0,
      -0.9, 0.5, 0,
    ]);
    const dorsalIndices = [
      0,1,2,
      0,2,1
    ];
    const dorsalGeometry = new THREE.BufferGeometry();
    dorsalGeometry.setAttribute('position', new THREE.BufferAttribute(dorsalVerts, 3));
    dorsalGeometry.setIndex(dorsalIndices);
    dorsalGeometry.computeVertexNormals();
  const dorsalMesh = new THREE.Mesh(dorsalGeometry, finMaterial);
  dorsalMesh.position.set(-spineMid.position.x, 0, 0);
  spineMid.add(dorsalMesh);

    //LEFT BELLY FIN
        const leftFinVerts = new Float32Array([
      -0.6, -0.2, 0.0,              
      -0.8, -0.1, 0.0,
      -0.9, -0.4, 0.2,
    ]);
    const leftFinIndices = [
      0,1,2,
      0,2,1
    ];
    const leftFinGeometry = new THREE.BufferGeometry();
    leftFinGeometry.setAttribute('position', new THREE.BufferAttribute(leftFinVerts, 3));
    leftFinGeometry.setIndex(leftFinIndices);
    leftFinGeometry.computeVertexNormals();
  const leftFinMesh = new THREE.Mesh(leftFinGeometry, finMaterial);
  leftFinMesh.position.set(-spineMid.position.x, 0, 0);
  spineMid.add(leftFinMesh);

    //RIGHT BELLY FIN
    const rightFinVerts = new Float32Array([
      -0.6, -0.2, 0.0,              
      -0.8, -0.1, 0.0,
      -0.9, -0.4, -0.2,
    ]);
    const rightFinIndices = [
      0,2,1,
      0,1,2
    ];
    const rightFinGeometry = new THREE.BufferGeometry();
    rightFinGeometry.setAttribute('position', new THREE.BufferAttribute(rightFinVerts, 3));
    rightFinGeometry.setIndex(rightFinIndices);
    rightFinGeometry.computeVertexNormals();
  const rightFinMesh = new THREE.Mesh(rightFinGeometry, finMaterial);
  rightFinMesh.position.set(-spineMid.position.x, 0, 0);
  spineMid.add(rightFinMesh);

    this.body = bodyMesh;
    this.dorsal = dorsalMesh;
    this.leftFin = leftFinMesh;
    this.rightFin = rightFinMesh;
    this.spineRoot = spineRoot;
    this.spineMid = spineMid;
    this.spineTail = spineTail;
    this.spineParams = {
      enabled: true,
      speed: 2.0,     // radians/sec
      midAmp: 0.15,   // radians
      tailAmp: 0.35,  // radians
      phase: 0.8      // phase offset for tail
    };

    this.update = function (time, camera) {
      // compute delta time for smoothing
      if (this._lastUpdateTime === undefined) this._lastUpdateTime = time;
      const dt = Math.max(0, time - this._lastUpdateTime);
      this._lastUpdateTime = time;

      // update path-based translation/orientation first (pass dt for smoothing)
      this.updatePath(time, dt);

      if (this.spineParams && this.spineParams.enabled) {
        const { speed, midAmp, tailAmp, phase } = this.spineParams;
        // front joint (spineRoot) swings left/right
        this.spineRoot.rotation.y = Math.sin(time * speed) * midAmp;
        // back joint (spineTail) swings left/right with phase offset
        this.spineTail.rotation.y = Math.sin(time * speed + phase) * tailAmp;
        // middle joint follows as a smooth blend of front and back to create a bend
        this.spineMid.rotation.y = 0.5 * (this.spineRoot.rotation.y + this.spineTail.rotation.y);
      }

      // update shader time uniform for noise-driven color variation
      try {
        if (bodyMaterial && bodyMaterial.userData && bodyMaterial.userData.uTime) {
          bodyMaterial.userData.uTime.value = time;
        }
      } catch (e) {}

      // update internal LOD selection if camera provided (manual selection)
      if (camera && this._detailedGroup && this._midGroup && this._simpleGroup) {
        const camPos = new THREE.Vector3();
        camera.getWorldPosition(camPos);
        const worldPos = new THREE.Vector3();
        this.getWorldPosition(worldPos);
        const dist = camPos.distanceTo(worldPos);
        if (dist < this.lodDistances.mid) {
          this._detailedGroup.visible = true;
          this._midGroup.visible = false;
          this._simpleGroup.visible = false;
        } else if (dist < this.lodDistances.far) {
          this._detailedGroup.visible = false;
          this._midGroup.visible = true;
          this._simpleGroup.visible = false;
        } else {
          this._detailedGroup.visible = false;
          this._midGroup.visible = false;
          this._simpleGroup.visible = true;
        }
      }
    };

    // ---- Keyframe path animation ----
  this.path = null; // array of {time, pos: THREE.Vector3}
    this.pathDuration = 0;
    this.pathLoop = true;
    this.pathStartTime = 0;
  // smoothing configuration
  // positionSmoothing: 0 = no extra smoothing (use spline directly), >0 increases exponential smoothing
  this.positionSmoothing = 0.0;
  // orientation slerp speed (higher = faster matching)
  this.orientationSlerpSpeed = 10.0;
  // internal render position for optional smoothing
  this._renderPosition = new THREE.Vector3();

    this.setPath = function (keyframes, loop = true, startTime = performance.now() / 1000) {
      if (!keyframes || keyframes.length === 0) {
        this.path = null;
        return;
      }
      this.path = keyframes.map(k => ({ time: k.time, pos: new THREE.Vector3(k.pos[0], k.pos[1], k.pos[2]) }));
      this.pathDuration = this.path[this.path.length - 1].time;
      this.pathLoop = loop;
      this.pathStartTime = startTime;
      // initialize render position to first keyframe for smoothing
      if (this.path && this.path.length > 0) this._renderPosition.copy(this.path[0].pos);
    };

    this.clearPath = function () {
      this.path = null;
      this.pathDuration = 0;
    };

    this.updatePath = function (time, dt) {
      if (!this.path) return;
      let elapsed = time - this.pathStartTime;
      if (this.pathLoop) {
        elapsed = elapsed % this.pathDuration;
      } else if (elapsed > this.pathDuration) {
        elapsed = this.pathDuration;
      }
      // locate segment index
      const segCount = this.path.length - (this.pathLoop ? 1 : 0);
      let segIndex = 0;
      for (let i = 0; i < this.path.length - 1; i++) {
        if (elapsed >= this.path[i].time && elapsed <= this.path[i + 1].time) {
          segIndex = i;
          break;
        }
      }
      const kf0 = this.path[segIndex];
      const kf1 = this.path[segIndex + 1];
      const localT = (elapsed - kf0.time) / (kf1.time - kf0.time);

      // helper: Catmull-Rom interpolation (tension=0.5)
      function catmullRom(p0, p1, p2, p3, u) {
        // 0.5 * (2p1 + (p2 - p0) * u + (2p0 - 5p1 + 4p2 - p3) * u^2 + ( -p0 + 3p1 -3p2 + p3) * u^3)
        const u2 = u * u;
        const u3 = u2 * u;
        const out = new THREE.Vector3();
        out.x = 0.5 * (2 * p1.x + (p2.x - p0.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3);
        out.y = 0.5 * (2 * p1.y + (p2.y - p0.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3);
        out.z = 0.5 * (2 * p1.z + (p2.z - p0.z) * u + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u3);
        return out;
      }

      // analytic tangent of Catmull-Rom spline
      function catmullRomTangent(p0, p1, p2, p3, u) {
        // derivative of the formula above
        const u2 = u * u;
        const out = new THREE.Vector3();
        out.x = 0.5 * ((p2.x - p0.x) + 2 * (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u + 3 * (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u2);
        out.y = 0.5 * ((p2.y - p0.y) + 2 * (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u + 3 * (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u2);
        out.z = 0.5 * ((p2.z - p0.z) + 2 * (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u + 3 * (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u2);
        return out;
      }

      // build control points (wrap indices when looping)
      const N = segCount;
      const idx0 = ((segIndex - 1) + N) % N;
      const idx1 = segIndex % N;
      const idx2 = (segIndex + 1) % N;
      const idx3 = (segIndex + 2) % N;
      const p0 = this.path[idx0].pos;
      const p1 = this.path[idx1].pos;
      const p2 = this.path[idx2].pos;
      const p3 = this.path[idx3].pos;

      // compute smoothly interpolated position and tangent
      const newPos = catmullRom(p0, p1, p2, p3, localT);
      const tangent = catmullRomTangent(p0, p1, p2, p3, localT);

      // optional render-position smoothing (exponential)
      if (this.positionSmoothing && this.positionSmoothing > 0) {
        const p = 1 - Math.exp(-this.positionSmoothing * dt);
        this._renderPosition.lerp(newPos, p);
        this.position.copy(this._renderPosition);
      } else {
        this.position.copy(newPos);
      }

      // orientation using tangent and fixed world-up
      if (tangent.lengthSq() > 1e-8) {
        const dir = tangent.clone().normalize();
        const worldUp = new THREE.Vector3(0, 1, 0);
        let right = new THREE.Vector3().crossVectors(dir, worldUp);
        if (right.lengthSq() < 1e-8) {
          right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1));
        }
        right.normalize();
        const trueUp = new THREE.Vector3().crossVectors(right, dir).normalize();
        const mat = new THREE.Matrix4().makeBasis(dir, trueUp, right);
        const q = new THREE.Quaternion().setFromRotationMatrix(mat);
        const slerpFactor = 1 - Math.exp(-this.orientationSlerpSpeed * dt);
        this.quaternion.slerp(q, slerpFactor);
      }
    };

    this.size = size;
    this.scale.set(size, size, size);
  }
}

export { MyFish };
