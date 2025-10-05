import * as THREE from 'three';
import { MyFish } from './MyFish.js';

class MyAquarium extends THREE.Object3D {
  constructor() {
    super();

    // Tank dimensions
    const tankWidth = 1.2;
    const tankDepth = 0.6;
    const tankHeight = 0.6;

    const textureLoader = new THREE.TextureLoader();

    const metalTexture = textureLoader.load('textures/dark_metal.png');
    metalTexture.wrapS = metalTexture.wrapT = THREE.RepeatWrapping;
    metalTexture.repeat.set(2, 1);

    const sandTexture = textureLoader.load('textures/sand.png');
    sandTexture.wrapS = sandTexture.wrapT = THREE.RepeatWrapping;
    sandTexture.repeat.set(1, 1);

    // Glass tank
    const glassMesh = new THREE.Mesh(
      new THREE.BoxGeometry(tankWidth, tankHeight, tankDepth),
      new THREE.MeshPhongMaterial({
        color: 0x99aabb,
        transparent: true,
        opacity: 0.15,
        shininess: 100,
        side: THREE.DoubleSide,
      })
    );
    glassMesh.position.y = tankHeight * 0.5;
    this.add(glassMesh);

    // Top metal rim
    const rimThickness = 0.02;
    const rimHeightY = tankHeight - rimThickness / 2;
    const rimMaterial = new THREE.MeshPhongMaterial({
      map: metalTexture,
      color: 0xffffff,
      shininess: 80,
    });

    const rimFrontMesh = new THREE.Mesh(
      new THREE.BoxGeometry(tankWidth, rimThickness, rimThickness),
      rimMaterial
    );
    rimFrontMesh.position.set(0, rimHeightY, tankDepth / 2 - rimThickness / 2);

    const rimBackMesh = new THREE.Mesh(
      new THREE.BoxGeometry(tankWidth, rimThickness, rimThickness),
      rimMaterial
    );
    rimBackMesh.position.set(0, rimHeightY, -tankDepth / 2 + rimThickness / 2);

    const rimLeftMesh = new THREE.Mesh(
      new THREE.BoxGeometry(rimThickness, rimThickness, tankDepth),
      rimMaterial
    );
    rimLeftMesh.position.set(-tankWidth / 2 + rimThickness / 2, rimHeightY, 0);

    const rimRightMesh = new THREE.Mesh(
      new THREE.BoxGeometry(rimThickness, rimThickness, tankDepth),
      rimMaterial
    );
    rimRightMesh.position.set(tankWidth / 2 - rimThickness / 2, rimHeightY, 0);

    this.add(rimFrontMesh, rimBackMesh, rimLeftMesh, rimRightMesh);

    // Sand bed
    const interiorMargin = 0.04;
    const sandHeight = 0.06;

    const sandMesh = new THREE.Mesh(
      new THREE.BoxGeometry(
        tankWidth - 2 * interiorMargin,
        sandHeight,
        tankDepth - 2 * interiorMargin
      ),
      new THREE.MeshPhongMaterial({
        color: 0xE6D8B6,
        map: sandTexture,
        shininess: 5,
      })
    );
    sandMesh.position.y = sandHeight * 0.5 + 0.01;
    this.add(sandMesh);

    // Water volume
    const waterHeight = tankHeight * 0.7;

    const waterMesh = new THREE.Mesh(
      new THREE.BoxGeometry(
        tankWidth - 2 * interiorMargin,
        waterHeight,
        tankDepth - 2 * interiorMargin
      ),
      new THREE.MeshPhongMaterial({
        color: 0x3aa7ff,
        transparent: true,
        opacity: 0.45,
        shininess: 30,
        side: THREE.DoubleSide,
      })
    );
    waterMesh.position.y = sandHeight + waterHeight * 0.5 + 0.02;
    this.add(waterMesh);

    //  scaled to 1/5 of the base fish dimensions
    const waterCenterY = waterMesh.position.y;
    const swimHalfRangeX =
      (tankWidth - 2 * interiorMargin) * 0.5 * 0.9; // inner margin to avoid walls
    const swimHalfRangeZ =
      (tankDepth - 2 * interiorMargin) * 0.5 * 0.9;
    const swimHalfRangeY = (waterHeight * 0.5) * 0.7;

    const fishScaleFactor = 0.2; // 1/5
    const fishBaseDimensions = {
      bodyLength: 0.45 * fishScaleFactor,
      bodyHeight: 0.18 * fishScaleFactor,
      bodyWidth: 0.14 * fishScaleFactor,
    };

    const fishColors = [
      0x5cc0ff,
      0xff6b6b,
      0x58e38c,
      0xffb347,
      0x9b59b6,
      0xffdd55,
      0x66e0d0,
    ];

    // [normX, normY, normZ, headingRadians]
    const fishPlacementPresets = [
      [-0.6, 0.10, -0.2, 0.2],
      [0.45, -0.05, 0.15, 0.8],
      [-0.15, 0.07, 0.25, -0.5],
      [0.15, 0.02, -0.35, -1.1],
      [0.55, 0.0, 0.3, 1.6],
      [-0.4, -0.08, -0.3, 0.9],
      [0.05, 0.04, 0.05, -0.3],
    ];

    for (let i = 0; i < 7; i++) {
      const fish = new MyFish({
        bodyLength: fishBaseDimensions.bodyLength,
        bodyHeight: fishBaseDimensions.bodyHeight,
        bodyWidth: fishBaseDimensions.bodyWidth,
        bodyColor: fishColors[i],
      });

      const [normX, normY, normZ, headingRadians] = fishPlacementPresets[i];
      fish.position.set(
        normX * swimHalfRangeX,
        waterCenterY + normY * swimHalfRangeY,
        normZ * swimHalfRangeZ
      );
      fish.rotation.y = headingRadians;
      this.add(fish);
    }
  }
}

export { MyAquarium };
