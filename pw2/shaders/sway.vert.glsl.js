// GLSL snippets for sway deformation in the vertex shader
// Exported as ES module strings to keep compatibility without a bundler.

export const swayUniformsGLSL = `
uniform float uTime; 
uniform float uAmp; 
uniform float uSpeed; 
uniform float uFreq; 
uniform float uPhase; 
uniform vec2  uWindDir; 
uniform float uMaxY;`;

export const swayBeginVertexGLSL = `
// sway deformation based on world height
vec3 worldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
float h = clamp(worldPos.y / max(uMaxY, 0.0001), 0.0, 1.0);
float s = sin(uTime * uSpeed + uPhase + worldPos.y * uFreq) * uAmp * h;
transformed.x += uWindDir.x * s;
transformed.z += uWindDir.y * s;`;
