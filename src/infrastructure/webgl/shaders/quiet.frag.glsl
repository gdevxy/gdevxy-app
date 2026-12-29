uniform float edge;
uniform float dimming;

varying vec2 inside;
varying vec2 halfSize;

void main() {
  vec2 depth = smoothstep(vec2(0.0), vec2(edge), halfSize - abs(inside));
  gl_FragColor = vec4(0.0, 0.0, 0.0, dimming * depth.x * depth.y);
}
