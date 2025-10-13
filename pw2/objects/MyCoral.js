import * as THREE from 'three';

class MyCoral extends THREE.Object3D {
  constructor(opts = {}) {
    super();
    const geo = new THREE.CylinderGeometry(0.06, 0.06, 0.8, 48, 12, false);
    const mat = new THREE.MeshPhongMaterial({ color: 0xff7f50, shininess: 25 });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.4;
    this.add(m);
  }
  }

export { MyCoral };
