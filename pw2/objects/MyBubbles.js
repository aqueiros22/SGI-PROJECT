import * as THREE from 'three';

class MyBubbles extends THREE.Object3D {
  constructor() {
    super();
    const mat = new THREE.MeshPhongMaterial({ color: 0xaee9ff, transparent: true, opacity: 0.6 });
    for (let i=0;i<4;i++){
      const r = 0.03 + 0.02*Math.random();
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
      s.position.set( (Math.random()-0.5)*0.2, 0.15 + i*0.12, (Math.random()-0.5)*0.2 );
      this.add(s);
    }
  }
  setPos(x,y,z){ this.position.set(x,y,z); return this; }
}

export { MyBubbles };
