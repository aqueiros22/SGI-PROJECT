import * as THREE from 'three';

class MyTable extends THREE.Object3D {
  constructor() {
    super();

    // top (box)
    const topGeom = new THREE.BoxGeometry(3.0, 0.12, 1.8);
    const topMat  = new THREE.MeshPhongMaterial({ color: 0x8b5a2b });
    const top = new THREE.Mesh(topGeom, topMat);
    top.position.y = 1.0;
    this.add(top);

    // one leg helper
    const makeLeg = (x, z) => {
      const legGeom = new THREE.CylinderGeometry(0.07, 0.07, 1.0, 16);
      // Phong material with strong specular highlights for the legs
      const legMat  = new THREE.MeshPhongMaterial({
        color: 0xffffff,
        specular: 0xffffff,
        emissive: 0x000000,
        shininess: 120
      });
      const leg = new THREE.Mesh(legGeom, legMat);
      leg.position.set(x, 0.5, z);
      return leg;
    };

    const xOff = 3.0 / 2 - 0.14;
    const zOff = 1.8 / 2 - 0.14;

    this.add(makeLeg( xOff,  zOff));
    this.add(makeLeg(-xOff,  zOff));
    this.add(makeLeg( xOff, -zOff));
    this.add(makeLeg(-xOff, -zOff));
  }
}
export { MyTable };
