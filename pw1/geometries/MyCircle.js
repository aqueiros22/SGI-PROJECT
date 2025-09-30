import * as THREE from 'three';

class MyCircle {
  constructor() {
    const geometry = new THREE.CircleGeometry(1, 32); // radius, segments 
    const material = new THREE.MeshPhongMaterial({ color: 0x88aaff });
    this.mesh = new THREE.Mesh(geometry, material);
  }
}
export { MyCircle };
