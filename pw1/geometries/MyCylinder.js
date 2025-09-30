import * as THREE from 'three';

class MyCylinder {
  constructor() {
    const geometry = new THREE.CylinderGeometry(0.3, 0.3, 1.2, 32); // radius, radius, height, segments
    const material = new THREE.MeshPhongMaterial({ color: 0xffffff });
    this.mesh = new THREE.Mesh(geometry, material);
  }
}
export { MyCylinder };
