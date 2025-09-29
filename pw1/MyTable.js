import * as THREE from 'three';
import { MyApp } from './MyApp.js';

class MyTable extends THREE.Object3D {

    constructor(app, width, depth, height, thickness, legRadius) {
        super();
        this.app = app;
        this.type = 'Group';
        this.width = width || 5;
        this.depth = depth || 3;
        this.height = height || 2;
        this.thickness = thickness || 0.2;
        this.legRadius = legRadius || 0.1;

        // Tampo da mesa
        const tabletopGeometry = new THREE.BoxGeometry(width, thickness, depth);
        const tabletopMaterial = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
        const tabletopMesh = new THREE.Mesh(tabletopGeometry, tabletopMaterial);
        tabletopMesh.position.set(0, height, 0);
        this.add(tabletopMesh);

        //Pernas da mesa
        const legHeight = height;
        const legGeometry = new THREE.CylinderGeometry(legRadius, legRadius, legHeight, 16);
        const legMaterial = new THREE.MeshStandardMaterial({ color: 0x654321 });

        // posições das pernas nos cantos
        const xOffset = width / 2 - legRadius * 2;
        const zOffset = depth / 2 - legRadius * 2;
        const legPositions = [
        [ xOffset, legHeight / 2,  zOffset],  // frente direita
        [-xOffset, legHeight / 2,  zOffset],  // frente esquerda
        [ xOffset, legHeight / 2, -zOffset],  // trás direita
        [-xOffset, legHeight / 2, -zOffset]   // trás esquerda
        ];

        for (let pos of legPositions) {
        const [x, y, z] = pos;
        const legMesh = new THREE.Mesh(legGeometry, legMaterial);
        legMesh.position.set(x, y, z);
        this.add(legMesh); 
        }
    }
}

export { MyTable };