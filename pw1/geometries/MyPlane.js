import * as THREE from 'three';

class MyPlane {
  constructor() {
    const geometry = new THREE.PlaneGeometry(10, 10); // width, height
    const material = new THREE.MeshPhongMaterial({ color: 0x777777 });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.rotation.x = -Math.PI / 2; // floor by default, then i can rotate it to be a wall 
  }
}
export { MyPlane };
