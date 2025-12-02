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
            modelPath = 'models/Shark.glb',
            // Many Blender models face +X; three.js lookAt uses -Z as forward.
            // Apply a yaw fix so the shark faces its movement direction.
            headingFix = Math.PI / 2,
            autoCenter = true
        } = params;

        this.scale.set(scale, scale, scale);
        this.isLoaded = false;
        this.mixer = null; // For animations if they exist
        this.animations = [];
        this.headingFix = headingFix;
        this.autoCenter = autoCenter;

        // Forward gizmo (helper) parameters
        this.forwardGizmo = null;
        this.forwardGizmoLength = 2.0;
        this.forwardGizmoOffset = 0.5;
        this.gizmoMode = 'model'; // 'model' or 'path'

        // Movement parameters (circular path)
        this.swimSpeed = 0.5;     // speed factor
        this.swimPath = null;     // { center: THREE.Vector3, radius: number, height: number }
        this.pathDuration = 20;   // seconds per full circle
        this._angle = 0;          // internal angular accumulator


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

        // Optionally center model so the path radius matches visual size
        try {
            if (this.autoCenter) {
                const box = new THREE.Box3().setFromObject(model);
                const c = new THREE.Vector3();
                box.getCenter(c);
                if (isFinite(c.x) && isFinite(c.y) && isFinite(c.z)) {
                    model.position.sub(c);
                    this.modelCenterOffset = c.clone();
                }
            }
        } catch (e) { /* ignore centering errors */ }

        // Apply heading correction so model's forward matches path direction
        if (typeof this.headingFix === 'number' && isFinite(this.headingFix)) {
            model.rotation.y += this.headingFix;
        }

        // Create a small forward direction gizmo (points along forward)
        try {
            const dir = new THREE.Vector3(0, 0, -1);
            const origin = new THREE.Vector3(0, 0, 0);
            const arrow = new THREE.ArrowHelper(dir, origin, this.forwardGizmoLength, 0xff4444);
            arrow.visible = true;
            // Attach to the MyShark object (parent), not to the model,
            // so we can easily show path vs model forward in local space
            this.add(arrow);
            this.forwardGizmo = arrow;
        } catch (e) { /* ignore helper creation errors */ }
        this.add(model);
        this.model = model;
        this.isLoaded = true;

        // Setup animations if they exist
        if (gltf.animations && gltf.animations.length > 0) {
            this.mixer = new THREE.AnimationMixer(model);
            this.animations = gltf.animations;

            // Prefer an action named "SWIMMING_POSE" (case-insensitive), fallback to first
            const preferred = gltf.animations.find(a => (a && a.name || '').toLowerCase() === 'swimming_pose');
            const clip = preferred || gltf.animations[0];
            const action = this.mixer.clipAction(clip);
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
        
        // Update patrol movement along a circular path
        if (this.swimPath) {
            const duration = Math.max(0.0001, this.pathDuration || 0);
            const angVel = (Math.PI * 2 / duration) * (this.swimSpeed || 1);
            this._angle = (this._angle + deltaTime * angVel) % (Math.PI * 2);

            const { center, radius, height } = this.swimPath;

            this.position.x = center.x + Math.cos(this._angle) * radius;
            this.position.z = center.z + Math.sin(this._angle) * radius;
            this.position.y = center.y + Math.sin(this._angle * 2) * (height || 0);

            // Orient toward motion direction
            const nextAngle = this._angle + 0.05;
            const lookAtX = center.x + Math.cos(nextAngle) * radius;
            const lookAtZ = center.z + Math.sin(nextAngle) * radius;
            const lookAtY = center.y + Math.sin(nextAngle * 2) * (height || 0);
            this.lookAt(lookAtX, lookAtY, lookAtZ);
        }

        // Update forward gizmo orientation/position so it's aligned
        if (this.forwardGizmo && this.model) {
            const dirLocal = new THREE.Vector3();
            if (this.gizmoMode === 'path') {
                // Path direction equals parent's forward (-Z) in parent's local space
                dirLocal.set(0, 0, -1);
            } else {
                // Model's forward: -Z rotated by model's local rotation
                dirLocal.set(0, 0, -1).applyQuaternion(this.model.quaternion).normalize();
            }
            this.forwardGizmo.setDirection(dirLocal);
            // Place the arrow slightly ahead in the chosen forward direction
            this.forwardGizmo.position.copy(dirLocal).multiplyScalar(this.forwardGizmoOffset);
            if (typeof this.forwardGizmo.setLength === 'function') this.forwardGizmo.setLength(this.forwardGizmoLength);
        }
    }
}

export { MyShark };
