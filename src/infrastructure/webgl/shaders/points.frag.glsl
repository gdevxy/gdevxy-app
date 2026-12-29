varying vec3 tint;
varying float opacity;

const float HEAT = 0.3;

float peakOf(vec3 color) {
  return max(color.r, max(color.g, color.b));
}

void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  float body = 1.0 - smoothstep(0.35, 1.0, radius);
  float core = exp(-radius * radius * 7.0);
  float peak = peakOf(tint);
  vec3 light = mix(tint, vec3(peak), HEAT * core) * body * opacity;
  gl_FragColor = vec4(light, peakOf(light));
}
