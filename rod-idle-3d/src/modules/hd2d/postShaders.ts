/** Half-size copy. Alpha is how far out of focus the pixel is, 0 to 1 */
export const FOCUS_FRAGMENT = /* glsl */ `
  uniform sampler2D uScene;
  uniform sampler2D uDepth;
  uniform float uNear;
  uniform float uFar;
  uniform float uFocus;
  varying vec2 vUv;

  float blurAt(vec2 uv) {
    float z = texture2D(uDepth, uv).r * 2.0 - 1.0;
    float distance = 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)) - uFocus;
    return distance > 0.0 ? smoothstep(4.2, 11.0, distance) : smoothstep(3.6, 7.5, -distance);
  }

  void main() {
    vec4 color = texture2D(uScene, vUv);
    // Alpha is the share of see-through effects: they stay sharp whatever lies behind them
    float effect = smoothstep(0.05, 0.3, color.a);
    // Bright specks would flicker once they are spread out
    gl_FragColor = vec4(min(color.rgb, vec3(8.0)), blurAt(vUv) * (1.0 - effect));
  }
`;

/** Disc blur. Sharp pixels are left out, so the fighters do not smear into the background */
export const LENS_FRAGMENT = /* glsl */ `
  uniform sampler2D uSource;
  uniform vec2 uRadius;
  varying vec2 vUv;
  void main() {
    vec4 center = texture2D(uSource, vUv);
    vec3 sum = center.rgb;
    float total = 1.0;
    for (int i = 1; i < TAPS; i++) {
      float angle = float(i) * 2.39996;
      float r = sqrt(float(i) / float(TAPS));
      vec4 tap = texture2D(uSource, vUv + vec2(cos(angle), sin(angle)) * r * uRadius * center.a);
      float weight = 0.02 + smoothstep(0.0, 0.35, tap.a);
      sum += tap.rgb * weight;
      total += weight;
    }
    gl_FragColor = vec4(sum / total, center.a);
  }
`;

export const BRIGHT_FRAGMENT = /* glsl */ `
  uniform sampler2D uSource;
  varying vec2 vUv;
  void main() {
    vec3 color = texture2D(uSource, vUv).rgb;
    float value = max(max(color.r, color.g), color.b);
    gl_FragColor = vec4(color * smoothstep(1.1, 2.6, value), 1.0);
  }
`;

export const GLOW_FRAGMENT = /* glsl */ `
  uniform sampler2D uSource;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec3 sum = texture2D(uSource, vUv).rgb * 0.2270;
    sum += (texture2D(uSource, vUv + uStep * 1.3846).rgb + texture2D(uSource, vUv - uStep * 1.3846).rgb) * 0.3162;
    sum += (texture2D(uSource, vUv + uStep * 3.2308).rgb + texture2D(uSource, vUv - uStep * 3.2308).rgb) * 0.0703;
    gl_FragColor = vec4(sum, 1.0);
  }
`;

/** Joins everything, warms the picture, darkens the corners. The renderer adds film curve and sRGB */
export const FINAL_FRAGMENT = /* glsl */ `
  uniform sampler2D uScene;
  uniform sampler2D uLens;
  uniform sampler2D uGlowNear;
  uniform sampler2D uGlowFar;
  varying vec2 vUv;
  void main() {
    vec4 lens = texture2D(uLens, vUv);
    vec3 color = mix(texture2D(uScene, vUv).rgb, lens.rgb, smoothstep(0.02, 0.3, lens.a));
    color += texture2D(uGlowNear, vUv).rgb * 0.28 + texture2D(uGlowFar, vUv).rgb * 0.34;
    color *= vec3(1.05, 1.0, 0.93);
    float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = max(vec3(0.0), mix(vec3(grey), color, 1.1));
    color *= 1.0 - 0.42 * smoothstep(0.42, 0.95, length((vUv - 0.5) * vec2(1.15, 1.0)) * 1.25);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
