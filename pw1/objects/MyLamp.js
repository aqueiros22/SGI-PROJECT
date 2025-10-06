import * as THREE from 'three';

class MyLamp extends THREE.Object3D {
  constructor() {
    super();

    const baseR = 0.20, baseH = 0.08;
    const stemR = 0.06, stemH = 0.44;
    const shadeR = 0.4,  shadeH = 0.36;
    const bulbR = 0.1;

    const metalTex = new THREE.TextureLoader().load('textures/dark_metal.png');
    metalTex.wrapS = metalTex.wrapT = THREE.RepeatWrapping;
    metalTex.repeat.set(1, 1);

    const fabricTex = new THREE.TextureLoader().load('textures/beige_fabric.png');
    fabricTex.wrapS = fabricTex.wrapT = THREE.RepeatWrapping;
    fabricTex.repeat.set(2, 1);

    const baseMat  = new THREE.MeshPhongMaterial({ map: metalTex, color: 0xffffff, shininess: 60, specular: 0x444444 });
    const stemMat  = new THREE.MeshPhongMaterial({ map: metalTex, color: 0xffffff, shininess: 60, specular: 0x444444 });
    const shadeMat = new THREE.MeshPhongMaterial({ map: fabricTex, color: 0xF5F5DC, transparent: true, opacity: 0.95, shininess: 2 });
    const bulbMat  = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x666666, shininess: 100 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(baseR, baseR, baseH, 24), baseMat);
    base.position.y = baseH * 0.5; this.add(base);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(stemR, stemR, stemH, 16), stemMat);
    stem.position.y = baseH + stemH * 0.5; this.add(stem);

    const shade = new THREE.Mesh(new THREE.ConeGeometry(shadeR, shadeH, 24, 1, true), shadeMat);
    shade.position.y = baseH + stemH + shadeH * 0.5 - 0.01; this.add(shade);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(bulbR, 16, 12), bulbMat);
    const bulbY = baseH + stemH + bulbR * 1.1;
    bulb.position.y = bulbY; this.add(bulb);

    // Spotlight originating at the bulb, pointing downward (to table)
    const spot = new THREE.SpotLight(0xffffff, 5, 6, THREE.MathUtils.degToRad(41), 0.35, 1.2);
    spot.position.set(0, bulbY - 0.02, 0);
    // create and attach a local target at lamp base height (y ~ 0), so it points down
    const target = new THREE.Object3D();
    target.position.set(0, 0, -0.448);
    this.add(target);
    spot.target = target;
    // keep reference if needed externally
    this.spotLight = spot;
    this.add(spot);
  }
}

export { MyLamp };
