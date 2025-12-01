import * as THREE from 'three';
import { swayUniformsGLSL, swayBeginVertexGLSL } from './sway.vert.glsl.js';

// Create a consistent uniforms object used by all materials with sway.
export function createSwayUniforms({
  amp = 0.06,
  speed = 1.35,
  freq = 1.5,
  iterations = 4,
  length = 0.4,
  windAngle = Math.random() * Math.PI * 2,
  phase = Math.random() * Math.PI * 2
} = {}) {
  const maxY = Math.max(0.3, iterations * length);
  const windDir = new THREE.Vector2(Math.cos(windAngle), Math.sin(windAngle));
  return {
    uTime: { value: 0 },
    uAmp: { value: amp },
    uSpeed: { value: speed },
    uFreq: { value: freq },
    uPhase: { value: phase },
    uWindDir: { value: windDir },
    uMaxY: { value: maxY }
  };
}

// Attach sway deformation to a MeshStandardMaterial via onBeforeCompile, using external GLSL snippets.
export function applySwayToMaterial(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAmp = uniforms.uAmp;
    shader.uniforms.uSpeed = uniforms.uSpeed;
    shader.uniforms.uFreq = uniforms.uFreq;
    shader.uniforms.uPhase = uniforms.uPhase;
    shader.uniforms.uWindDir = uniforms.uWindDir;
    shader.uniforms.uMaxY = uniforms.uMaxY;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${swayUniformsGLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${swayBeginVertexGLSL}`);
  };
  material.needsUpdate = true;
  
  // Also apply to custom depth material for shadows
  const depthMaterial = new THREE.MeshDepthMaterial();
  depthMaterial.depthPacking = THREE.RGBADepthPacking;
  depthMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAmp = uniforms.uAmp;
    shader.uniforms.uSpeed = uniforms.uSpeed;
    shader.uniforms.uFreq = uniforms.uFreq;
    shader.uniforms.uPhase = uniforms.uPhase;
    shader.uniforms.uWindDir = uniforms.uWindDir;
    shader.uniforms.uMaxY = uniforms.uMaxY;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${swayUniformsGLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${swayBeginVertexGLSL}`);
  };
  material.customDepthMaterial = depthMaterial;
  
  return material;
}

// Convenience: set up uniforms and apply to a material in one call. Returns the uniforms object.
export function setupSway(material, options = {}) {
  const uniforms = createSwayUniforms(options);
  applySwayToMaterial(material, uniforms);
  return uniforms;
}

// Apply sway to all meshes in an object/group (useful for ensuring customDepthMaterial is applied)
export function applySwayToMeshes(object, uniforms) {
  object.traverse((child) => {
    if (child.isMesh && child.material) {
      // Ensure the material has the customDepthMaterial
      if (child.material.customDepthMaterial) {
        child.customDepthMaterial = child.material.customDepthMaterial;
      }
    }
  });
}
