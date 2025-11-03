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

    // Material
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: false,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    this.add(mesh);
  }

  setPos(x, y, z) {
    this.position.set(x, y, z);
    return this;
  }
}

export { MyRock };
