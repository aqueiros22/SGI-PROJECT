import * as THREE from 'three';

class MyCrystalTerrarium extends THREE.Object3D {
  constructor(options = {}) {
    super();
    const s = options.scale ?? 1;

    // Base (madeira ou metal)
    const baseGeom = new THREE.CylinderGeometry(0.12*s, 0.14*s, 0.06*s, 32);
    const baseMat  = new THREE.MeshPhongMaterial({ color: 0x7b5a3a, shininess: 40 });
    const base = new THREE.Mesh(baseGeom, baseMat);
    base.position.y = 0.03*s;
    this.add(base);

    // Aro da base
    const rimGeom = new THREE.TorusGeometry(0.12*s, 0.01*s, 12, 64);
    const rimMat  = new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.6, roughness: 0.35 });
    const rim = new THREE.Mesh(rimGeom, rimMat);
    rim.rotation.x = Math.PI/2;
    rim.position.y = 0.06*s;
    this.add(rim);

    // Cúpula de vidro (hemisfério)
    const domeGeom = new THREE.SphereGeometry(0.12*s, 32, 20, 0, Math.PI*2, 0, Math.PI/2);
    const domeMat  = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.95,
      thickness: 0.01*s,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 0.6,
      transparent: true
    });
    const dome = new THREE.Mesh(domeGeom, domeMat);
    dome.position.y = 0.06*s;
    this.add(dome);

    // “Cristal” poliedro (requisito)
    const crystalGeom = new THREE.IcosahedronGeometry(0.07*s, 0);
    const crystalMat  = new THREE.MeshStandardMaterial({
      color: 0xff6fb3,
      metalness: 0.25,
      roughness: 0.35
    });
    const crystal = new THREE.Mesh(crystalGeom, crystalMat);
    crystal.position.y = 0.11*s;
    crystal.rotation.set(0.3, 0.6, 0.1);
    this.add(crystal);
    this.crystal = crystal;

    // Pedrinhas internas (opcional)
    const pebbleGeom = new THREE.SphereGeometry(0.012*s, 12, 10);
    const pebbleMat  = new THREE.MeshPhongMaterial({ color: 0xd0d0d0, shininess: 20 });
    for (let i=0;i<6;i++){
      const m = new THREE.Mesh(pebbleGeom, pebbleMat);
      const a = (i/6)*Math.PI*2;
      const r = 0.07*s;
      m.position.set(Math.cos(a)*r, 0.065*s, Math.sin(a)*r);
      this.add(m);
    }

    // Animação suave do cristal (opcional)
    this.update = (dt)=>{ this.crystal.rotation.y += 0.6*dt; };
  }
}

export { MyCrystalTerrarium };