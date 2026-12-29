void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  if (settling) {
    gl_FragColor = vec4(rotate(transformRotation, homeOf(cell)) + transformOffset, 0.0);
    return;
  }
  vec4 motion = texelFetch(textureVelocity, cell, 0);
  vec3 position = moved(cell, texelFetch(texturePosition, cell, 0).xyz, motion);
  if (isReleased(cell)) position.y = max(position.y, floorUnder(cell));
  gl_FragColor = vec4(position, motion.w);
}
