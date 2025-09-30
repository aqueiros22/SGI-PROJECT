import * as THREE from 'three';

class MyPolyhedron {
  constructor() {
    const verts = [
      1,  1,  1,
     -1, -1,  1,
     -1,  1, -1,
      1, -1, -1,
    ];
    const indices = [ 
      2, 1, 0, 
      0, 3, 2,
      1, 3, 0, 
      2, 3, 1 ]; 
    const geometry = new THREE.PolyhedronGeometry(verts, indices, 1, 0);
    const material = new THREE.MeshPhongMaterial({ color: 0xdddd22 });
    this.mesh = new THREE.Mesh(geometry, material);
  }
}
export { MyPolyhedron };
