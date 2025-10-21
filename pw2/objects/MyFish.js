import * as THREE from 'three';

class MyFish extends THREE.Object3D {
  constructor(
    body_length = 1.0,
    body_color = 0xffa500,
    fin_size = 0.5,
    fin_color = 0xff4500,
    texture = null
  ) {
    super(); // MyFish is now a parent Object3D container

    this.body_length = body_length;
    this.body_color = body_color;
    this.fin_size = fin_size;
    this.fin_color = fin_color;

    // --- MATERIALS ---
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: body_color,
      flatShading: true,
      map: texture
    });

    const finMaterial = new THREE.MeshStandardMaterial({
      color: fin_color,
      flatShading: true
    });

    //HEAD
    const headVerts = new Float32Array([
        0, 0, 0,      // Nose tip
        -0.5, 0, 0.2, // Head left
        -0.5, 0, -0.2, // Head right
        -0.5, 0.4, 0, // Head top
        -0.5, -0.4, 0, // Head bottom
    ]);
    const headIndices = [
        3, 1, 0,
        0, 1, 4,
        4, 2, 0,
        2, 3, 0,
    ];

    const headGeometry = new THREE.BufferGeometry();
    headGeometry.setAttribute('position', new THREE.BufferAttribute(headVerts, 3));
    headGeometry.setIndex(headIndices);
    headGeometry.computeVertexNormals();

    const headMesh = new THREE.Mesh(headGeometry, bodyMaterial);
    headMesh.position.set(0, 0, 0);
    this.add(headMesh);

    //BODY
    const bodyVerts = new Float32Array([
       -1.5*body_length, 0, 0,              // Tail tip
        -0.5, 0.4, 0,            // Upper mid
        -0.5, -0.4, 0,           // Lower mid
        -0.5, 0, 0.2,               // Upper front
        -0.5, 0, -0.2               // Lower front
    ]);
    const bodyIndices = [
      0,2,3,
      0,1,4,
      0,4,2,
      0,3,1,
    ];

    const bodyGeometry = new THREE.BufferGeometry();
    bodyGeometry.setAttribute('position', new THREE.BufferAttribute(bodyVerts, 3));
    bodyGeometry.setIndex(bodyIndices);
    bodyGeometry.computeVertexNormals();

    const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
    bodyMesh.position.set(0, 0, 0);
    this.add(bodyMesh);

    //TAIL
    const tailVerts = new Float32Array([
      -1.5*body_length, 0, 0,              // Tail tip
      (-1.5*body_length)-0.3, 0, 0,
      (-1.5*body_length)-0.5, 0.4, 0,
      (-1.5*body_length)-0.5, -0.4, 0,
    ]);
    const tailIndices = [
      0,2,1,
      0,1,2,
      0,3,1,
      0,1,3,
    ];

    const tailGeometry = new THREE.BufferGeometry();
    tailGeometry.setAttribute('position', new THREE.BufferAttribute(tailVerts, 3));
    tailGeometry.setIndex(tailIndices);
    tailGeometry.computeVertexNormals();

    const tailMesh = new THREE.Mesh(tailGeometry, finMaterial);
    tailMesh.position.set(0,0,0);
    this.add(tailMesh);

    //DORSAL FIN
    const dorsalVerts = new Float32Array([
      -0.6, 0.3, 0,              
      -0.8, 0.2, 0,
      -0.9, 0.5, 0,
    ]);
    const dorsalIndices = [
      0,1,2,
      0,2,1
    ];
    const dorsalGeometry = new THREE.BufferGeometry();
    dorsalGeometry.setAttribute('position', new THREE.BufferAttribute(dorsalVerts, 3));
    dorsalGeometry.setIndex(dorsalIndices);
    dorsalGeometry.computeVertexNormals();
    const dorsalMesh = new THREE.Mesh(dorsalGeometry, finMaterial);
    dorsalMesh.position.set(0,0,0);
    this.add(dorsalMesh);

    //LEFT BELLY FIN
        const leftFinVerts = new Float32Array([
      -0.6, -0.2, 0.0,              
      -0.8, -0.1, 0.0,
      -0.9, -0.4, 0.2,
    ]);
    const leftFinIndices = [
      0,1,2,
      0,2,1
    ];
    const leftFinGeometry = new THREE.BufferGeometry();
    leftFinGeometry.setAttribute('position', new THREE.BufferAttribute(leftFinVerts, 3));
    leftFinGeometry.setIndex(leftFinIndices);
    leftFinGeometry.computeVertexNormals();
    const leftFinMesh = new THREE.Mesh(leftFinGeometry, finMaterial);
    dorsalMesh.position.set(0,0,0);
    this.add(leftFinMesh);

    //RIGHT BELLY FIN
    const rightFinVerts = new Float32Array([
      -0.6, -0.2, 0.0,              
      -0.8, -0.1, 0.0,
      -0.9, -0.4, -0.2,
    ]);
    const rightFinIndices = [
      0,2,1,
      0,1,2
    ];
    const rightFinGeometry = new THREE.BufferGeometry();
    rightFinGeometry.setAttribute('position', new THREE.BufferAttribute(rightFinVerts, 3));
    rightFinGeometry.setIndex(rightFinIndices);
    rightFinGeometry.computeVertexNormals();
    const rightFinMesh = new THREE.Mesh(rightFinGeometry, finMaterial);
    dorsalMesh.position.set(0,0,0);
    this.add(rightFinMesh);

    this.head = headMesh;
    this.body = bodyMesh;
    this.tail = tailMesh;
    this.dorsal = dorsalMesh;
    this.leftFin = leftFinMesh;
    this.rightFin = rightFinMesh;
  }
}

export { MyFish };
