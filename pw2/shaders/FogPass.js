import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { fogVertexShader } from './fog.vert.glsl.js';
import { fogFragmentShader } from './fog.frag.glsl.js';

import * as THREE from 'three';

export function createFogPass(fogColor = 0x3a6ea5, fogDensity = 0.045) {
    return new ShaderPass({
        uniforms: {
            tDiffuse: { value: null },
            fogColor: { value: new THREE.Color(fogColor) },
            fogDensity: { value: fogDensity }
        },
        vertexShader: fogVertexShader,
        fragmentShader: fogFragmentShader
    });
}
