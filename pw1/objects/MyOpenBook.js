import * as THREE from 'three';

class MyOpenBook extends THREE.Object3D {
  constructor() {
    super();

    const W = 0.90, D = 0.60;
    const Tcover = 0.028, Tpages = 0.034, EPS = 0.002;
    const spineW = 0.02, halfW = (W - spineW) / 2;

    // textures
    const coverTex = new THREE.TextureLoader().load('textures/leather.png');
    coverTex.wrapS = coverTex.wrapT = THREE.RepeatWrapping;
    coverTex.repeat.set(2, 1);

    const paperTex = new THREE.TextureLoader().load('textures/paper.png');
    paperTex.wrapS = paperTex.wrapT = THREE.RepeatWrapping;
    paperTex.repeat.set(1, 1);

    const coverMat = new THREE.MeshPhongMaterial({ map: coverTex, color: 0x501b00, shininess: 12 });
    const pageMat  = new THREE.MeshPhongMaterial({ map: paperTex, color: 0xffffff, shininess: 5 });
    const spineMat = new THREE.MeshPhongMaterial({ map: coverTex, color: 0x501000, shininess: 12 });

    const makeBox = (w, h, d, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.y = h * 0.5;
      return m;
    };

    const spine = makeBox(spineW, Tcover, D, spineMat);
    this.add(spine);

    const leftCover = makeBox(halfW, Tcover, D, coverMat);
    leftCover.position.x = -spineW/2 - halfW/2; this.add(leftCover);

    const leftPages = makeBox(halfW*0.92, Tpages, D*0.96, pageMat);
    leftPages.position.set(-spineW/2 - halfW/2, Tcover + Tpages/2 + EPS, 0);
    this.add(leftPages);

    const rightCover = makeBox(halfW, Tcover, D, coverMat);
    rightCover.position.x = spineW/2 + halfW/2; this.add(rightCover);

    const rightPages = makeBox(halfW*0.92, Tpages, D*0.96, pageMat);
    rightPages.position.set(spineW/2 + halfW/2, Tcover + Tpages/2 + EPS, 0);
    this.add(rightPages);

    leftPages.rotation.y  =  THREE.MathUtils.degToRad(2.0);
    rightPages.rotation.y = -THREE.MathUtils.degToRad(2.0);
  }
}

export { MyOpenBook };
