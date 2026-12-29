uniform vec4 transformRotation;
uniform vec3 transformOffset;
uniform vec4 previousRotation;
uniform vec3 previousOffset;
uniform sampler2D release;
uniform bool releasing;
uniform bool settling;
uniform float wave;
uniform float time;
uniform float dt;

vec3 rotate(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

vec3 homeOf(ivec2 cell) {
  vec3 home = mix(texelFetch(fromPositions, cell, 0).xyz, texelFetch(toPositions, cell, 0).xyz, morph(cell));
  home.z += wave * sin(home.x * 3.6 + home.y * 1.4 - time * 2.4);
  return home;
}

bool isReleased(ivec2 cell) {
  return releasing && texelFetch(release, cell, 0).r > 0.0;
}

float floorUnder(ivec2 cell) {
  float layer = character(cell).z;
  return -1.3 + 0.2 * layer * layer * layer;
}

float gripOf(float daze) {
  return (1.0 - daze) * (1.0 - daze);
}

// Held matter turns with its shape as one solid body, however fast. Its own velocity comes on top.
vec3 carriedBy(vec3 home, float daze) {
  vec3 target = rotate(transformRotation, home) + transformOffset;
  return (target - rotate(previousRotation, home) - previousOffset) * gripOf(daze);
}

vec3 moved(ivec2 cell, vec3 position, vec4 motion) {
  vec3 next = position + motion.xyz * dt;
  return isReleased(cell) ? next : next + carriedBy(homeOf(cell), motion.w);
}
