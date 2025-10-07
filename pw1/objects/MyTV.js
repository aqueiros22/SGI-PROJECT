import * as THREE from 'three';

class MyTV extends THREE.Object3D {
  constructor(options = {}) {
    super();

    const width  = options.width  ?? 3.2;
    const height = options.height ?? 1.8;
    const depth  = options.depth  ?? 0.06;
    const bezel  = options.bezel  ?? 0.06;

    const screenColor   = options.screenColor   ?? 0x111111;
    const emissiveColor = options.emissiveColor ?? 0x224466;
    const on = options.on ?? true;

    // Main body
    const bodyGeom = new THREE.BoxGeometry(width, height, depth);
    const bodyMat = new THREE.MeshPhongMaterial({ color: 0x0b0b0b, specular: 0x222222, shininess: 30 });
    const body = new THREE.Mesh(bodyGeom, bodyMat);
    this.add(body);

    const frameDepth = 0.005;
    const margin = Math.max(0.005, bezel * 0.3);
    const frontW = Math.max(0.02, width - 2 * margin);
    const frontH = Math.max(0.02, height - 2 * margin);
    const chinH = Math.min(0.12, frontH * 0.12);
    // visible screen area (above chin)
    const screenW = frontW;
    const screenH = Math.max(0.02, frontH - chinH);

    // positions for screen/chin along Y
    const yTop = height / 2 - margin;
    const yBottomFront = -height / 2 + margin;
    const yChinCenter = yBottomFront + chinH / 2;
    const yScreenCenter = (yTop + (yBottomFront + chinH)) / 2;

    // Screen plane slightly in front of the body front face
    const screenGeom = new THREE.PlaneGeometry(screenW, screenH);
    const screenMat = new THREE.MeshPhongMaterial({
      color: screenColor,
      emissive: on ? emissiveColor : 0x000000,
      specular: 0x222222,
      shininess: 70,
    });
    const screen = new THREE.Mesh(screenGeom, screenMat);
    // recess slightly behind front and centered above chin
    screen.position.set(0, yScreenCenter, depth / 2 + frameDepth/2);
    this.add(screen);
    this.screenMesh = screen;

    const contentGeom = new THREE.PlaneGeometry(screenW, screenH);
    const placeholderTex = new THREE.TextureLoader().load('textures/ocean.jpg');
    const contentMat = new THREE.MeshPhongMaterial({ map: placeholderTex });
    const content = new THREE.Mesh(contentGeom, contentMat);
    // add as child of screen so it follows the same transform
    screen.add(content);
    content.position.set(0, 0, 0.0003);
    this.contentMesh = content;

    // Power LED
    const ledGeom = new THREE.SphereGeometry(0.012, 10, 10);
    const ledMat = new THREE.MeshPhongMaterial({ color: on ? 0x22ee44 : 0x440000, emissive: on ? 0x22ee44 : 0x000000, shininess: 80 });
    const led = new THREE.Mesh(ledGeom, ledMat);
    this.add(led);
    led.position.set(0, yChinCenter - (chinH/2) + 0.02, depth / 2 + frameDepth + 0.001);
    this.powerLed = led;

    // Back ventilation grills (thin slits)
    const grillMat = new THREE.MeshPhongMaterial({ color: 0x141414, shininess: 10 });
    const slitW = width * 0.8;
    const slitH = 0.01;
    const slitD = 0.004;
    for (let i = 0; i < 6; i++) {
      const slitGeom = new THREE.BoxGeometry(slitW, slitH, slitD);
      const slit = new THREE.Mesh(slitGeom, grillMat);
      slit.position.set(0, height/2 - 0.15 - i * 0.05, -depth/2 - slitD/2);
      this.add(slit);
    }

    // VESA mount screw heads (back)
    const vesaMat = new THREE.MeshPhongMaterial({ color: 0x2a2a2a, shininess: 40 });
    const screwGeom = new THREE.CylinderGeometry(0.012, 0.012, 0.006, 16);
    const vesaX = Math.min(0.35, (width/2) - 0.12);
    const vesaY = Math.min(0.25, (height/2) - 0.12);
    const screwPositions = [
      [-vesaX,  vesaY], [vesaX,  vesaY],
      [-vesaX, -vesaY], [vesaX, -vesaY],
    ];
    screwPositions.forEach(([x,y]) => {
      const s = new THREE.Mesh(screwGeom, vesaMat);
      s.rotation.x = Math.PI / 2;
      s.position.set(x, y, -depth/2 - 0.004);
      this.add(s);
    });

    const wallPlateGeom = new THREE.BoxGeometry(width * 0.5, 0.12, 0.02);
    const wallPlateMat = new THREE.MeshPhongMaterial({ color: 0x2c2c2c, shininess: 20 });
    const wallPlate = new THREE.Mesh(wallPlateGeom, wallPlateMat);
    wallPlate.position.set(0, 0, -depth/2 - 0.05);
    this.add(wallPlate);

    // Power cable
    const p0 = new THREE.Vector3(0, -height/2 + 0.1, -depth/2 - 0.006);
    const p1 = new THREE.Vector3(0.02, -height/2 - 0.3, -depth/2 - 0.02);
    const p2 = new THREE.Vector3(0.05, -height/2 - 0.8, -depth/2 - 0.02);
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    const tubeGeom = new THREE.TubeGeometry(curve, 12, 0.006, 6, false);
    const tubeMat = new THREE.MeshPhongMaterial({ color: 0x111111, shininess: 5 });
    const cable = new THREE.Mesh(tubeGeom, tubeMat);
    this.add(cable);

    this.rotation.x = THREE.MathUtils.degToRad(-0.5);

  }
}

export { MyTV };
