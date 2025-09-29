import * as THREE from 'three';

class MyChair extends THREE.Object3D {
    constructor(seatWidth = 1.5, seatDepth = 1.5, seatHeight = 0.3, legHeight = 1.2, backHeight = 1.5   , backDepth = 0.2, legRadius = 0.1) {
        super();

        // Seat
        const seatGeometry = new THREE.BoxGeometry(seatWidth, seatHeight, seatDepth);
        const seatMaterial = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const seatMesh = new THREE.Mesh(seatGeometry, seatMaterial);
        seatMesh.position.y = legHeight;
        this.add(seatMesh);

        // Backrest
        const backGeometry = new THREE.BoxGeometry(seatWidth, backHeight, backDepth);
        const backMesh = new THREE.Mesh(backGeometry, seatMaterial);
        backMesh.position.set(0, legHeight + backHeight / 2, -seatDepth / 2 + backDepth / 2);
        this.add(backMesh);

        // Legs
        const legGeometry = new THREE.CylinderGeometry(legRadius, legRadius, legHeight, 16);
        for (let x of [-seatWidth/2 + legRadius, seatWidth/2 - legRadius]) {
            for (let z of [-seatDepth/2 + legRadius, seatDepth/2 - legRadius]) {
                const legMesh = new THREE.Mesh(legGeometry, seatMaterial);
                legMesh.position.set(x, legHeight / 2, z);
                this.add(legMesh);
            }
        }
    }
}

export { MyChair };



