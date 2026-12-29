uniform vec4 zones[ZONE_COUNT];
uniform vec2 viewport;
uniform float edge;

varying vec2 inside;
varying vec2 halfSize;

void main() {
  vec4 zone = zones[gl_InstanceID];
  halfSize = zone.zw * 0.5 + edge;
  inside = position.xy * 2.0 * halfSize;
  vec2 pixel = zone.xy + zone.zw * 0.5 + inside;
  vec2 clip = pixel / viewport * 2.0 - 1.0;
  gl_Position = zone.w > 0.0 ? vec4(clip.x, -clip.y, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);
}
