import * as THREE from 'three';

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

    this.setPath = function (keyframes, loop = true, startTime = performance.now() / 1000) {
      if (!keyframes || keyframes.length === 0) {
        this.path = null;
        return;
      }
      this.path = keyframes.map(k => ({ time: k.time, pos: new THREE.Vector3(k.pos[0], k.pos[1], k.pos[2]) }));
      this.pathDuration = this.path[this.path.length - 1].time;
      this.pathLoop = loop;
      this.pathStartTime = startTime;
    };

    this.clearPath = function () {
      this.path = null;
      this.pathDuration = 0;
    };

    this.orientationSlerp = 6.0; // higher -> snappier, lower -> smoother
    this._lastHeading = new THREE.Vector3(1, 0, 0);
    this.updatePath = function (time, dt = 1 / 60) {
      if (!this.path) return;
      let t = time - this.pathStartTime;
      if (this.pathLoop && this.pathDuration > 0) {
        t = t % this.pathDuration;
        if (t < 0) t += this.pathDuration;
      }
      // clamp
      if (t <= 0) {
        this.position.copy(this.path[0].pos);
      } else if (t >= this.pathDuration) {
        this.position.copy(this.path[this.path.length - 1].pos);
      } else {
        let i = 0;
        while (i < this.path.length - 1 && !(t >= this.path[i].time && t <= this.path[i + 1].time)) i++;
        const a = this.path[i];
        const b = this.path[i + 1];
        const localT = (t - a.time) / (b.time - a.time);
        // interpolate position
        this.position.lerpVectors(a.pos, b.pos, localT);

        const lookAheadOffset = Math.max(0.12, this.pathDuration * 0.02);
        let lookAheadT = t + lookAheadOffset;
        if (this.pathLoop && this.pathDuration > 0) {
          lookAheadT = lookAheadT % this.pathDuration;
          if (lookAheadT < 0) lookAheadT += this.pathDuration;
        } else {
          lookAheadT = Math.min(lookAheadT, this.pathDuration);
        }

        // find lookahead segment
        let j = 0;
        while (j < this.path.length - 1 && !(lookAheadT >= this.path[j].time && lookAheadT <= this.path[j + 1].time)) j++;
        const aa = this.path[j];
        const bb = this.path[Math.min(j + 1, this.path.length - 1)];
        const lt = (lookAheadT - aa.time) / Math.max((bb.time - aa.time), 1e-6);
        const lookPos = new THREE.Vector3().lerpVectors(aa.pos, bb.pos, lt);

        const dir = new THREE.Vector3().subVectors(lookPos, this.position);
        if (dir.lengthSq() > 1e-6) {
          dir.normalize();
          this._lastHeading.lerp(dir, Math.max(0.05, Math.min(0.5, dt * 6)));
          const stableDir = this._lastHeading.clone().normalize();
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), stableDir);
          const slerpFactor = 1 - Math.exp(-this.orientationSlerp * dt);
          this.quaternion.slerp(q, slerpFactor);
        }
      }
    };

    this.size = size;
    this.scale.set(size, size, size);
  }
}

export { MyFish };
