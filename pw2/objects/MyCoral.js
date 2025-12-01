import * as THREE from 'three';
import { setupSway, applySwayToMeshes } from '../shaders/Sway.js';

// --- Stochastic L-System Rules ---
const stochasticRules = {
    'X': [
        { prob: 0.55, rule: 'F&[+X]F[-X]^X' },
        { prob: 0.25, rule: 'F[+X][-X]FX' },
        { prob: 0.15, rule: 'F&[+X]X' },
        { prob: 0.05, rule: 'F' }
    ],
    'F': [
        { prob: 0.70, rule: 'FF' },
        { prob: 0.20, rule: 'F'  },
        { prob: 0.10, rule: 'F[+F][-F]' }
    ]
};

function applyStochasticRule(char, rules) {
    if (!rules[char]) return char;

    const random = Math.random();
    let cumulative = 0;
    for (const r of rules[char]) {
        cumulative += r.prob;
        if (random <= cumulative) return r.rule;
    }
    return char;
}

function generateLSystemString(axiom, rules, iterations) {
    let current = axiom;
    for (let i = 0; i < iterations; i++) {
        let next = '';
        for (const c of current) next += applyStochasticRule(c, rules);
        current = next;
    }
    return current;
}

class MyCoral extends THREE.Object3D {
    constructor(params = {}) {
        super();

        const {
            axiom = 'X',
            iterations = 4,
            length = 0.4,
            angle = Math.PI / 6,
            lodDistance = 30,
            midLodDistance = 10,
            pruneDepth = 1,
            // sway params
            swayAmp = 0.06,        // amplitude in world units
            swaySpeed = 0.8,       // speed factor
            swayFreq = 1.5         // vertical frequency (radians per world unit)
        } = params;

        const geometry = new THREE.CylinderGeometry(0.015, 0.025, length, 8);
        const material = new THREE.MeshStandardMaterial({
            color: 0xff8855,
            roughness: 0.75,
            metalness: 0.2
        });

        // Load coral albedo texture with mipmaps and trilinear filtering to avoid aliasing
        try {
            const loader = new THREE.TextureLoader();
            loader.load('textures/coral.jpeg', tex => {
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                tex.generateMipmaps = true;
                tex.minFilter = THREE.LinearMipmapLinearFilter;
                tex.magFilter = THREE.LinearFilter;
                // safe default anisotropy; if you have renderer reference, set to renderer.capabilities.getMaxAnisotropy()
                tex.anisotropy = 4;
                // color textures should use sRGB encoding for correct brightness (if supported)
                if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
                material.map = tex;
                material.needsUpdate = true;
            });
        } catch (e) {
            // ignore texture load failures in environments without assets
        }

        // setup sway using reusable shader module
        this._swayUniforms = setupSway(material, {
            amp: swayAmp,
            speed: swaySpeed,
            freq: swayFreq,
            iterations,
            length
        });

        const lsystemString = generateLSystemString(axiom, stochasticRules, iterations);

        // detalhado
        const detailedGroup = new THREE.Group();
        this.buildCoral(lsystemString, geometry, material, length, angle, detailedGroup);

        // intermédio (pruned): mantém apenas tronco + ramos principais
        const midGroup = new THREE.Group();
        this.buildCoralPruned(lsystemString, material, length, angle, midGroup, pruneDepth);

        // simples (proxy de blocos)
        const simpleGroup = new THREE.Group();
        const totalH = Math.max(0.3, iterations * length * 0.8);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.10, totalH, 6), material);
        trunk.position.y = totalH * 0.5;
        simpleGroup.add(trunk);
        const makeBranch = (h, rTop, rBot, tiltX, tiltZ, x, z) => {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 6), material);
            m.position.set(x, h * 0.5, z);
            m.rotation.x = tiltX;
            m.rotation.z = tiltZ;
            simpleGroup.add(m);
        };
        makeBranch(totalH * 0.6, 0.03, 0.06, 0.4, 0.1, 0.12, 0.06);
        makeBranch(totalH * 0.5, 0.025, 0.05, -0.3, -0.2, -0.10, -0.08);
        makeBranch(totalH * 0.45, 0.02, 0.045, 0.2, -0.35, 0.05, -0.12);
        
        // Apply customDepthMaterial to all meshes for shadow animation
        applySwayToMeshes(detailedGroup, this._swayUniforms);
        applySwayToMeshes(midGroup, this._swayUniforms);
        applySwayToMeshes(simpleGroup, this._swayUniforms);
        
        // LOD
        const lod = new THREE.LOD();
        lod.addLevel(detailedGroup, 0);
        lod.addLevel(midGroup, midLodDistance);
        lod.addLevel(simpleGroup, lodDistance);
        this.add(lod);
        this.lod = lod;

        // refs
        this._detailedGroup = detailedGroup;
        this._midGroup = midGroup;
        this._simpleGroup = simpleGroup;
        this._lodDistance = lodDistance;
        this._midLodDistance = midLodDistance;
        this._pruneDepth = pruneDepth;

        // expose an updater for animation loop
        this.updateSway = (t) => {
            if (!this._swayUniforms) return;
            this._swayUniforms.uTime.value = t;
        };
    }

    buildCoral(lsystemString, geometry, material, length, angle, targetGroup) {
        const stack = [];
        const turtle = {
            position: new THREE.Vector3(0, 0, 0),
            quaternion: new THREE.Quaternion()
        };


        // random axis helper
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

                    // move forward (com crescimento ascendente)
                    const dir = new THREE.Vector3(0, length/2, 0).applyQuaternion(turtle.quaternion);
                    if (dir.y < 0) dir.y *= -1; // garante crescimento para cima
                    turtle.position.add(dir);

                    // coloca o ramo a meio do segmento
                    branch.position.addScaledVector(dir, 0.5);
                    targetGroup.add(branch);
                    break;
                }

                // Rotação em eixo aleatório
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

    buildCoralPruned(lsystemString, material, length, angle, targetGroup, maxDepth = 1) {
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
                    depth = depth + 1;
                    break;
                }
                case ']': {
                    const state = stack.pop();
                    if (state) {
                        turtle.position.copy(state.position);
                        turtle.quaternion.copy(state.quaternion);
                        depth = state.depth;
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
export { MyCoral };