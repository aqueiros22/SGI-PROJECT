import * as THREE from 'three';

class MyTerrainSegment extends THREE.Object3D {
  constructor(opts = {}) {
    super();
    const w = opts.w ?? 10;
    const d = opts.d ?? 10;
    const h = opts.h ?? 0.05;
    const color = opts.color ?? 0x224455;

    const mat = new THREE.MeshPhongMaterial({ color, shininess: 10 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.y = h * 0.5; // pousar no chão
    this.add(mesh);
  }
}

export { MyTerrainSegment };
