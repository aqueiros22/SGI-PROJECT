import * as THREE from 'three';

class MyCone {
  constructor() {
    const geometry = new THREE.ConeGeometry(0.4, 1, 32); // radius, height, segments
    const material = new THREE.MeshPhongMaterial({ color: 0xaa66ff });
    this.mesh = new THREE.Mesh(geometry, material);
  }
}
export { MyCone };
