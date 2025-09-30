import * as THREE from 'three';

class MyBox {
  constructor() {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshPhongMaterial({ color: 0xff8844 });
    this.mesh = new THREE.Mesh(geometry, material);
  }
}
export { MyBox };
