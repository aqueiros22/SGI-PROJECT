// MyShark.js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';


class MyShark extends THREE.Object3D {

    constructor(params = {}) {
        super();
        const { scale = 1.8, modelPath = 'models/Shark.glb' } = params;
        this.scale.set(scale, scale, scale);
        this.isLoaded = false;
        this.mixer = null;
        this.animations = [];
        this.swimSpeed = 1;
        this.forwardSpeed = 1;
        this.path = null;
        this.pathDuration = 0;
        this.pathLoop = true;
        this.pathStartTime = 0;
        this.orientationSlerpSpeed = 6.0;
        this.colliderMesh = null; 

        const loader = new GLTFLoader();
        loader.load(modelPath, (gltf) => this.onModelLoaded(gltf));
    }

    onModelLoaded(gltf) {
        const model = gltf.scene;
        let visualMesh = null;

        model.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                if (!visualMesh) visualMesh = child;

                if (child.material) {
                    child.material.needsUpdate = true;
                    if (child.material.emissive === undefined) {
                        child.material.emissive = new THREE.Color(0x000000);
                    }
                }
            }
        });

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


        if (visualMesh && visualMesh.geometry) {

            const proxyGeometry = visualMesh.geometry.clone();

   
            visualMesh.updateMatrix();
 
            proxyGeometry.applyMatrix4(visualMesh.matrix);
            proxyGeometry.computeBoundsTree();

            const colliderMaterial = new THREE.MeshBasicMaterial({
                visible: false,
                color: 0xff0000,
                wireframe: true
            });

            this.colliderMesh = new THREE.Mesh(proxyGeometry, colliderMaterial);
            this.colliderMesh.name = "SharkCollider_Proxy";
            

            this.add(this.colliderMesh);

            console.log('Shark model loaded & Static Proxy Collider generated successfully');
        } else {
            console.error("Could not find a visual mesh inside the GLTF to create a collider proxy.");
        }
    }

    update(deltaTime) {
        const dtSec = deltaTime > 1 ? deltaTime / 1000 : deltaTime;
        
        if (this.mixer) this.mixer.update(dtSec);
        
        if (this.path && this.path.length >= 2 && this.pathDuration > 0) {
            this.updatePath((typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000, dtSec);
        } else {
            const worldDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.quaternion).normalize();
            this.position.addScaledVector(worldDir, Math.max(0, this.forwardSpeed) * dtSec);
        }
    }


    setPath(keyframes, loop = true, startTime = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000) {
        if (!keyframes || keyframes.length === 0) {
            this.path = null;
            this.pathDuration = 0;
            return;
        }
        this.path = keyframes.map(k => ({ time: k.time, pos: new THREE.Vector3(k.pos[0], k.pos[1], k.pos[2]) }));
        this.pathDuration = this.path[this.path.length - 1].time;
        this.pathLoop = !!loop;
        this.pathStartTime = startTime;
        if (this.path && this.path.length > 0) this.position.copy(this.path[0].pos);
    }

    updatePath(time, dt) {
        if (!this.path || this.path.length < 2) return;
        let elapsed = time - this.pathStartTime;
        elapsed = this.pathLoop ? (this.pathDuration > 0 ? (elapsed % this.pathDuration) : 0) : Math.min(elapsed, this.pathDuration);

        let segIndex = 0;
        for (let i = 0; i < this.path.length - 1; i++) {
            if (elapsed >= this.path[i].time && elapsed <= this.path[i + 1].time) { segIndex = i; break; }
        }
        const k0 = this.path[segIndex];
        const k1 = this.path[segIndex + 1];
        const t = (elapsed - k0.time) / Math.max(0.0001, k1.time - k0.time);
        const newPos = new THREE.Vector3().lerpVectors(k0.pos, k1.pos, t);
        this.position.copy(newPos);

        const dir = new THREE.Vector3().subVectors(k1.pos, k0.pos);
        if (dir.lengthSq() > 1e-6) {
            dir.normalize();
            const worldUp = new THREE.Vector3(0, 1, 0);
            let right = new THREE.Vector3().crossVectors(dir, worldUp);
            if (right.lengthSq() < 1e-8) {
                right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1));
            }
            right.normalize();
            const trueUp = new THREE.Vector3().crossVectors(right, dir).normalize();
            const mat = new THREE.Matrix4().makeBasis(right, trueUp, dir.clone().negate());
            let targetQuaternion = new THREE.Quaternion().setFromRotationMatrix(mat);
            const flipY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
            targetQuaternion.multiply(flipY);
            const slerpFactor = 1 - Math.exp(-this.orientationSlerpSpeed * dt);
            this.quaternion.slerp(targetQuaternion, slerpFactor);
        }
    }
}

export { MyShark }