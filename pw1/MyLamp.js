import * as THREE from 'three';

class MyLamp extends THREE.Object3D {
    constructor(baseRadius = 0.05, baseHeight = 0.2, shadeRadius = 0.2, shadeHeight = 0.3) {
        super();

        // Base
        const baseGeometry = new THREE.CylinderGeometry(baseRadius, baseRadius, baseHeight, 16);
        const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x555555 });
        const baseMesh = new THREE.Mesh(baseGeometry, baseMaterial);
        baseMesh.position.y = baseHeight / 2;
        this.add(baseMesh);

        // Shade
        const shadeGeometry = new THREE.ConeGeometry(shadeRadius, shadeHeight, 16);
        const shadeMaterial = new THREE.MeshStandardMaterial({ color: 0xffffaa });
        const shadeMesh = new THREE.Mesh(shadeGeometry, shadeMaterial);
        shadeMesh.position.y = baseHeight + shadeHeight / 2;
        this.add(shadeMesh);

        // Bulb
        const bulbGeometry = new THREE.SphereGeometry(0.05, 16, 16);
        const bulbMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffaa });
        const bulbMesh = new THREE.Mesh(bulbGeometry, bulbMaterial);
        bulbMesh.position.y = baseHeight + 0.05;
        this.add(bulbMesh);
    }
}

export { MyLamp };
