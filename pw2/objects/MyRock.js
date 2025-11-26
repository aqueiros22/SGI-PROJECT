import * as THREE from 'three';

class MyRock extends THREE.Object3D {
  constructor(opts = {}) {
    super();

    const size = opts.size ?? 0.8;
    const detail = opts.detail ?? 1;
    const irregularity = opts.irregularity ?? 0.25;
    const color = opts.color ?? 0x777777;

    const geometry = new THREE.IcosahedronGeometry(size, detail);


    const posAttr = geometry.attributes.position;
    const normalAttr = geometry.attributes.normal || null;

    const hashFromVec = (x, y, z) => {

      const rx = Math.round(x * 10000);
      const ry = Math.round(y * 10000);
      const rz = Math.round(z * 10000);
  
      let h = rx;
      h = (h * 73856093) ^ (ry * 19349663) ^ (rz * 83492791);

      h = (h >>> 0);

      return ((h * 2654435761) >>> 0) / 4294967296;
    };

    const tmp = new THREE.Vector3();
    const norm = new THREE.Vector3();


    for (let i = 0; i < posAttr.count; i++) {
      tmp.fromBufferAttribute(posAttr, i);
      const rnd = hashFromVec(tmp.x, tmp.y, tmp.z);
      const offsetAmount = (rnd - 0.5) * irregularity;

      if (normalAttr) {
        norm.fromBufferAttribute(normalAttr, i).normalize();
      } else {
        norm.copy(tmp).normalize();
      }

      tmp.addScaledVector(norm, offsetAmount);

      posAttr.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }

    posAttr.needsUpdate = true;
    geometry.computeVertexNormals();

    // generate spherical UVs so we can apply textures (bump/normal/displacement)
    // map using longitude/latitude on the normalized vertex position
    try {
      const uvArray = new Float32Array(posAttr.count * 2);
      const p = new THREE.Vector3();
      for (let i = 0; i < posAttr.count; i++) {
        p.fromBufferAttribute(posAttr, i).normalize();
        const u = 0.5 + Math.atan2(p.z, p.x) / (2 * Math.PI);
        const v = 0.5 - Math.asin(THREE.MathUtils.clamp(p.y, -1, 1)) / Math.PI;
        uvArray[i * 2] = u;
        uvArray[i * 2 + 1] = v;
      }
      geometry.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
    } catch (e) {
      // if UV generation fails, continue without textures
    }

    // Material
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: false,
    });

    // optional texture maps from constructor options
    const bumpFile = opts.bumpMap || opts.heightMap || null;
    const displacementFile = opts.displacementMap || null;
    const bumpScale = opts.bumpScale !== undefined ? opts.bumpScale : 0.06;
    const displacementScale = opts.displacementScale !== undefined ? opts.displacementScale : 0.12;
    const uvRepeat = opts.uvRepeat !== undefined ? opts.uvRepeat : 2;
    if (bumpFile || displacementFile) {
      const loader = new THREE.TextureLoader();
      if (bumpFile) {
        loader.load(bumpFile, tex => {
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(uvRepeat, uvRepeat);
          tex.encoding = THREE.LinearEncoding;
          tex.anisotropy = 4;
          material.bumpMap = tex;
          material.bumpScale = bumpScale;
          material.needsUpdate = true;
        });
      }
      if (displacementFile) {
        loader.load(displacementFile, tex => {
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(uvRepeat, uvRepeat);
          tex.encoding = THREE.LinearEncoding;
          tex.anisotropy = 4;
          material.displacementMap = tex;
          material.displacementScale = displacementScale;
          material.needsUpdate = true;
        });
      }
    }

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.add(mesh);

    // Optionally add a thin interior shell to reduce the appearance of hollowness
    const inner = opts.innerShell !== undefined ? opts.innerShell : true;
    // make inner shell slightly larger than outer mesh so its backfaces hide silhouette seams
    const innerScale = opts.innerShellScale !== undefined ? opts.innerShellScale : 1.02;
    // inner shell removed: rocks will be single-mesh only (no back-face inner shell)
  }

  setPos(x, y, z) {
    this.position.set(x, y, z);
    return this;
  }
}

export { MyRock };
