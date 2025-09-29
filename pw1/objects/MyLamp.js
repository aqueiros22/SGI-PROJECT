import * as THREE from 'three';

class MyLamp extends THREE.Object3D {
  constructor() {
    super();

    // sizes
    const baseR = 0.10, baseH = 0.04;
    const stemR = 0.03, stemH = 0.22;
    const shadeR = 0.2, shadeH = 0.18;
    const bulbR = 0.05;

    // materials
    const baseMat  = new THREE.MeshPhongMaterial({ color: 0x444444 });
    const stemMat  = new THREE.MeshPhongMaterial({ color: 0x666666 });
    const shadeMat = new THREE.MeshPhongMaterial({ color: 0xffcc66 }); 
    const bulbMat  = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x555555, shininess: 80 });

    // base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(baseR, baseR, baseH, 24), baseMat);
    base.position.y = baseH * 0.5;
    this.add(base);

    // stem
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(stemR, stemR, stemH, 16), stemMat);
    stem.position.y = baseH + stemH * 0.5;
    this.add(stem);

    // shade - the cone is open on the bottom
    const shade = new THREE.Mesh(new THREE.ConeGeometry(shadeR, shadeH, 24, 1, true), shadeMat);
    shade.position.y = baseH + stemH + shadeH * 0.5 - 0.01; 
    this.add(shade);

    // bulb inside the shade
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(bulbR, 16, 12), bulbMat);
    bulb.position.y = baseH + stemH + bulbR * 1.1;
    this.add(bulb);
  }
}

export { MyLamp };