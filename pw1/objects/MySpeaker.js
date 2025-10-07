import * as THREE from 'three';

class MySpeaker extends THREE.Object3D {
  constructor(options = {}) {
    super();
    const height = options.height ?? 1.2;
    const width = options.width ?? 0.28;
    const depth = options.depth ?? 0.28;
    const colorCabinet = options.colorCabinet ?? 0x111111;
    const colorDriver = options.colorDriver ?? 0x222222;
    const colorTrim = options.colorTrim ?? 0x666666;
    const includePolyAccent = options.includePolyAccent ?? false;

  
    const loader = new THREE.TextureLoader();

    const speakerTex = loader.load('./textures/speaker.jpg');
    speakerTex.wrapS = speakerTex.wrapT = THREE.RepeatWrapping;
    speakerTex.repeat.set(1, 1);

    const clothTex = loader.load('./textures/pano.jpg');
    clothTex.wrapS = clothTex.wrapT = THREE.RepeatWrapping;
    // aumentar repetição para o padrão do pano em superfícies maiores
    clothTex.repeat.set(2, 2);

    const trimTex = loader.load('./textures/metal.jpg');
    trimTex.wrapS = trimTex.wrapT = THREE.RepeatWrapping;
    trimTex.repeat.set(1, 1);

    // materiais usando texturas
    const cabMat = new THREE.MeshPhongMaterial({
      map: speakerTex,
      color: colorCabinet,
      specular: 0x222222,
      shininess: 30
    });

    const trimMat = new THREE.MeshPhongMaterial({
      map: trimTex,
      color: colorTrim,
      specular: 0xaaaaaa,
      shininess: 80
    });

    const grilleMat = new THREE.MeshPhongMaterial({
      map: clothTex,
      color: 0xffffff,
      specular: 0x111111,
      shininess: 10
    });

    // Cabinet (tall box)
    const cabinetGeom = new THREE.BoxGeometry(width, height, depth);
    const cabinet = new THREE.Mesh(cabinetGeom, cabMat);
    cabinet.position.y = height / 2;
    this.add(cabinet);

    const grilleGeom = new THREE.PlaneGeometry(width * 0.92, height * 0.9);
    const grille = new THREE.Mesh(grilleGeom, grilleMat);
    grille.position.set(0, height / 2, depth / 2 + 0.03);
    this.add(grille);


    const ballMat = new THREE.MeshPhongMaterial({
      map: clothTex,           
      color: colorDriver,
      specular: 0x111111,
      shininess: 8
    });
    const ballRadii = [
      Math.min(width, depth) * 0.18,
      Math.min(width, depth) * 0.18, 
      Math.min(width, depth) * 0.18 
    ];
    const ballYs = [
      height * 0.78,
      height * 0.54,
      height * 0.30
    ];
    const ballZ = depth / 2 + 0.04; 
    for (let i = 0; i < 3; i++) {
      const geom = new THREE.CircleGeometry(ballRadii[i], 32, 16);
      const ball = new THREE.Mesh(geom, ballMat);
      ball.position.set(0, ballYs[i], ballZ);
      ball.scale.set(2,2,2);
      this.add(ball);
    }

    // Bottom plinth
    const plinthH = 0.06;
    const plinthGeom = new THREE.BoxGeometry(width * 1.06, plinthH, depth * 1.06);
    const plinth = new THREE.Mesh(plinthGeom, trimMat);
    plinth.position.set(0, plinthH / 2, 0);
    this.add(plinth);


    if (includePolyAccent) {
      const polyGeom = new THREE.IcosahedronGeometry(Math.min(width, depth) * 0.18, 0);
      const polyMat = new THREE.MeshPhongMaterial({ color: 0xffcc88, specular: 0xffffff, shininess: 100 });
      const poly = new THREE.Mesh(polyGeom, polyMat);
      poly.rotation.y = Math.PI / 6;
      poly.position.set(0, height + 0.08, 0);
      this.add(poly);
      this._poly = poly;
    }

    this._height = height;
  }
}

export { MySpeaker };
