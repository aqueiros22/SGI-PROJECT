import * as THREE from 'three';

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
            angle = Math.PI / 6
        } = params;

        const geometry = new THREE.CylinderGeometry(0.015, 0.025, length, 8);
        const material = new THREE.MeshStandardMaterial({
            color: 0xff8855,
            roughness: 0.75,
            metalness: 0.2
        });

        const lsystemString = generateLSystemString(axiom, stochasticRules, iterations);
        this.buildCoral(lsystemString, geometry, material, length, angle);
    }

    buildCoral(lsystemString, geometry, material, length, angle) {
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
                    this.add(branch);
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
}
export { MyCoral };