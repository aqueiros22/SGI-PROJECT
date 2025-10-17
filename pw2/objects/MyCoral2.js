import * as THREE from 'three';

class MyCoral2 extends THREE.Object3D {
    constructor(params = {}) {
        super();

        // parâmetros específicos para esta variante
        const {
            axiom = 'X',
            iterations = 10,
            length = 0.5,
            angle = THREE.MathUtils.degToRad(15)
        } = params;

        const geometry = new THREE.CylinderGeometry(0.015, 0.025, length, 8);
        const material = new THREE.MeshStandardMaterial({
            color: 0xff8855,
            roughness: 0.75,
            metalness: 0.2
        });

        // regra determinística
        const deterministicRules = {
            'X': 'F[-X][+X]',
            'F': 'F'
        };

        const lsystemString = this.generateDeterministicLSystemString(axiom, deterministicRules, iterations);
        this.buildCoral(lsystemString, geometry, material, length, angle);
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

    buildCoral(lsystemString, geometry, material, length, angle) {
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
                    this.add(branch);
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
}

export { MyCoral2 };
