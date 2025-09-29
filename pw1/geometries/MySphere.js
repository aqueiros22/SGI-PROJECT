import * as THREE from 'three';

class MySphere {
  constructor() {
    const geometry = new THREE.SphereGeometry(1, 32, 32); // radius, segments, segments
    const material = new THREE.MeshPhongMaterial({ color: 0x66cc66 });
    this.mesh = new THREE.Mesh(geometry, material);
  }
}
export { MySphere };
