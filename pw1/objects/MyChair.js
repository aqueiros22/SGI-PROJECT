import * as THREE from 'three';

class MyChair extends THREE.Object3D {
    constructor(
        seatWidth = 0.7,
        seatDepth = 0.7,
        seatHeight = 0.08,
        legHeight = 0.62,
        backHeight = 0.6,
        backDepth = 0.04,
        legRadius = 0.022
    ) {
        super();

        // Base materials (overridden by scene textures via geometry type)
        const fabricMat = new THREE.MeshPhongMaterial({ color: 0x2f2f2f, shininess: 25 });
        const metalMat = new THREE.MeshPhongMaterial({ color: 0xbfc3c7, shininess: 90 });

        // Seat base (box)
        const seatGeometry = new THREE.BoxGeometry(seatWidth, seatHeight, seatDepth+0.02);
        const seatMesh = new THREE.Mesh(seatGeometry, fabricMat);
        seatMesh.position.y = legHeight;
        seatMesh.rotation.x = THREE.MathUtils.degToRad(-2);
        this.add(seatMesh);


        // Modern sled base using straight cylinder segments
        const runnerY = 0.03; // slightly above floor
        const sideX = seatWidth / 2 - legRadius;
        const zFront = seatDepth / 2 - legRadius;
        const zBack = -seatDepth / 2 + legRadius;

        // vertical legs (front/back) for each side
        const legGeometry = new THREE.CylinderGeometry(legRadius, legRadius, legHeight - runnerY, 16);
        // left front leg
        const lf = new THREE.Mesh(legGeometry, metalMat);
        lf.position.set(-sideX, (legHeight - runnerY) / 2 + runnerY, zFront);
        this.add(lf);
        // left back leg
        const lb = lf.clone(); lb.position.z = zBack; this.add(lb);
        // right front leg
        const rf = lf.clone(); rf.position.x = sideX; this.add(rf);
        // right back leg
        const rb = lb.clone(); rb.position.x = sideX; this.add(rb);

        // bottom runners along Z (left and right)
        const runnerLength = seatDepth - 2 * legRadius;
        const runnerGeom = new THREE.CylinderGeometry(legRadius, legRadius, runnerLength, 16);
       
        const leftRunner = new THREE.Mesh(runnerGeom, metalMat);
        leftRunner.rotation.x = Math.PI / 2;
        leftRunner.position.set(-sideX, runnerY, 0);
        const rightRunner = leftRunner.clone();
        rightRunner.position.x = sideX;


        // top runners under seat along Z
        const topY = legHeight - seatHeight * 0.6;
        const leftTop = leftRunner.clone(); leftTop.position.y = topY-0.2; this.add(leftTop);
        const rightTop = rightRunner.clone(); rightTop.position.y = topY-0.2; this.add(rightTop);

        // Backrest side posts
        const backTilt = THREE.MathUtils.degToRad(2);
        const backGeom = new THREE.BoxGeometry(seatWidth - 0.08, backHeight, backDepth);
        const backMesh = new THREE.Mesh(backGeom, fabricMat);
        backMesh.position.set(0, legHeight + backHeight / 2 + seatHeight * 0.35, -seatDepth / 2 + backDepth / 2);
        backMesh.rotation.x = backTilt;
        this.add(backMesh);

        // Armrests
        const armHeight = legHeight + seatHeight + 0.18;
        const armLen = seatDepth * 0.72;
        const armGeom = new THREE.CylinderGeometry(legRadius * 0.9, legRadius * 0.9, armLen, 12);
        const leftArm = new THREE.Mesh(armGeom, metalMat);
        leftArm.rotation.x = Math.PI / 2; // align along Z
        leftArm.position.set(-sideX, armHeight, -0.1);
        this.add(leftArm);
        const rightArm = leftArm.clone();
        rightArm.position.x = sideX;
        this.add(rightArm);
    }
}

export { MyChair };



