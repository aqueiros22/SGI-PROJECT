import * as THREE from 'three';

/**
 * MySubmarine - Simple submarine with glass cockpit dome
 */
class MySubmarine extends THREE.Object3D {
    constructor(params = {}) {
        super();

        const {
            scale = 1.0,
            color = 0xf4a142,
            enableLights = true,
            propellerSpeed = 2.0
        } = params;

        // Materials
        this.materials = {
            hull: new THREE.MeshStandardMaterial({
                color: color,
                metalness: 0.6,
                roughness: 0.4
            }),
            glass: new THREE.MeshStandardMaterial({
                color: 0xaaccdd,
                metalness: 0.0,
                roughness: 0.95,
                transparent: false,
            }),
            propeller: new THREE.MeshStandardMaterial({
                color: 0x333333,
                metalness: 0.9,
                roughness: 0.3
            }),
            accent: new THREE.MeshStandardMaterial({
                color: 0x2a2a2a,
                metalness: 0.7,
                roughness: 0.3
            }),
            periscope: new THREE.MeshStandardMaterial({
                color: 0x556677,
                metalness: 0.5,
                roughness: 0.5
            })
        };

        // Animation state
        this.propellerSpeed = propellerSpeed;

        // Movement state (world-units and radians)
        this.heading = 0;                 // yaw angle around Y (radians), 0 means +X
        this.forwardSpeed = 0;            // horizontal speed along heading (units/s)
        this.verticalSpeed = 0;           // vertical speed (units/s), + up

        // Tunables (tuned for clearer response on taps)
        this.maxForwardSpeed = 5.0;
        this.forwardAccel = 3.5;          // W/S acceleration (can go reverse)
        this.turnSpeed = Math.PI * 1.2;   // A/D turn rate (rad/s)
        this.maxVerticalSpeed = 2.0;
        this.verticalAccel = 2.0;         // P/L acceleration
        this.linearDamping = 0.25;        // passive slowdown when no input
        this.verticalDamping = 0.25;

        // Input state
        this._input = {
            incFwd: 0,   // W
            decFwd: 0,   // S
            turnLeft: 0, // A
            turnRight: 0,// D
            incUp: 0,    // P
            decUp: 0     // L
        };

        // Build submarine
        this.buildSubmarine(scale, enableLights);

        // Hook keyboard controls (optional simple local listener)
        this._onKeyDown = (e) => {
            const key = e.key;
            const k = key.toLowerCase();
            // WASD + P/L
            if (k === 'w') this._input.incFwd = 0.5;
            if (k === 's') this._input.decFwd = 0.5;
            if (k === 'a') this._input.turnLeft = 0.25;
            if (k === 'd') this._input.turnRight = 0.25;
            if (k === 'p') this._input.incUp = 0.1;
            if (k === 'l') this._input.decUp = 0.1;
        };
        this._onKeyUp = (e) => {
            const key = e.key;
            const k = key.toLowerCase();
            if (k === 'w') this._input.incFwd = 0;
            if (k === 's') this._input.decFwd = 0;
            if (k === 'a') this._input.turnLeft = 0;
            if (k === 'd') this._input.turnRight = 0;
            if (k === 'p') this._input.incUp = 0;
            if (k === 'l') this._input.decUp = 0;
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
        }
    }

    buildSubmarine(scale) {

        // Main hull body (cylindrical with rounded ends)
        const hullLength = 4 * scale;
        const hullRadius = 0.8 * scale;
        
        // Central hull cylinder
        const hullBodyGeometry = new THREE.CylinderGeometry(hullRadius, hullRadius, hullLength, 16);
        hullBodyGeometry.rotateZ(Math.PI / 2);
        const hullBody = new THREE.Mesh(hullBodyGeometry, this.materials.hull);
        hullBody.position.x = -0.5 * scale;
        this.add(hullBody);

        // Glass cockpit dome (front sphere)
        const domeRadius = 1.0 * scale;
        const domeGeometry = new THREE.SphereGeometry(hullRadius, 32, 32, 0, Math.PI * 2, 0, Math.PI / 2);
        const dome = new THREE.Mesh(domeGeometry, this.materials.glass);
        dome.position.x = hullLength / 2 + 0.3 * scale -0.8;
        dome.rotation.z = -Math.PI / 2;
        this.add(dome);

        // Cockpit base ring (connects dome to hull)
        const ringGeometry = new THREE.TorusGeometry(hullRadius, 0.08 * scale, 8, 16);
        ringGeometry.rotateY(Math.PI / 2);
        const ring = new THREE.Mesh(ringGeometry, this.materials.accent);
        ring.position.x = hullLength / 2 + 0.3 * scale -0.8;
        this.add(ring);

        // Rear cone (engine section)
        const rearConeGeometry = new THREE.ConeGeometry(hullRadius, hullLength * 0.6, 16);
        rearConeGeometry.rotateZ(Math.PI / 2);
        const rearCone = new THREE.Mesh(rearConeGeometry, this.materials.hull);
        rearCone.position.x = -hullLength / 2 - hullLength * 0.3 - 0.5 * scale;
        this.add(rearCone);


        // Side stabilizers
        const sideFinsGeometry = new THREE.BoxGeometry(0.6 * scale, 0.08 * scale, 0.8 * scale);
        const leftFin = new THREE.Mesh(sideFinsGeometry, this.materials.hull);
        leftFin.position.set(-2.2 * scale, 0, hullRadius * 0.9);
        leftFin.rotation.y = Math.PI / 12;
        this.add(leftFin);

        const rightFin = new THREE.Mesh(sideFinsGeometry, this.materials.hull);
        rightFin.position.set(-2.2 * scale, 0, -hullRadius * 0.9);
        rightFin.rotation.y = -Math.PI / 12;
        this.add(rightFin);

        // Conning tower (sail) on top of the hull
        const towerHeight = 0.9 * scale;
        const towerTopRadius = 0.2 * scale;
        const towerBottomRadius = 0.3 * scale;
        const towerGeometry = new THREE.CylinderGeometry(towerTopRadius, towerBottomRadius, towerHeight, 16);
        const tower = new THREE.Mesh(towerGeometry, this.materials.hull);
        // place tower roughly near center-top of hull
        const towerX = -0.3 * scale; // slight offset towards front
        tower.position.set(towerX + 0.3, hullRadius + towerHeight / 2, 0);
        this.add(tower);

        // Periscope on top of the tower
        const periscopeRadius = 0.05 * scale;
        const periscopeLength = 0.8 * scale;
        const periscopeGeometry = new THREE.CylinderGeometry(periscopeRadius, periscopeRadius, periscopeLength, 12);
        const periscope = new THREE.Mesh(periscopeGeometry, this.materials.periscope);
        periscope.position.y = periscopeLength / 2;

        // Periscope head (horizontal viewing head)
        const headGeom = new THREE.BoxGeometry(0.18 * scale, 0.10 * scale, 0.30 * scale);
        const head = new THREE.Mesh(headGeom, this.materials.periscope);
        head.position.set(0, periscopeLength, 0);

        const periscopeGroup = new THREE.Group();
        periscopeGroup.add(periscope);
        periscopeGroup.add(head);
        periscopeGroup.position.set(towerX + 0.3, hullRadius + towerHeight, 0);
        this.add(periscopeGroup);

        // Propeller assembly
        const propellerGroup = new THREE.Group();

        // Propeller hub
        const hubGeometry = new THREE.SphereGeometry(0.2 * scale, 16, 16);
        const hub = new THREE.Mesh(hubGeometry, this.materials.accent);
        propellerGroup.add(hub);

        // Propeller blades (3 blades)
        const bladeLength = 1.0 * scale;
        const bladeWidth = 0.3 * scale;
        const bladeThickness = 0.12 * scale;

        const bladeGeometry = new THREE.BoxGeometry(bladeThickness, bladeLength, bladeWidth);
        bladeGeometry.translate(0, bladeLength / 4, 0);

        for (let i = 0; i < 6; i++) {
        const blade = new THREE.Mesh(bladeGeometry, this.materials.propeller);
        blade.rotation.z = (i * Math.PI * 2) / 6; 
        propellerGroup.add(blade);
        }
      

        // Posicionar o propeller no fim do casco
        propellerGroup.position.x = -hullLength / 2 - hullLength * 0.6 - 0.5 * scale;
        propellerGroup.rotation.y = Math.PI/2;
        this.add(propellerGroup);
        this.mainPropeller = propellerGroup;

     
        // Hull accent bands
        const bandGeometry = new THREE.TorusGeometry(hullRadius + 0.02 * scale, 0.05 * scale, 8, 16);
        bandGeometry.rotateY(Math.PI / 2);
        for (let i = 0; i < 3; i++) {
            const band = new THREE.Mesh(bandGeometry, this.materials.accent);
            band.position.x = -0.5 * scale + (i - 1) * 1.2 * scale;
            this.add(band);
        }

        // Landing skids (patins) to allow submarine to land on the seabed
        const landingGear = new THREE.Group();

        // Skid rails (two parallel bars along X)
        const skidLength = hullLength * 0.8;
        const skidThickness = 0.10 * scale;
        const skidWidth = 0.10 * scale;
        const skidGeometry = new THREE.BoxGeometry(skidLength, skidThickness, skidWidth);


        const skidOffsetZ = hullRadius * 0.9 - 0.3;
        const skidY = -hullRadius - 0.22 * scale + 0.3


        const xCenterOffset = -0.5 * scale;

        const leftSkid = new THREE.Mesh(skidGeometry, this.materials.accent);
        leftSkid.position.set(xCenterOffset, skidY - 0.2, skidOffsetZ);
        landingGear.add(leftSkid);

        const rightSkid = new THREE.Mesh(skidGeometry, this.materials.accent);
        rightSkid.position.set(xCenterOffset, skidY - 0.2, -skidOffsetZ);
        landingGear.add(rightSkid);

        // Support struts (4 short vertical posts connecting hull to skids)
        const strutRadius = 0.04 * scale;
        const strutHeight = 0.25 * scale;
        const strutGeometry = new THREE.CylinderGeometry(strutRadius, strutRadius, strutHeight, 12);

        // Two positions along X (front/back) for each skid
        const strutXOffsets = [ -hullLength * 0.25, hullLength * 0.25 ];
        const strutZOffsets = [ skidOffsetZ, -skidOffsetZ ];

        for (const xo of strutXOffsets) {
            for (const zo of strutZOffsets) {
                const strut = new THREE.Mesh(strutGeometry, this.materials.accent);
                const skidTopY = skidY + skidThickness / 2;
                const centerY = ((-hullRadius) + skidTopY) / 2;
                strut.position.set(xCenterOffset + xo, centerY, zo);
                landingGear.add(strut);
            }
        }

        this.add(landingGear);
        this.landingGear = landingGear;
    }

    /**
     * Update submarine animations
     * @param {number} deltaTime - Time since last frame in seconds
     */
    update(deltaTime) {
        // 1) Handle input -> adjust speeds and heading
        const fAxis = this._input.incFwd - this._input.decFwd; // +1 W, -1 S
        const tAxis = this._input.turnRight - this._input.turnLeft; // +1 D, -1 A
        const vAxis = this._input.incUp - this._input.decUp; // +1 P, -1 L

        // Forward speed (allow reverse with S)
        this.forwardSpeed += fAxis * this.forwardAccel * deltaTime;
        this.forwardSpeed = Math.max(-this.maxForwardSpeed, Math.min(this.forwardSpeed, this.maxForwardSpeed));
        // Passive damping when no forward input
        if (fAxis === 0) {
            const sign = Math.sign(this.forwardSpeed);
            const mag = Math.max(0, Math.abs(this.forwardSpeed) - this.linearDamping * this.maxForwardSpeed * deltaTime * 0.5);
            this.forwardSpeed = sign * mag;
        }

        // Heading change (yaw)
        this.heading -= tAxis * this.turnSpeed * deltaTime;

        // Vertical speed (+ up)
        this.verticalSpeed += vAxis * this.verticalAccel * deltaTime;
        this.verticalSpeed = Math.max(-this.maxVerticalSpeed, Math.min(this.verticalSpeed, this.maxVerticalSpeed));
        if (vAxis === 0) {
            const signV = Math.sign(this.verticalSpeed);
            const magV = Math.max(0, Math.abs(this.verticalSpeed) - this.verticalDamping * deltaTime);
            this.verticalSpeed = signV * magV;
        }

            this.rotation.y = this.heading;
            this.translateX(this.forwardSpeed * deltaTime);
            this.position.y += this.verticalSpeed * deltaTime;

            
        // Terrain collision - keep submarine above ground
        if (this.terrain) {
            const groundHeight = this.terrain.getHeightAt(this.position.x, this.position.z);
            const minY = groundHeight + 2.0; // Keep submarine at least 1 unit above ground
            if (this.position.y < minY) {
                this.position.y = minY;
                this.verticalSpeed = Math.max(0, this.verticalSpeed); // Stop downward movement
            }
        }

        if (this.mainPropeller) {
            this.mainPropeller.rotation.z += this.propellerSpeed * deltaTime;
        }

        // Rotate side thrusters (slower)
        if (this.sideThruster1) {
            this.sideThruster1.rotation.x += this.propellerSpeed * 0.5 * deltaTime;
        }
        if (this.sideThruster2) {
            this.sideThruster2.rotation.x -= this.propellerSpeed * 0.5 * deltaTime;
        }
    }

    /**
     * Set propeller speed
     * @param {number} speed - Rotation speed in radians per second
     */
    setPropellerSpeed(speed) {
        this.propellerSpeed = speed;
    }
}

export { MySubmarine };
