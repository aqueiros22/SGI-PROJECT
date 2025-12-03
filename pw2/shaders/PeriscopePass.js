import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { periscopeVertexShader } from './periscope.vert.glsl.js';
import { periscopeFragmentShader } from './periscope.frag.glsl.js';


class PeriscopePass extends Pass {
    constructor(options = {}) {
        super();

        const {
            vignetteRadius = 0.85,
            vignetteSoftness = 0.05,
            borderWidth = 0.08,
            tintColor = new THREE.Color(0.7, 1.0, 0.6),  // Greenish tint
            tintStrength = 0.4,
            dirtOpacity = 0.5
        } = options;

        this.uniforms = {
            tDiffuse: { value: null },
            tDirt: { value: null },
            tCrosshair: { value: null },
            uVignetteRadius: { value: vignetteRadius },
            uVignetteSoftness: { value: vignetteSoftness },
            uBorderWidth: { value: borderWidth },
            uTintColor: { value: tintColor },
            uTintStrength: { value: tintStrength },
            uDirtOpacity: { value: dirtOpacity },
            uTime: { value: 0 }
        };

        this.material = new THREE.ShaderMaterial({
            uniforms: this.uniforms,
            vertexShader: periscopeVertexShader,
            fragmentShader: periscopeFragmentShader,
            transparent: false
        });

        this.fsQuad = new FullScreenQuad(this.material);

        // Load textures
        const textureLoader = new THREE.TextureLoader();
        
        // Load dirt/scratches texture
        textureLoader.load('textures/lens_dirt.png', (texture) => {
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            this.uniforms.tDirt.value = texture;
        });

        // Load crosshair texture
        textureLoader.load('textures/crosshair.png', (texture) => {
            this.uniforms.tCrosshair.value = texture;
        });
    }

    render(renderer, writeBuffer, readBuffer) {
        this.uniforms.tDiffuse.value = readBuffer.texture;
        this.uniforms.uTime.value = performance.now() / 1000;

        if (this.renderToScreen) {
            renderer.setRenderTarget(null);
            this.fsQuad.render(renderer);
        } else {
            renderer.setRenderTarget(writeBuffer);
            if (this.clear) renderer.clear();
            this.fsQuad.render(renderer);
        }
    }

    dispose() {
        this.material.dispose();
        this.fsQuad.dispose();
    }
}

export { PeriscopePass };
