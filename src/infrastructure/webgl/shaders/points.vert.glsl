uniform sampler2D texturePosition;
uniform sampler2D fromColors;
uniform sampler2D toColors;
uniform float glow[GROUP_COUNT];
uniform vec2 viewport;
uniform vec3 stage;
uniform float pixelRatio;
uniform float grain;

varying vec3 tint;
varying float opacity;

const float SMALLEST = 1.5;
const float LARGEST = 3.0;
const float BRIGHTNESS = 2.4;

void main() {
  int side = textureSize(texturePosition, 0).x;
  ivec2 cell = ivec2(gl_VertexID % side, gl_VertexID / side);
  vec4 state = texelFetch(texturePosition, cell, 0);
  vec3 position = state.xyz;
  float heat = state.w;
  float reached = morph(cell);
  vec4 matter = mix(texelFetch(fromColors, cell, 0), texelFetch(toColors, cell, 0), reached);
  float fromGroup = texelFetch(fromPositions, cell, 0).w;
  float toGroup = texelFetch(toPositions, cell, 0).w;
  float group = reached < 0.5 ? fromGroup : toGroup;
  float lit = glow[clamp(int(group + 0.5), 0, GROUP_COUNT - 1)] + heat;

  float nearness = EYE / max(EYE - position.z, 0.5);
  vec2 pixel = stage.xy + vec2(position.x, -position.y) * stage.z * nearness;
  vec2 clip = pixel / viewport * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);

  float diameter = grain * matter.a * stage.z * pixelRatio * min(nearness, LARGEST) * (1.0 + 0.35 * lit);
  gl_PointSize = max(diameter, SMALLEST);
  float shrunk = min(diameter / SMALLEST, 1.0);
  float depth = clamp(0.62 + 0.5 * position.z, 0.12, 1.0);
  float peak = max(max(matter.r, max(matter.g, matter.b)), 0.001);
  float light = min(peak * BRIGHTNESS * (1.0 + 1.4 * lit), 1.0);
  tint = light * mix(matter.rgb / peak, vec3(1.0), min(0.4 * lit, 0.6));
  opacity = shrunk * shrunk * min(depth + 0.5 * lit, 1.0);
}
