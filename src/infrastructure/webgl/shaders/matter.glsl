uniform sampler2D fromPositions;
uniform sampler2D toPositions;
uniform float progress;

vec3 chances(uvec3 seed) {
  uvec3 v = seed * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return vec3(v >> 8u) / 16777216.0;
}

vec3 character(ivec2 cell) {
  return chances(uvec3(cell, 7));
}

float morph(ivec2 cell) {
  float delay = character(cell).x * 0.4;
  return smoothstep(delay, delay + 0.6, progress);
}
