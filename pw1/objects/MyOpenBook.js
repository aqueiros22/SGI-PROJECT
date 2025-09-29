import * as THREE from 'three';

class MyOpenBook extends THREE.Object3D {
  constructor() {
    super();

  
    const W = 0.90; // total width (x)
    const D = 0.60;  // depth (z)

    // thicknesses
    const Tcover = 0.028;     // thinner covers
    const Tpages = 0.034;     // pages a bit thicker
    const EPS    = 0.002;     // lift pages to avoid z-fighting
    const spineW = 0.02;
    const halfW  = (W - spineW) / 2;

    // materials
    const coverMat = new THREE.MeshPhongMaterial({ color: 0x2e2e2e, shininess: 25 });
    const pageMat  = new THREE.MeshPhongMaterial({ color: 0xf6f1e3, specular: 0x222222, shininess: 10 });
    const spineMat = new THREE.MeshPhongMaterial({ color: 0x3b3b3b });

    // helper
    const makeBox = (w, h, d, mat) => {
      const g = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(g, mat);
      m.position.y = h * 0.5; // sit on table
      return m;
    };

    // spine (rests on table)
    const spine = makeBox(spineW, Tcover, D, spineMat);
    this.add(spine);

    // LEFT half 
    // covers under, pages above with a small space between them
    const leftCover = makeBox(halfW, Tcover, D, coverMat);
    leftCover.position.x = -spineW/2 - halfW/2;
    this.add(leftCover);

    const leftPages = makeBox(halfW * 0.92, Tpages, D * 0.96, pageMat);
    leftPages.position.set(
      -spineW/2 - halfW/2,
      Tcover + Tpages/2 + EPS, // lift above cover
      0
    );
    this.add(leftPages);

    // RIGHT half
    const rightCover = makeBox(halfW, Tcover, D, coverMat);
    rightCover.position.x = spineW/2 + halfW/2;
    this.add(rightCover);

    const rightPages = makeBox(halfW * 0.92, Tpages, D * 0.96, pageMat);
    rightPages.position.set(
      spineW/2 + halfW/2,
      Tcover + Tpages/2 + EPS,
      0
    );
    this.add(rightPages);

    // rotation -- fica mais realista
    leftPages.rotation.y  =  THREE.MathUtils.degToRad(2.0);
    rightPages.rotation.y = -THREE.MathUtils.degToRad(2.0);
  }
}

export { MyOpenBook };
