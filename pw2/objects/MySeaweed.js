import * as THREE from 'three';
import { setupSway, applySwayToMeshes } from '../shaders/Sway.js';

// Simple easing to smooth curve shape
function easeOutQuad(t) {
  return 1 - (1 - t) * (1 - t);
}

// Generates a single frond (leaf-like ribbon)
function createFrondGeometry({
  height = 0.8,
  segments = 20,
  baseWidth = 0.1,
  tipWidth = 0.02,
  pathAmp = 0.15,
  freq = 1.5,
  twist = 0.4
}) {
  const pos = [], uv = [], idx = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = t * height;
    const e = easeOutQuad(t);

    // Center curve
    const x = Math.sin(freq * t * Math.PI) * pathAmp * e;
    const z = Math.cos(freq * t * Math.PI * 0.8) * pathAmp * 0.5 * e;

    const w = THREE.MathUtils.lerp(baseWidth, tipWidth, t) * 0.5;
    const ang = twist * t;
    const dx = Math.cos(ang) * w;
    const dz = Math.sin(ang) * w;

    // Two vertices per row
    pos.push(x - dx, y, z - dz, x + dx, y, z + dz);
    uv.push(0, t, 1, t);
  }

  // Connect quads
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, b, d, a, d, c);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Main seaweed object
class MySeaweed extends THREE.Object3D {
  constructor(params = {}) {
    super();

    const {
      iterations = 4,
      length = 0.16,
      swayAmp = 0.12,
      swaySpeed = 1.0,
      swayFreq = 2.0,
      greenHue = 0.25 + Math.random() * 0.15,
      spread = 0.22
    } = params;

    const totalH = Math.max(0.35, iterations * length * 1.25);

    const color = new THREE.Color().setHSL(
      greenHue,
      0.65 + Math.random() * 0.25,
      0.28 + Math.random() * 0.2
    );

    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.DoubleSide
    });

    // Optional texture for seaweed (use mipmaps + trilinear)
    const texFile = params.texture || 'textures/seaweed.png';
    try {
      const loader = new THREE.TextureLoader();
      loader.load(texFile, tex => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
        mat.map = tex;
        // if texture contains alpha, enable alphaTest to avoid sorting issues
        if (tex.format === THREE.RGBAFormat) {
          mat.transparent = true;
          mat.alphaTest = 0.5;
        }
        mat.needsUpdate = true;
      });
    } catch (e) {
      // ignore if texture missing
    }

    // Apply sway shader
    this._swayUniforms = setupSway(mat, {
      amp: swayAmp,
      speed: swaySpeed,
      freq: swayFreq,
      iterations,
      length
    });


    // LOD setup
    const lod = new THREE.LOD();

    // High detail group
    const groupHigh = new THREE.Group();
    const countHigh = THREE.MathUtils.randInt(5, 7);
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < countHigh; i++) {
      const geom = createFrondGeometry({
        height: totalH * THREE.MathUtils.randFloat(0.95, 1.1),
        segments: 22,
        baseWidth: THREE.MathUtils.randFloat(0.08, 0.12),
        tipWidth: THREE.MathUtils.randFloat(0.01, 0.03),
        pathAmp: THREE.MathUtils.randFloat(totalH * 0.18, totalH * 0.24),
        freq: THREE.MathUtils.randFloat(1.2, 1.8),
        twist: THREE.MathUtils.randFloat(0.2, 0.6)
      });
      const mesh = new THREE.Mesh(geom, mat);
      const angle = i * golden;
      const radius = spread * THREE.MathUtils.randFloat(0.7, 1.1);
      mesh.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      mesh.rotation.y = (Math.random() - 0.5) * 0.8;
      groupHigh.add(mesh);
    }
    lod.addLevel(groupHigh, 0);

    // Medium detail group
    const groupMed = new THREE.Group();
    const countMed = THREE.MathUtils.randInt(3, 4);
    for (let i = 0; i < countMed; i++) {
      const geom = createFrondGeometry({
        height: totalH * THREE.MathUtils.randFloat(0.9, 1.05),
        segments: 12,
        baseWidth: THREE.MathUtils.randFloat(0.08, 0.11),
        tipWidth: THREE.MathUtils.randFloat(0.01, 0.025),
        pathAmp: THREE.MathUtils.randFloat(totalH * 0.15, totalH * 0.2),
        freq: THREE.MathUtils.randFloat(1.1, 1.5),
        twist: THREE.MathUtils.randFloat(0.15, 0.4)
      });
      const mesh = new THREE.Mesh(geom, mat);
      const angle = i * golden;
      const radius = spread * THREE.MathUtils.randFloat(0.6, 1.0);
      mesh.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      mesh.rotation.y = (Math.random() - 0.5) * 0.7;
      groupMed.add(mesh);
    }
    lod.addLevel(groupMed, 3.5); // Show at distance > 3.5

    // Low detail group
    const groupLow = new THREE.Group();
    const countLow = 2;
    for (let i = 0; i < countLow; i++) {
      const geom = createFrondGeometry({
        height: totalH * THREE.MathUtils.randFloat(0.85, 1.0),
        segments: 5,
        baseWidth: THREE.MathUtils.randFloat(0.09, 0.11),
        tipWidth: THREE.MathUtils.randFloat(0.01, 0.02),
        pathAmp: THREE.MathUtils.randFloat(totalH * 0.13, totalH * 0.16),
        freq: THREE.MathUtils.randFloat(1.0, 1.2),
        twist: THREE.MathUtils.randFloat(0.1, 0.2)
      });
      const mesh = new THREE.Mesh(geom, mat);
      const angle = i * Math.PI;
      const radius = spread * THREE.MathUtils.randFloat(0.5, 0.8);
      mesh.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      mesh.rotation.y = (Math.random() - 0.5) * 0.5;
      groupLow.add(mesh);
    }
    lod.addLevel(groupLow, 15);

    this.add(lod);

    // Apply customDepthMaterial to all meshes for shadow animation
    applySwayToMeshes(this, this._swayUniforms);

    // Update sway animation
    this.updateSway = (t) => (this._swayUniforms.uTime.value = t);
  }
}

export { MySeaweed };
