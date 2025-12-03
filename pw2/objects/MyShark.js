import * as THREE from 'three';

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

class MyShark extends THREE.Object3D {

    constructor(params = {}) {

        super();
        const {
            scale = 1.8,
            modelPath = 'models/Shark.glb',
            headingFix = Math.PI,
            autoCenter = true

        } = params;

        this.scale.set(scale, scale, scale);
        this.isLoaded = false;
        this.mixer = null; // For animations if they exist
        this.animations = [];
        this.headingFix = headingFix;
        this.autoCenter = autoCenter;
        this.swimSpeed = 1;     // speed factor
        this.forwardSpeed = 1;      // units per second

        // Load the GLTF model

        const loader = new GLTFLoader();

        loader.load(
            modelPath,
            (gltf) => {
                this.onModelLoaded(gltf);
            },
            (progress) => {
                console.log(`Shark loading: ${(progress.loaded / progress.total * 100).toFixed(2)}%`);
            },
            (error) => {
                console.error('Error loading shark model:', error);
            }
        );
    }
    onModelLoaded(gltf) {
        const model = gltf.scene;
        
        model.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                if (child.material) {
                    child.material.needsUpdate = true;
                    if (child.material.emissive === undefined) {
                        child.material.emissive = new THREE.Color(0x000000);
                    }
                }
                try {
                    if (child.geometry && !child.geometry.boundsTree && typeof child.geometry.computeBoundsTree === 'function') {
                        child.geometry.computeBoundsTree();
                    }
                } catch(e) {}
            }
        });

        try {
            if (this.autoCenter) {
                if (isFinite(center.x) && isFinite(center.y) && isFinite(center.z)) {
                    model.position.sub(center);
                }
            }
        } catch (e) { /* ignore */ }

        if (typeof this.headingFix === 'number' && isFinite(this.headingFix)) {
            model.rotation.y += this.headingFix;
        }

        this.add(model);
        this.model = model;
        this.isLoaded = true;

        if (gltf.animations && gltf.animations.length > 0) {
            this.mixer = new THREE.AnimationMixer(model);
            this.animations = gltf.animations;
            const preferred = gltf.animations.find(a => (a && a.name || '').toLowerCase() === 'swimming_pose');
            const clip = preferred || gltf.animations[0];
            const action = this.mixer.clipAction(clip);
            action.play();
        }
        console.log('Shark model loaded successfully');
    }


    update(deltaTime) {

        const dtSec = deltaTime > 1 ? deltaTime / 1000 : deltaTime;

        if (this.mixer) {
            this.mixer.update(dtSec);
        }
        const worldDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.quaternion).normalize();
        this.position.addScaledVector(worldDir, Math.max(0, this.forwardSpeed) * dtSec);
    }
}

export { MyShark }