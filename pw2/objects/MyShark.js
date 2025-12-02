import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * MyShark - Loads and manages a shark model from Blender
 */
class MyShark extends THREE.Object3D {
    constructor(params = {}) {
        super();

        const {
            scale = 1.8,
            modelPath = 'models/Shark.glb'
        } = params;

        this.scale.set(scale, scale, scale);
        this.isLoaded = false;
        this.mixer = null; // For animations if they exist
        this.animations = [];

        // Movement parameters
        this.swimSpeed = 0.5;
        this.swimPath = null;
        this.pathTime = 0;
        this.pathDuration = 20; // seconds for full path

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
        
        // Enable shadows for all meshes
        model.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                
                // Ensure materials are properly configured
                if (child.material) {
                    child.material.needsUpdate = true;
                }
            }
        });

        this.add(model);
        this.model = model;
        this.isLoaded = true;

        // Setup animations if they exist
        if (gltf.animations && gltf.animations.length > 0) {
            this.mixer = new THREE.AnimationMixer(model);
            this.animations = gltf.animations;
            
            // Play the first animation by default
            const action = this.mixer.clipAction(gltf.animations[0]);
            action.play();
        }

        console.log('Shark model loaded successfully');
    }

    /**
     * Set a circular patrol path for the shark
     * @param {THREE.Vector3} center - Center of the patrol circle
     * @param {number} radius - Radius of the patrol circle
     * @param {number} height - Vertical variation
     */
    setPatrolPath(center, radius, height = 1.0) {
        this.swimPath = { center, radius, height };
    }

    /**
     * Update shark animation and movement
     * @param {number} deltaTime - Time since last frame
     */
    update(deltaTime) {
        // Update animations
        if (this.mixer) {
            this.mixer.update(deltaTime);
        }

        // Update patrol movement
        if (this.swimPath) {
            this.pathTime += deltaTime * this.swimSpeed;
            const t = (this.pathTime % this.pathDuration) / this.pathDuration;
            const angle = t * Math.PI * 2;

            const { center, radius, height } = this.swimPath;
            
            // Calculate position on circular path
            this.position.x = center.x + Math.cos(angle) * radius;
            this.position.z = center.z + Math.sin(angle) * radius;
            this.position.y = center.y + Math.sin(angle * 2) * height;

            // Make shark face the direction of movement
            const nextAngle = angle + 0.1;
            const lookAtX = center.x + Math.cos(nextAngle) * radius;
            const lookAtZ = center.z + Math.sin(nextAngle) * radius;
            const lookAtY = center.y + Math.sin(nextAngle * 2) * height;
            
            this.lookAt(lookAtX, lookAtY, lookAtZ);
        }
    }
}

export { MyShark };
