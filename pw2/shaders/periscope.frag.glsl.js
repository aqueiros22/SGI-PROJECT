export const periscopeFragmentShader = `
uniform sampler2D tDiffuse;        // Scene render
uniform sampler2D tDirt;           // Lens scratches/dirt texture
uniform sampler2D tCrosshair;      // Crosshair texture
uniform float uVignetteRadius;     // Inner radius of vignette (0-1)
uniform float uVignetteSoftness;   // Softness of vignette edge
uniform float uBorderWidth;        // Width of black border
uniform vec3 uTintColor;           // Color tint (greenish/yellowish)
uniform float uTintStrength;       // Tint intensity (0-1)
uniform float uDirtOpacity;        // Dirt/scratches opacity
uniform float uTime;               // For subtle animation effects

varying vec2 vUv;

void main() {
    // Center UV coordinates (-1 to 1)
    vec2 centeredUv = vUv * 2.0 - 1.0;
    float dist = length(centeredUv);
    
    // Circular clip with soft border
    float clipRadius = uVignetteRadius;
    float borderOuter = clipRadius + uBorderWidth;
    
    // Create circular mask
    float circleMask = 1.0 - smoothstep(clipRadius - uVignetteSoftness, clipRadius, dist);
    float borderMask = 1.0 - smoothstep(clipRadius, borderOuter, dist);
    
    // Sample scene
    vec4 sceneColor = texture2D(tDiffuse, vUv);
    
    // Apply greenish/yellowish tint (periscope look)
    vec3 tintedColor = mix(sceneColor.rgb, sceneColor.rgb * uTintColor, uTintStrength);
    
    // Add subtle scan line effect
    float scanLine = sin(vUv.y * 800.0 + uTime * 2.0) * 0.02 + 1.0;
    tintedColor *= scanLine;
    
    // Sample dirt/scratches texture
    vec4 dirtColor = texture2D(tDirt, vUv);
    tintedColor = mix(tintedColor, tintedColor * (1.0 - dirtColor.r * 0.3), uDirtOpacity);
    // Add dirt as overlay
    tintedColor += dirtColor.rgb * dirtColor.a * uDirtOpacity * 0.15;
    
    // Sample crosshair (centered)
    vec4 crosshairColor = texture2D(tCrosshair, vUv);
    
    // Vignette darkening towards edges (inside the circle)
    float vignette = 1.0 - smoothstep(0.0, clipRadius, dist * 0.7);
    vignette = mix(1.0, vignette, 0.4); // Subtle vignette
    tintedColor *= vignette;
    
    // Combine: scene with effects inside circle, black border, black outside
    vec3 finalColor = tintedColor * circleMask;
    
    // Add crosshair on top (only inside circle)
    finalColor = mix(finalColor, crosshairColor.rgb, crosshairColor.a * circleMask);
    
    // Black border ring
    float borderRing = borderMask * (1.0 - circleMask);
    finalColor = mix(finalColor, vec3(0.0), borderRing);
    
    // Outside circle is black
    float outsideMask = 1.0 - borderMask;
    finalColor = mix(finalColor, vec3(0.0), outsideMask);
    
    gl_FragColor = vec4(finalColor, 1.0);
}
`;
