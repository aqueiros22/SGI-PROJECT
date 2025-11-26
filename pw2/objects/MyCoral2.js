import * as THREE from 'three';
import { setupSway } from '../shaders/Sway.js';

class MyCoral2 extends THREE.Object3D {
    constructor(params = {}) {
        super();

        const {
            axiom = 'X',
            iterations = 10,
            length = 0.5,
            angle = THREE.MathUtils.degToRad(15),
            lodDistance = 30,
            midLodDistance = 10,
            pruneDepth = 2,
            swayAmp = 0.06,
            swaySpeed = 0.8,
            swayFreq = 1.5
        } = params;

        const geometry = new THREE.CylinderGeometry(0.015, 0.025, length, 8);
        const material = new THREE.MeshStandardMaterial({
            color: 0xff8855,
            roughness: 0.75,
            metalness: 0.2
        });

        // setup sway using reusable shader module
        this._swayUniforms = setupSway(material, {
            amp: swayAmp,
            speed: swaySpeed,
            freq: swayFreq,
            iterations,
            length
        });

        // Load coral albedo texture with mipmaps and trilinear filtering
        try {
            const loader = new THREE.TextureLoader();
            loader.load('textures/coral.jpeg', tex => {
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                tex.generateMipmaps = true;
                tex.minFilter = THREE.LinearMipmapLinearFilter;
                tex.magFilter = THREE.LinearFilter;
                tex.anisotropy = 4;
                if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
                material.map = tex;
                material.needsUpdate = true;
            });
        } catch (e) {
            // ignore if texture not available
        }

        const deterministicRules = { 'X': 'F[-X][+X]', 'F': 'F' };
        const lsystemString = this.generateDeterministicLSystemString(axiom, deterministicRules, iterations);

        const detailedGroup = new THREE.Group();
        this.buildCoral(lsystemString, geometry, material, length, angle, detailedGroup);

        const midGroup = new THREE.Group();
        this.buildCoralPruned(lsystemString, material, length, angle, midGroup, pruneDepth);

        const simpleGroup = new THREE.Group();
        const totalH = Math.max(0.3, iterations * length * 0.7);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.10, totalH, 6), material);
        trunk.position.y = totalH * 0.5;
        simpleGroup.add(trunk);
        const mk = (h, rTop, rBot, rx, rz, x, z) => {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 6), material);
            m.position.set(x, h * 0.5, z);
            m.rotation.x = rx;
            m.rotation.z = rz;
            simpleGroup.add(m);
        };
        mk(totalH * 0.55, 0.03, 0.06, 0.35, 0.0, 0.11, 0.05);
        mk(totalH * 0.45, 0.025, 0.05, -0.25, -0.2, -0.10, -0.07);

        // LOD
        const lod = new THREE.LOD();
        lod.addLevel(detailedGroup, 0);
        lod.addLevel(midGroup, midLodDistance);
        lod.addLevel(simpleGroup, lodDistance);
        this.add(lod);
        this.lod = lod;

        this._detailedGroup = detailedGroup;
        this._midGroup = midGroup;
        this._simpleGroup = simpleGroup;
        this._lodDistance = lodDistance;
        this._midLodDistance = midLodDistance;
        this._pruneDepth = pruneDepth;

        this.updateSway = (t) => {
            if (!this._swayUniforms) return;
            this._swayUniforms.uTime.value = t;
        };
    }

    generateDeterministicLSystemString(axiom, rules, iterations) {
        let current = axiom;
        for (let i = 0; i < iterations; i++) {
            let next = '';
            for (const c of current) next += rules[c] || c;
            current = next;
        }
        return current;
    }

    buildCoral(lsystemString, geometry, material, length, angle, targetGroup) {
        const stack = [];
        const turtle = {
            position: new THREE.Vector3(0, 0, 0),
            quaternion: new THREE.Quaternion()
        };

        function randomAxis() {
            const axes = [
                new THREE.Vector3(1, 0, 0),
                new THREE.Vector3(0, 1, 0),
                new THREE.Vector3(0, 0, 1)
            ];
            return axes[Math.floor(Math.random() * axes.length)];
        }

        for (const c of lsystemString) {
            switch (c) {
                case 'F': {
                    const branch = new THREE.Mesh(geometry, material);
                    branch.applyQuaternion(turtle.quaternion);
                    branch.position.copy(turtle.position);

                    const dir = new THREE.Vector3(0, length/2, 0).applyQuaternion(turtle.quaternion);
                    if (dir.y < 0) dir.y *= -1;
                    turtle.position.add(dir);
                    branch.position.addScaledVector(dir, 0.5);
                    targetGroup.add(branch);
                    break;
                }

                case '+':
                case '-':
                case '&':
                case '^': {
                    const dir = (c === '+' || c === '&') ? 1 : -1;
                    const axis = randomAxis();
                    turtle.quaternion.multiply(
                        new THREE.Quaternion().setFromAxisAngle(axis, dir * angle)
                    );
                    break;
                }

                case '[':
                    stack.push({
                        position: turtle.position.clone(),
                        quaternion: turtle.quaternion.clone()
                    });
                    break;

                case ']':
                    const state = stack.pop();
                    if (state) {
                        turtle.position.copy(state.position);
                        turtle.quaternion.copy(state.quaternion);
                    }
                    break;

                default:
                    break;
            }
        }
    }

    buildCoralPruned(lsystemString, material, length, angle, targetGroup, maxDepth = 2) {
        const geomMid = new THREE.CylinderGeometry(0.02, 0.04, length, 6);
        const stack = [];
        let depth = 0;
        const turtle = {
            position: new THREE.Vector3(0, 0, 0),
            quaternion: new THREE.Quaternion()
        };
        function randomAxis() {
            const axes = [
                new THREE.Vector3(1, 0, 0),
                new THREE.Vector3(0, 1, 0),
                new THREE.Vector3(0, 0, 1)
            ];
            return axes[Math.floor(Math.random() * axes.length)];
        }

        for (const c of lsystemString) {
            switch (c) {
                case 'F': {
                    const dir = new THREE.Vector3(0, length/2, 0).applyQuaternion(turtle.quaternion);
                    if (dir.y < 0) dir.y *= -1;
                    const startPos = turtle.position.clone();
                    turtle.position.add(dir);

                    if (depth <= maxDepth) {
                        const branch = new THREE.Mesh(geomMid, material);
                        branch.applyQuaternion(turtle.quaternion);
                        branch.position.copy(startPos).addScaledVector(dir, 0.5);
                        targetGroup.add(branch);
                    }
                    break;
                }
                case '+':
                case '-':
                case '&':
                case '^': {
                    const dir = (c === '+' || c === '&') ? 1 : -1;
                    const axis = randomAxis();
                    turtle.quaternion.multiply(
                        new THREE.Quaternion().setFromAxisAngle(axis, dir * angle)
                    );
                    break;
                }
                case '[': {
                    stack.push({ position: turtle.position.clone(), quaternion: turtle.quaternion.clone(), depth });
                    depth++;
                    break;
                }
                case ']': {
                    const state = stack.pop();
                    if (state) {
                        turtle.position.copy(state.position);
                        turtle.quaternion.copy(state.quaternion);
                        depth = Math.max(0, state.depth - 1);
                    } else {
                        depth = Math.max(0, depth - 1);
                    }
                    break;
                }
                default: break;
            }
        }
    }
}
export { MyCoral2 };
