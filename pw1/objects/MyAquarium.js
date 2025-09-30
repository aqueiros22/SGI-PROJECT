import * as THREE from 'three';
import { MyPolyhedron } from '../geometries/MyPolyhedron.js';

class MyAquarium extends THREE.Object3D {
  constructor() {
    super();

    const tankW = 1.2;   // width (x)
    const tankD = 0.6;   // depth (z)
    const tankH = 0.6;   // height (y)

    // glass box -- very transparent gray
    const glassGeom = new THREE.BoxGeometry(tankW, tankH, tankD);
    const glassMat  = new THREE.MeshPhongMaterial({
      color: 0x888888,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide
    });
    const glass = new THREE.Mesh(glassGeom, glassMat);
    glass.position.y = tankH * 0.5; // bottom at y=0
    this.add(glass);

    const waterMargin = 0.04;                // small space from glass
    const waterH = tankH * 0.70;             // water height - lower than the tank
    const waterGeom = new THREE.BoxGeometry(
      tankW - waterMargin * 2,
      waterH,
      tankD - waterMargin * 2
    );
    const waterMat = new THREE.MeshPhongMaterial({
      color: 0x3aa7ff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide
    });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.position.y = waterH * 0.5 + 0.02;  // small bottom clearance
    this.add(water);

    const fishes = [];
    const makeFish = (hex, pos) => {
      const f = new MyPolyhedron().mesh;
      f.material.color.set(hex);
      f.scale.set(0.08, 0.08, 0.08); // tiny
      f.position.set(pos.x, pos.y, pos.z);
      fishes.push(f);
      this.add(f);
    };

    const wX = (tankW - waterMargin * 2) * 0.45;
    const wZ = (tankD - waterMargin * 2) * 0.45;
    const wYc = water.position.y; // water center Y
    const wY = (waterH * 0.35);    // spread around center

    makeFish(0xff5555, new THREE.Vector3(-wX *0.2, wYc - 0.15, -wZ *0.3)); // red
    makeFish(0x55ff55, new THREE.Vector3( wX * 0.6, wYc - 0.05, -wZ * 0.2)); // green
    makeFish(0x5555ff, new THREE.Vector3(-wX * 0.4, wYc + 0.02,  wZ * 0.4)); // blue
    makeFish(0xffaa00, new THREE.Vector3( wX * 0.3, wYc + 0.02,  wZ * 0.2)); // orange
  }
}

export { MyAquarium };
