import * as THREE from 'three';

class MyVase extends THREE.Object3D {
  /**
   * Create a decorative vase with procedural flowers
   * @param {Object} options
   * @param {number} options.flowers number of flowers to generate (default 6)
   */
  constructor() {
    super();
    this.createVase();
   
  }


 

  createVase() {
    // simple vase made from stacked cylinders
    let vaseTexture = new THREE.TextureLoader().load('textures/vase.jpeg');
    vaseTexture.wrapS = THREE.RepeatWrapping;
    vaseTexture.wrapT = THREE.RepeatWrapping;
    vaseTexture.repeat.set(1, 1);
    const baseMat = new THREE.MeshPhongMaterial({ map: vaseTexture, shininess: 30 });

    const bodyGeom = new THREE.CylinderGeometry(0.28, 0.18, 0.9, 32);
    const body = new THREE.Mesh(bodyGeom, baseMat);
    body.position.y = 0.45;
    this.add(body);

    const neckGeom = new THREE.CylinderGeometry(0.16, 0.22, 0.25, 24);
    const neck = new THREE.Mesh(neckGeom, baseMat);
    neck.position.y = 0.95; // sits above body
    this.add(neck);

    let soilTexture = new THREE.TextureLoader().load('textures/soil.jpeg');
    soilTexture.wrapS = THREE.RepeatWrapping;
    soilTexture.wrapT = THREE.RepeatWrapping;
    soilTexture.repeat.set(1, 1);
    const soilGeom = new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24);
    const soilMat  = new THREE.MeshPhongMaterial({ map: soilTexture });
    const soil = new THREE.Mesh(soilGeom, soilMat);
    soil.position.y = 1.09;
    this.add(soil);

    // rim
    const rimGeom = new THREE.TorusGeometry(0.17, 0.02, 8, 32);
    const rim = new THREE.Mesh(rimGeom, baseMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.075;
    this.add(rim);

 
  }

  
}

export { MyVase };
