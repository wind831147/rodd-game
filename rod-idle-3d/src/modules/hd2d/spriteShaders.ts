/**
 * Alpha of a baked sprite: 0 is empty, everything else is the depth of that pixel inside the
 * sprite frame (0.1 nearest, 1 farthest). It lets the flat sprite sort against the 3D world.
 */
export const SPRITE_ALPHA_TEST = 0.05;

export const FULLSCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Low-resolution render -> pixel art: fewer shades, dark outline, inner contour lines */
export const BAKE_FRAGMENT = /* glsl */ `
  uniform sampler2D uColor;
  uniform sampler2D uDepth;
  uniform float uContourStep;

  const float SOLID = 0.3;
  const float SHADES = 7.0;

  float solidAt(ivec2 p) {
    ivec2 size = textureSize(uColor, 0);
    if (p.x < 0 || p.y < 0 || p.x >= size.x || p.y >= size.y) return 0.0;
    return step(SOLID, texelFetch(uColor, p, 0).a);
  }

  float depthAt(ivec2 p) {
    float d = texelFetch(uDepth, p, 0).r;
    // Translucent parts write no depth: treat them as standing at the feet
    return d > 0.9999 ? 0.5 : d;
  }

  vec3 shade(ivec2 p) {
    vec4 texel = texelFetch(uColor, p, 0);
    // Blending over an empty target leaves the color multiplied by alpha
    vec3 color = texel.rgb / max(texel.a, 0.001);
    float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = max(vec3(0.0), mix(vec3(grey), color, 1.15));
    float value = max(max(color.r, color.g), color.b);
    float dither = (mod(float(p.x + p.y), 2.0) - 0.5) * 0.35;
    float level = floor(sqrt(value) * SHADES + 0.5 + dither) / SHADES;
    return color * (level * level) / max(value, 0.0001);
  }

  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    ivec2 offsets[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));

    if (solidAt(p) > 0.5) {
      float depth = depthAt(p);
      float contour = 0.0;
      for (int i = 0; i < 4; i++) {
        ivec2 q = p + offsets[i];
        if (solidAt(q) > 0.5 && depth - depthAt(q) > uContourStep) contour = 1.0;
      }
      gl_FragColor = vec4(shade(p) * mix(1.0, 0.45, contour), 0.1 + 0.9 * depth);
      return;
    }

    float nearest = 2.0;
    vec3 edge = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      ivec2 q = p + offsets[i];
      if (solidAt(q) < 0.5) continue;
      float d = depthAt(q);
      if (d < nearest) {
        nearest = d;
        edge = shade(q);
      }
    }
    if (nearest > 1.5) {
      gl_FragColor = vec4(0.0);
      return;
    }
    gl_FragColor = vec4(min(edge, vec3(1.0)) * 0.08 + vec3(0.006, 0.004, 0.014), 0.1 + 0.9 * nearest);
  }
`;

/** A quad parallel to the screen whose foot point sits exactly on the model's root */
export const SPRITE_VERTEX = /* glsl */ `
  uniform float uHalf;
  uniform float uFoot;
  varying vec2 vUv;
  varying vec3 vRoot;
  void main() {
    vUv = uv;
    vRoot = modelMatrix[3].xyz;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 world = vRoot + right * (position.x * uHalf) + up * (position.y * uHalf + uFoot);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

/** Writes the depth the 3D model would have had, so feet, rings and slashes overlap correctly */
export const SPRITE_FRAGMENT = /* glsl */ `
  uniform mat4 projectionMatrix;
  uniform sampler2D uMap;
  uniform vec3 uRight;
  uniform vec3 uUp;
  uniform vec3 uToCamera;
  uniform float uHalf;
  uniform float uCenter;
  uniform float uSpan;
  varying vec2 vUv;
  varying vec3 vRoot;

  // One sprite pixel covers some ground in front of the sole; without this the ground cuts it off
  const float FOOT_BIAS = 0.22;

  void main() {
    vec4 texel = texture2D(uMap, vUv);
    if (texel.a < ${SPRITE_ALPHA_TEST}) discard;
    vec2 offset = (vUv * 2.0 - 1.0) * uHalf;
    float behind = ((texel.a - 0.1) / 0.9 - 0.5) * 2.0 * uSpan;
    vec3 world = vRoot + vec3(0.0, uCenter, 0.0) + uRight * offset.x + uUp * offset.y
      + uToCamera * (FOOT_BIAS - behind);
    vec4 clip = projectionMatrix * viewMatrix * vec4(world, 1.0);
    // Alpha 0: not a see-through effect, see keepFocusAlpha
    gl_FragColor = vec4(texel.rgb, 0.0);
    gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
  }
`;

/** Soft contact shadow in three hard steps */
export const BLOB_FRAGMENT = /* glsl */ `
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    vec2 cell = (floor(vUv * 24.0) + 0.5) / 24.0;
    float r = length(cell * 2.0 - 1.0);
    float a = r < 0.5 ? 1.0 : r < 0.75 ? 0.6 : r < 1.0 ? 0.28 : 0.0;
    if (a <= 0.0) discard;
    gl_FragColor = vec4(0.02, 0.03, 0.07, a * uStrength);
  }
`;

export const BLOB_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
