import * as THREE from 'three';

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class MyStatue extends THREE.Object3D {
    constructor() {
        super();
        this.loader = new GLTFLoader();
        this.model = null;
        this.loadModel();
    }

    loadModel() {
        this.loader.load(
            'models/underwater_statue.glb',
            (gltf) => {
                this.model = gltf.scene;
                this.model.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                    }
                });
                this.add(this.model);
            },
            undefined,
            (error) => {
                console.error('Error loading statue model:', error);
            }
        );
    }
}
