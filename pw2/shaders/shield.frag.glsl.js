export const shieldFragmentShader = `
uniform vec3 uGlowColor;
uniform float uC;        // Fresnel coefficient (controls falloff)
uniform float uP;        // Fresnel power (controls edge sharpness)
uniform float uTime;
uniform float uPulseSpeed;
uniform float uPulseIntensity;

varying vec3 vNormal;
varying vec3 vPositionWorld;

void main() {
    // Calculate view direction
    vec3 viewDirection = normalize(cameraPosition - vPositionWorld);
    
    // Fresnel effect: stronger glow at edges (where normal is perpendicular to view)
    float fresnel = uC + (1.0 - uC) * pow(1.0 - abs(dot(viewDirection, vNormal)), uP);
    
    // Add pulsing effect
    float pulse = 1.0 + sin(uTime * uPulseSpeed) * uPulseIntensity;
    
    // Add subtle noise/shimmer based on position and time
    float shimmer = 0.9 + 0.1 * sin(vPositionWorld.x * 10.0 + uTime * 2.0) 
                        * sin(vPositionWorld.y * 10.0 + uTime * 1.5)
                        * sin(vPositionWorld.z * 10.0 + uTime * 1.8);
    
    float alpha = fresnel * pulse * shimmer;
    
    // Clamp alpha to reasonable range
    alpha = clamp(alpha, 0.0, 1.0);
    
    gl_FragColor = vec4(uGlowColor, alpha);
}
`;
