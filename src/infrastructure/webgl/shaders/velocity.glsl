uniform vec3 burstOrigin;
uniform float burstStrength;
uniform vec3 pointer;
uniform bool pointing;

const float STIFFNESS = 46.0;
const float DAMPING = 6.0;
const float FALL_DAMPING = 0.7;
const vec3 GRAVITY = vec3(0.0, -4.5, 0.0);
const float TURBULENCE = 20.0;
const float FALL_TURBULENCE = 1.6;
const float POINTER_PUSH = 22.0;
const float POINTER_RADIUS = 0.2;
const float BURST_SPEED = 11.0;
const float DAZE_RECOVERY = 2.6;
const float PI = 3.14159265;

vec3 curlNoise(vec3 p) {
  vec3 corner = floor(p);
  vec3 f = p - corner;
  vec3 ease = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec3 slope = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec3 first = vec3(0.0);
  vec3 second = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    ivec3 offset = ivec3(i, i >> 1, i >> 2) & 1;
    vec3 side = vec3(offset);
    vec3 weight = mix(1.0 - ease, ease, side);
    vec3 change = mix(-slope, slope, side);
    vec3 gradient = vec3(
      change.x * weight.y * weight.z,
      weight.x * change.y * weight.z,
      weight.x * weight.y * change.z
    );
    vec3 potential = chances(uvec3(ivec3(corner) + offset + 4096)) * 2.0 - 1.0;
    first += gradient * potential.x;
    second += gradient * potential.y;
  }
  return cross(first, second);
}

vec3 pointerPush(vec3 position) {
  if (!pointing) return vec3(0.0);
  vec3 away = (position - pointer) * vec3(1.0, 1.0, 0.5);
  float range = length(away);
  return away / (range + 0.001) * POINTER_PUSH * exp(-pow(range / POINTER_RADIUS, 2.0));
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  if (settling) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec4 state = texelFetch(textureVelocity, cell, 0);
  vec3 velocity = state.xyz;
  float daze = state.w * exp(-DAZE_RECOVERY * dt);
  vec3 position = moved(cell, texelFetch(texturePosition, cell, 0).xyz, state);
  vec3 traits = character(cell);
  bool released = isReleased(cell);

  vec3 force;
  float damping = DAMPING;
  float turbulence = TURBULENCE * sin(progress * PI);
  if (released) {
    force = GRAVITY;
    damping = FALL_DAMPING * mix(0.5, 5.0, traits.y);
    turbulence = FALL_TURBULENCE;
  } else {
    vec3 target = rotate(transformRotation, homeOf(cell)) + transformOffset;
    force = (target - position) * STIFFNESS * mix(0.7, 1.3, traits.y) * gripOf(daze);
  }
  if (turbulence > 0.01) force += curlNoise(position * 1.7 + time * 0.1) * turbulence;
  force += pointerPush(position);

  velocity = (velocity + force * dt) * exp(-damping * dt);

  if (burstStrength > 0.0) {
    vec3 away = position - burstOrigin;
    float reach = 1.0 / (1.0 + 0.35 * dot(away, away));
    vec3 scatter = chances(uvec3(cell, 23)) * 2.0 - 1.0;
    vec3 direction = normalize(away + scatter * 0.45 + 0.0001);
    velocity += direction * burstStrength * BURST_SPEED * reach * mix(0.45, 1.6, traits.z * traits.z);
    daze = max(daze, min(1.0, burstStrength * reach * 1.3));
  }

  if (released && position.y <= floorUnder(cell)) {
    velocity = vec3(velocity.x * 0.86, abs(velocity.y) * 0.25, velocity.z * 0.86);
  }
  gl_FragColor = vec4(velocity, daze);
}
