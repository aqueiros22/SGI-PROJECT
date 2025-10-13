import * as THREE from 'three';

class MyRock extends THREE.Object3D {
  constructor(opts = {}) {
    super();
    const size = opts.size ?? 0.8;
    const mat = new THREE.MeshPhongMaterial({ color: 0x777777, shininess: 5 });
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), mat);
    mesh.castShadow = true;
    this.add(mesh);
  }
  setPos(x,y,z){ this.position.set(x,y,z); return this; }
}

export { MyRock };
