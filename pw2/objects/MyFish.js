import * as THREE from 'three';

class MyFish extends THREE.Object3D {
  constructor(options = {}) {
    super();

    const bodyLength = options.bodyLength ?? 0.45;
    const bodyHeight = options.bodyHeight ?? 0.18;
    const bodyWidth  = options.bodyWidth  ?? 0.14;

    // materials
    const bodyTexture = new THREE.TextureLoader().load('textures/fish.png');
    const bodyMaterial = new THREE.MeshPhongMaterial({
      color: options.bodyColor ?? 0x66b5ff,
      map: bodyTexture,
      shininess: 40,
    });
    const eyeMaterial = new THREE.MeshPhongMaterial({ color: 0x111111 });

    // body
    const bodyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 32, 24),
      bodyMaterial
    );
    bodyMesh.scale.set(bodyLength, bodyHeight, bodyWidth);
    this.add(bodyMesh);

    // tail
    const tailMesh = new THREE.Mesh(
      new THREE.ConeGeometry(1, 2, 32),
      bodyMaterial
    );
    tailMesh.scale.set(0.35 * bodyLength, 0.35 * bodyHeight, 0.1 * bodyWidth);
    tailMesh.rotation.z = -Math.PI / 2;
    tailMesh.position.set(-bodyLength * 0.55, 0, 0);
    this.add(tailMesh);

    // dorsal fin (top)
    const dorsalFinMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 1, 32),
      bodyMaterial
    );
    dorsalFinMesh.scale.set(0.25 * bodyLength, 0.3 * bodyHeight, 0.05 * bodyWidth);
    dorsalFinMesh.rotation.z = Math.PI + 0.6;
    dorsalFinMesh.position.set(-bodyLength * 0.05, bodyHeight * 0.6, 0);
    this.add(dorsalFinMesh);

    // anal fin (bottom rear)
    const analFinMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 1, 32),
      bodyMaterial
    );
    analFinMesh.scale.set(0.25 * bodyLength, 0.3 * bodyHeight, 0.1 * bodyWidth);
    analFinMesh.rotation.z = Math.PI - 0.5;
    analFinMesh.position.set(-bodyLength * 0.1, -bodyHeight * 0.5, 0);
    this.add(analFinMesh);

    // pectoral fins (left/right, mirrored on Z)
    const pectoralFinGeometry = new THREE.ConeGeometry(0.4, 1, 32);
    const pectoralFinScale = {
      x: 0.25 * bodyLength,
      y: 0.25 * bodyHeight,
      z: 0.05 * bodyWidth,
    };
    const baseRotationX = -Math.PI / 2.5;
    const baseRotationY = 0.4;
    const baseRotationZ = 2.6;
    const pectoralFinBasePosition = {
      x: bodyLength * 0.1,
      y: -bodyHeight * 0.1,
      z: bodyWidth * 0.5,
    };

    const createPectoralFin = (zSign) => {
      const finMesh = new THREE.Mesh(pectoralFinGeometry, bodyMaterial);
      finMesh.scale.set(
        pectoralFinScale.x,
        pectoralFinScale.y,
        pectoralFinScale.z
      );
      finMesh.rotation.set(-zSign * baseRotationX, zSign * baseRotationY, baseRotationZ);
      finMesh.position.set(
        pectoralFinBasePosition.x,
        pectoralFinBasePosition.y,
        zSign * pectoralFinBasePosition.z
      );
      return finMesh;
    };

    const leftPectoralFinMesh = createPectoralFin(+1);  // +Z
    const rightPectoralFinMesh = createPectoralFin(-1); // -Z
    this.add(leftPectoralFinMesh, rightPectoralFinMesh);

    // eyes
    const eyeRadius = Math.min(bodyHeight, bodyWidth) * 0.10;

    const leftEyeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(eyeRadius, 12, 10),
      eyeMaterial
    );
    leftEyeMesh.position.set(bodyLength * 0.32, bodyHeight * 0.1, bodyWidth * 0.3);

    const rightEyeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(eyeRadius, 12, 10),
      eyeMaterial
    );
    rightEyeMesh.position.set(bodyLength * 0.32, bodyHeight * 0.1, -bodyWidth * 0.3);

    this.add(leftEyeMesh, rightEyeMesh);
  }
}

export { MyFish };
