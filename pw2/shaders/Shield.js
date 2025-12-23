import * as THREE from 'three';
import { shieldVertexShader } from './shield.vert.glsl.js';
import { shieldFragmentShader } from './shield.frag.glsl.js';


export function createShieldMaterial(options = {}) {
    const {
        color = new THREE.Color(0x00ffff),
        c = 0.1,           // Fresnel coefficient
        p = 1.4,           // Fresnel power
        pulseSpeed = 2.0,
        pulseIntensity = 0.15,
        side = THREE.BackSide,
        blending = THREE.AdditiveBlending
    } = options;

    const uniforms = {
        uGlowColor: { value: color },
        uC: { value: c },
        uP: { value: p },
        uTime: { value: 0 },
        uPulseSpeed: { value: pulseSpeed },
        uPulseIntensity: { value: pulseIntensity }
    };

    const material = new THREE.ShaderMaterial({
        uniforms: uniforms,
        vertexShader: shieldVertexShader,
        fragmentShader: shieldFragmentShader,
        side: side,
        blending: blending,
        transparent: true,
        depthWrite: false
    });

    return material;
}


function createCapsuleGeometry(radius, length, capSegments = 16, radialSegments = 32) {
    const halfLength = length / 2;

    // Cria o cilindro central
    const cylinderGeom = new THREE.CylinderGeometry(radius, radius, length, radialSegments, 1, true);

    // Cria as tampas esféricas
    const topCapGeom = new THREE.SphereGeometry(radius, radialSegments, capSegments, 0, Math.PI * 2, 0, Math.PI / 2);
    const bottomCapGeom = new THREE.SphereGeometry(radius, radialSegments, capSegments, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);

    // Posiciona as tampas
    topCapGeom.translate(0, halfLength, 0);
    bottomCapGeom.translate(0, -halfLength, 0);

    // Junta as geometrias
    const geometries = [cylinderGeom, topCapGeom, bottomCapGeom];
    const capsuleGeom = new THREE.BufferGeometry();

    // Manually merge (simple approach)
    let totalVertices = 0;
    let totalIndices = 0;
    geometries.forEach(g => {
        totalVertices += g.attributes.position.count;
        if (g.index) totalIndices += g.index.count;
    });
    
    const positions = new Float32Array(totalVertices * 3);
    const normals = new Float32Array(totalVertices * 3);
    const indices = [];
    
    let vertexOffset = 0;
    let indexOffset = 0;
    
    geometries.forEach(g => {
        const pos = g.attributes.position.array;
        const norm = g.attributes.normal.array;
        
        for (let i = 0; i < pos.length; i++) {
            positions[vertexOffset * 3 + i] = pos[i];
            normals[vertexOffset * 3 + i] = norm[i];
        }
        
        if (g.index) {
            const idx = g.index.array;
            for (let i = 0; i < idx.length; i++) {
                indices.push(idx[i] + vertexOffset);
            }
        }
        
        vertexOffset += g.attributes.position.count;
    });
    
    capsuleGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    capsuleGeom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    capsuleGeom.setIndex(indices);
    
    return capsuleGeom;
}


export function createShieldMesh(targetObject, options = {}) {
    const {
        padding = 0.4,      // Extra space around the object
        color = 0x00ffff,
        segments = 32
    } = options;

    // Compute bounding box and center ignoring bubbles
    const box = new THREE.Box3();
    const tempBox = new THREE.Box3();
    const tempMatrix = new THREE.Matrix4();
    targetObject.updateMatrixWorld(true);
    const inverseWorld = new THREE.Matrix4().copy(targetObject.matrixWorld).invert();
    let first = true;
    targetObject.traverse((child) => {
        if (child.type === 'MyBubbleGroup' || (child.constructor && child.constructor.name === 'MyBubbleGroup')) {
            return;
        }
        if (child.isMesh && child.geometry) {
            const geom = child.geometry;
            if (!geom.boundingBox) {
                geom.computeBoundingBox();
            }
            tempBox.copy(geom.boundingBox);
            tempMatrix.multiplyMatrices(inverseWorld, child.matrixWorld);
            tempBox.applyMatrix4(tempMatrix);
            if (first) {
                box.copy(tempBox);
                first = false;
            } else {
                box.union(tempBox);
            }
        }
    });
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);

    // Determine capsule dimensions based on bounding box
    // The submarine is elongated along X axis
    const lengthX = size.x;
    const radius = Math.max(size.y, size.z) / 2 + padding;
    // Garante que o raio não é maior que metade do comprimento útil
    const maxRadius = Math.max(0.05, (lengthX - padding * 2) * 0.5);
    const finalRadius = Math.min(radius, maxRadius);
    const capsuleLength = Math.max(0.001, lengthX - finalRadius * 2);

    // Create capsule geometry oriented along Y, then rotate to X
    const capsuleGeom = createCapsuleGeometry(finalRadius, capsuleLength, 16, segments);
    // Rotate to align with X axis (submarine's main axis)
    capsuleGeom.rotateZ(Math.PI / 2);

    // Create shield material
    const shieldMaterial = createShieldMaterial({
        color: new THREE.Color(color),
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending
    });

    const shieldMesh = new THREE.Mesh(capsuleGeom, shieldMaterial);
    // Position at center of target (relative to target's local origin)
    shieldMesh.position.set(-1, 0, 0);
    // Store reference to uniforms for animation updates
    shieldMesh.shieldUniforms = shieldMaterial.uniforms;
    return shieldMesh;
}

// Compute a bounding box in the *local* space of the target object, ignoring bubbles
function computeLocalBoundingBox(targetObject) {
    const box = new THREE.Box3();
    const tempBox = new THREE.Box3();
    const tempMatrix = new THREE.Matrix4();

    // Ensure matrices are up to date
    targetObject.updateMatrixWorld(true);

    // Transform children from world space back into the target's local space
    const inverseWorld = new THREE.Matrix4().copy(targetObject.matrixWorld).invert();

    targetObject.traverse((child) => {
        // Ignore bubbles and other particle groups by class name
        if (child.type === 'MyBubbleGroup' || (child.constructor && child.constructor.name === 'MyBubbleGroup')) {
            return;
        }
        if (child.isMesh && child.geometry) {
            const geom = child.geometry;
            if (!geom.boundingBox) {
                geom.computeBoundingBox();
            }
            tempBox.copy(geom.boundingBox);
            // child.matrixWorld -> target local space
            tempMatrix.multiplyMatrices(inverseWorld, child.matrixWorld);
            tempBox.applyMatrix4(tempMatrix);
            box.union(tempBox);
        }
    });
    return box;
}


export function updateShield(shieldMesh, time) {
    if (shieldMesh && shieldMesh.shieldUniforms) {
        shieldMesh.shieldUniforms.uTime.value = time;
    }
}
