import * as THREE from 'three';

class MySubmarine extends THREE.Object3D {
    constructor(params = {}) {
        super();

        const {
            scale = 1.0,
            color = 0x2a4a5a,
            enableLights = true,
            propellerSpeed = 3.0
        } = params;

        // Materials
        this.materials = {
            hull: new THREE.MeshStandardMaterial({
                color: color,
                metalness: 0.7,
                roughness: 0.3
            }),
            windows: new THREE.MeshStandardMaterial({
                color: 0x88ccff,
                metalness: 0.9,
                roughness: 0.1,
                transparent: true,
                opacity: 0.6,
                emissive: 0x4488aa,
                emissiveIntensity: 0.3
            }),
            propeller: new THREE.MeshStandardMaterial({
                color: 0xccaa44,
                metalness: 0.8,
                roughness: 0.2
            }),
            periscope: new THREE.MeshStandardMaterial({
                color: 0x556677,
                metalness: 0.6,
                roughness: 0.4
            })
        };


        // Animation state
        this.propellerSpeed = propellerSpeed;
        this._periscopeExtended = false;
        this._periscopeHeight = 0;
        this._targetPeriscopeHeight = 0;

        // Build submarine components
        this.detailedGroup = new THREE.Group();
        this.buildDetailedSubmarine(scale, enableLights);

        this.midGroup = new THREE.Group();
        this.buildMidSubmarine(scale);

        this.simpleGroup = new THREE.Group();
        this.buildSimpleSubmarine(scale);

        // LOD setup
        const lod = new THREE.LOD();
        lod.addLevel(this.detailedGroup, 0);
        lod.addLevel(this.midGroup, 50);
        lod.addLevel(this.simpleGroup, 100);
        this.add(lod);
        this.lod = lod;
    }

    buildDetailedSubmarine(scale, enableLights) {
        const group = this.detailedGroup;

        // Main hull (elongated ellipsoid)
        const hullLength = 8 * scale;
        const hullRadius = 1 * scale;
        const hullGeometry = new THREE.SphereGeometry(hullRadius, 32, 16);
        hullGeometry.scale(hullLength / 2, 1, 1);
        const hull = new THREE.Mesh(hullGeometry, this.materials.hull);
        group.add(hull);

        // Nose cone (streamlined front)
        const noseGeometry = new THREE.ConeGeometry(hullRadius * 0.9, hullLength * 0.3, 16);
        noseGeometry.rotateZ(-Math.PI / 2);
        const nose = new THREE.Mesh(noseGeometry, this.materials.hull);
        nose.position.x = hullLength / 2 + hullLength * 0.15;
        group.add(nose);

        // Tail section (rear cone)
        const tailGeometry = new THREE.ConeGeometry(hullRadius * 0.6, hullLength * 0.25, 16);
        tailGeometry.rotateZ(Math.PI / 2);
        const tail = new THREE.Mesh(tailGeometry, this.materials.hull);
        tail.position.x = -hullLength / 2 - hullLength * 0.125;
        group.add(tail);

        // Conning tower (sail)
        const towerWidth = 1.2 * scale;
        const towerHeight = 1.5 * scale;
        const towerDepth = 0.6 * scale;
        const towerGeometry = new THREE.BoxGeometry(towerWidth, towerHeight, towerDepth);
        towerGeometry.scale(1, 1, 1);
        const tower = new THREE.Mesh(towerGeometry, this.materials.hull);
        tower.position.set(hullLength * 0.1, hullRadius + towerHeight / 2, 0);
        group.add(tower);

        // Tower top (streamlined cap)
        const towerCapGeometry = new THREE.BoxGeometry(towerWidth, towerHeight * 0.2, towerDepth);
        towerCapGeometry.scale(0.8, 1, 0.8);
        const towerCap = new THREE.Mesh(towerCapGeometry, this.materials.hull);
        towerCap.position.set(hullLength * 0.1, hullRadius + towerHeight + towerHeight * 0.1, 0);
        group.add(towerCap);

        // Periscope (retractable)
        const periscopeGroup = new THREE.Group();
        const periscopeRadius = 0.08 * scale;
        const periscopeLength = 1.5 * scale;
        const periscopeGeometry = new THREE.CylinderGeometry(periscopeRadius, periscopeRadius, periscopeLength, 8);
        const periscopeMesh = new THREE.Mesh(periscopeGeometry, this.materials.periscope);
        periscopeMesh.position.y = periscopeLength / 2;
        periscopeGroup.add(periscopeMesh);

        // Periscope head
        const periscopeHeadGeometry = new THREE.BoxGeometry(periscopeRadius * 3, periscopeRadius * 1.5, periscopeRadius * 2);
        const periscopeHead = new THREE.Mesh(periscopeHeadGeometry, this.materials.periscope);
        periscopeHead.position.y = periscopeLength;
        periscopeGroup.add(periscopeHead);

        periscopeGroup.position.set(hullLength * 0.15, hullRadius + towerHeight, 0);
        group.add(periscopeGroup);
        this.periscopeGroup = periscopeGroup;

        // Windows (viewports)
        const windowPositions = [
            { x: hullLength * 0.35, y: hullRadius * 0.5, z: hullRadius * 0.7 },
            { x: hullLength * 0.35, y: hullRadius * 0.5, z: -hullRadius * 0.7 },
            { x: hullLength * 0.25, y: hullRadius * 0.3, z: hullRadius * 0.8 },
            { x: hullLength * 0.25, y: hullRadius * 0.3, z: -hullRadius * 0.8 }
        ];
        const windowGeometry = new THREE.SphereGeometry(0.15 * scale, 16, 16);
        windowPositions.forEach(pos => {
            const window = new THREE.Mesh(windowGeometry, this.materials.windows);
            window.position.set(pos.x, pos.y, pos.z);
            group.add(window);
        });

        // Dorsal fin (top stabilizer)
        const dorsalFinGeometry = new THREE.BoxGeometry(1.0 * scale, 0.8 * scale, 0.1 * scale);
        const dorsalFin = new THREE.Mesh(dorsalFinGeometry, this.materials.hull);
        dorsalFin.position.set(-hullLength * 0.25, hullRadius + 0.4 * scale, 0);
        dorsalFin.rotation.x = -Math.PI / 6;
        group.add(dorsalFin);

        // Horizontal stabilizers (tail fins)
        const tailFinGeometry = new THREE.BoxGeometry(0.6 * scale, 0.05 * scale, 1.2 * scale);
        const tailFinLeft = new THREE.Mesh(tailFinGeometry, this.materials.hull);
        tailFinLeft.position.set(-hullLength * 0.45, hullRadius * 0.3, 0);
        tailFinLeft.rotation.y = Math.PI / 8;
        group.add(tailFinLeft);

        // Dive planes (front)
        const divePlaneGeometry = new THREE.BoxGeometry(0.4 * scale, 0.05 * scale, 0.8 * scale);
        const divePlaneLeft = new THREE.Mesh(divePlaneGeometry, this.materials.hull);
        divePlaneLeft.position.set(hullLength * 0.2, hullRadius * 0.5, hullRadius * 1.1);
        divePlaneLeft.rotation.x = -Math.PI / 12;
        group.add(divePlaneLeft);

        const divePlaneRight = new THREE.Mesh(divePlaneGeometry, this.materials.hull);
        divePlaneRight.position.set(hullLength * 0.2, hullRadius * 0.5, -hullRadius * 1.1);
        divePlaneRight.rotation.x = -Math.PI / 12;
        group.add(divePlaneRight);

        // Main propeller (rear)
        const propellerGroup = new THREE.Group();
        const propellerShaftGeometry = new THREE.CylinderGeometry(0.1 * scale, 0.1 * scale, 0.4 * scale, 8);
        propellerShaftGeometry.rotateZ(Math.PI / 2);
        const propellerShaft = new THREE.Mesh(propellerShaftGeometry, this.materials.propeller);
        propellerGroup.add(propellerShaft);

        // Propeller blades (3 blades)
        const bladeGeometry = new THREE.BoxGeometry(0.15 * scale, 1.2 * scale, 0.4 * scale);
        for (let i = 0; i < 3; i++) {
            const blade = new THREE.Mesh(bladeGeometry, this.materials.propeller);
            blade.rotation.x = (i * Math.PI * 2) / 3;
            blade.position.x = 0.15 * scale;
            propellerGroup.add(blade);
        }

        propellerGroup.position.x = -hullLength * 0.5 - hullLength * 0.2;
        propellerGroup.rotation.z = Math.PI / 2;
        group.add(propellerGroup);
        this.mainPropeller = propellerGroup;

        // Secondary propeller (counter-rotating, slightly offset)
        const propellerGroup2 = propellerGroup.clone();
        propellerGroup2.position.x = -hullLength * 0.5 - hullLength * 0.18;
        propellerGroup2.scale.set(0.7, 0.7, 0.7);
        group.add(propellerGroup2);
        this.secondaryPropeller = propellerGroup2;

        // Navigation lights
        if (enableLights) {
            // Port light (red, left side)
            const portLightGeometry = new THREE.SphereGeometry(0.1 * scale, 8, 8);
            const portLightMaterial = new THREE.MeshStandardMaterial({
                color: 0xff0000,
                emissive: 0xff0000,
                emissiveIntensity: 1.0
            });
            const portLight = new THREE.Mesh(portLightGeometry, portLightMaterial);
            portLight.position.set(hullLength * 0.3, hullRadius * 0.5, hullRadius * 0.9);
            group.add(portLight);

            // Starboard light (green, right side)
            const starboardLightMaterial = new THREE.MeshStandardMaterial({
                color: 0x00ff00,
                emissive: 0x00ff00,
                emissiveIntensity: 1.0
            });
            const starboardLight = new THREE.Mesh(portLightGeometry, starboardLightMaterial);
            starboardLight.position.set(hullLength * 0.3, hullRadius * 0.5, -hullRadius * 0.9);
            group.add(starboardLight);

            // Add point lights for illumination
            const portPointLight = new THREE.PointLight(0xff0000, 0.5, 5);
            portPointLight.position.copy(portLight.position);
            group.add(portPointLight);

            const starboardPointLight = new THREE.PointLight(0x00ff00, 0.5, 5);
            starboardPointLight.position.copy(starboardLight.position);
            group.add(starboardPointLight);
        }

        // Ballast tanks (external details)
        const ballastGeometry = new THREE.CylinderGeometry(0.15 * scale, 0.15 * scale, hullLength * 0.6, 8);
        ballastGeometry.rotateZ(Math.PI / 2);
        const ballastLeft = new THREE.Mesh(ballastGeometry, this.materials.hull);
        ballastLeft.position.set(0, -hullRadius * 0.8, hullRadius * 0.6);
        group.add(ballastLeft);

        const ballastRight = ballastLeft.clone();
        ballastRight.position.z = -hullRadius * 0.6;
        group.add(ballastRight);

        // Antennas (on tower)
        const antennaGeometry = new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 0.6 * scale, 6);
        const antenna1 = new THREE.Mesh(antennaGeometry, this.materials.periscope);
        antenna1.position.set(hullLength * 0.05, hullRadius + towerHeight + 0.3 * scale, towerDepth * 0.3);
        group.add(antenna1);

        const antenna2 = antenna1.clone();
        antenna2.position.z = -towerDepth * 0.3;
        group.add(antenna2);
    }

    buildMidSubmarine(scale) {
        const group = this.midGroup;

        // Simplified hull
        const hullLength = 8 * scale;
        const hullRadius = 1 * scale;
        const hullGeometry = new THREE.CapsuleGeometry(hullRadius, hullLength, 8, 16);
        hullGeometry.rotateZ(Math.PI / 2);
        const hull = new THREE.Mesh(hullGeometry, this.materials.hull);
        group.add(hull);

        // Simplified conning tower
        const towerGeometry = new THREE.BoxGeometry(1.2 * scale, 1.5 * scale, 0.6 * scale);
        const tower = new THREE.Mesh(towerGeometry, this.materials.hull);
        tower.position.set(hullLength * 0.1, hullRadius + 0.75 * scale, 0);
        group.add(tower);

        // Simplified propeller
        const propellerGeometry = new THREE.CylinderGeometry(0.6 * scale, 0.6 * scale, 0.2 * scale, 6);
        propellerGeometry.rotateZ(Math.PI / 2);
        const propeller = new THREE.Mesh(propellerGeometry, this.materials.propeller);
        propeller.position.x = -hullLength * 0.6;
        group.add(propeller);
        this.midPropeller = propeller;
    }

    buildSimpleSubmarine(scale) {
        const group = this.simpleGroup;

        // Very simple representation
        const hullLength = 8 * scale;
        const hullRadius = 1 * scale;
        const simpleGeometry = new THREE.CapsuleGeometry(hullRadius, hullLength, 4, 8);
        simpleGeometry.rotateZ(Math.PI / 2);
        const simple = new THREE.Mesh(simpleGeometry, this.materials.hull);
        group.add(simple);
    }

    /**
     * Toggle periscope extension
     */
    togglePeriscope() {
        this._periscopeExtended = !this._periscopeExtended;
        this._targetPeriscopeHeight = this._periscopeExtended ? 1.0 : 0;
    }

    /**
     * Update submarine animations
     * @param {number} deltaTime - Time since last frame in seconds
     * @param {number} elapsedTime - Total elapsed time in seconds
     */
    update(deltaTime, elapsedTime) {

        // Rotate main propeller
        if (this.mainPropeller) {
            this.mainPropeller.rotation.y += this.propellerSpeed * deltaTime;
        }

        // Counter-rotate secondary propeller
        if (this.secondaryPropeller) {
            this.secondaryPropeller.rotation.y -= this.propellerSpeed * 0.8 * deltaTime;
        }

        // Mid LOD propeller
        if (this.midPropeller) {
            this.midPropeller.rotation.x += this.propellerSpeed * deltaTime;
        }

        // Animate periscope extension/retraction
        if (this.periscopeGroup && Math.abs(this._periscopeHeight - this._targetPeriscopeHeight) > 0.01) {
            const extendSpeed = 0.5; // units per second
            const diff = this._targetPeriscopeHeight - this._periscopeHeight;
            const step = Math.sign(diff) * Math.min(Math.abs(diff), extendSpeed * deltaTime);
            this._periscopeHeight += step;
            this.periscopeGroup.position.y = this.periscopeGroup.position.y + step;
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
