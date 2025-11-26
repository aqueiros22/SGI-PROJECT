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

    // Inject a subtle noise-driven color variation into the body material
    // using onBeforeCompile so we keep standard PBR lighting.
    bodyMaterial.onBeforeCompile = (shader) => {
      // store desired uniform values on the material so we can update them reliably
      bodyMaterial.userData.uTime = bodyMaterial.userData.uTime || { value: 0 };
      bodyMaterial.userData.uNoiseScale = bodyMaterial.userData.uNoiseScale || { value: 1.5 };
      bodyMaterial.userData.uNoiseAmp = bodyMaterial.userData.uNoiseAmp || { value: 0.18 };
      bodyMaterial.userData.uNoiseSpeed = bodyMaterial.userData.uNoiseSpeed || { value: 0.15 };

      // attach those to the compiled shader uniforms so the GPU sees them
      shader.uniforms.uTime = bodyMaterial.userData.uTime;
      shader.uniforms.uNoiseScale = bodyMaterial.userData.uNoiseScale;
      shader.uniforms.uNoiseAmp = bodyMaterial.userData.uNoiseAmp;
      shader.uniforms.uNoiseSpeed = bodyMaterial.userData.uNoiseSpeed;

      // add a varying to pass world position from vertex to fragment
      shader.vertexShader = 'varying vec3 vPosition;\n' + shader.vertexShader;
      // set vPosition after begin_vertex chunk
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n    vPosition = (modelMatrix * vec4(position, 1.0)).xyz;');

      // prepend noise functions and varying/uniform declarations to fragment shader
      const noiseFunctions = `
      // 3D Simplex noise (Ashima 3D) - compact version
      vec3 mod289(vec3 x){return x - floor(x * (1.0/289.0)) * 289.0;}
      vec4 mod289(vec4 x){return x - floor(x * (1.0/289.0)) * 289.0;}
      vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);} 
      vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;} 
      float snoise(vec3 v){
        const vec2 C = vec2(1.0/6.0, 1.0/3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
        // First corner
        vec3 i  = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);
        // Other corners
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);
        //  x0 = x0 - 0.0 + 0.0 * C
        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;
        // Permutations
        i = mod289(i);
        vec4 p = permute( permute( permute(
                  i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
                + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
        // Gradients: 7x7 points over a cube, mapped onto a 3-cross 3 grid
        float n_ = 0.142857142857; // 1.0/7.0
        vec3 ns = n_ * D.wyz - D.xzx;
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);
        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        vec4 b0 = vec4( x.xy, y.xy );
        vec4 b1 = vec4( x.zw, y.zw );
        vec4 s0 = floor(b0)*2.0 + 1.0;
        vec4 s1 = floor(b1)*2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
        vec3 p0 = vec3(a0.x, a0.y, h.x);
        vec3 p1 = vec3(a0.z, a0.w, h.y);
        vec3 p2 = vec3(a1.x, a1.y, h.z);
        vec3 p3 = vec3(a1.z, a1.w, h.w);
        // Normalize gradients
        vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
        p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
        // Mix contributions
        vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
        m = m * m;
        return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3) ) );
      }

      varying vec3 vPosition;
      uniform float uTime;
      uniform float uNoiseScale;
      uniform float uNoiseAmp;
      uniform float uNoiseSpeed;
      `;

      shader.fragmentShader = noiseFunctions + shader.fragmentShader;

      // apply noise modulation after map_fragment so it blends with base color/map
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n\n      // add subtle color variation using 3D noise based on world position\n      float n = snoise((vPosition * uNoiseScale) + vec3(0.0, uTime * uNoiseSpeed, uTime * uNoiseSpeed));\n      vec3 noiseMod = vec3(1.0) + uNoiseAmp * vec3(n * 0.5, n * 0.25, -n * 0.15);\n      diffuseColor.rgb *= noiseMod;\n');

      // store shader ref for debugging if needed; uniforms are on material.userData
      bodyMaterial.userData._fishNoiseShader = shader;
    };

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
