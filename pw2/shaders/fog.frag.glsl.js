export const fogFragmentShader = `
    uniform sampler2D tDiffuse;
    uniform vec3 fogColor;
    uniform float fogDensity;
    varying vec3 vWorldPosition;
    void main() {
        vec2 uv = gl_FragCoord.xy / vec2(textureSize(tDiffuse, 0));
        vec4 sceneColor = texture2D(tDiffuse, uv);
        // Gradiente vertical: mais fog no fundo, menos no topo
        float fogFactor = smoothstep(0.15, 0.95, uv.y) * fogDensity *  20.0;
        fogFactor = clamp(fogFactor, 0.0, 1.0);
        gl_FragColor = vec4(mix(sceneColor.rgb, fogColor, fogFactor), sceneColor.a);
    }
`;
