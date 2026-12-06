// Camera helpers shared by the sandboxes: how far back a camera must be for a box of a given half-size to fit the view.
/** Distance at which a box of the given half-width and half-height fits: the vertical FOV and the aspect decide which binds. */
export function fitDistance(halfW, halfH, fovDeg, aspect, margin = 1.18) {
  const t = Math.tan((fovDeg * Math.PI / 180) / 2);
  return Math.max(halfH / t, halfW / (t * Math.max(aspect, 0.2))) * margin;
}
