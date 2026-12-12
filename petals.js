// Curled rose petal for the cover and the fall of flowers inside the invitation.
function petalGeometry() {
  /* ---------- the petal ----------
     A real 2D profile, not a deformed plane: a wide rounded fan with a shallow notch at the tip,
     narrowing to a claw at the base. Then it is bent, and given a little thickness so an edge-on
     petal shows a warm rim instead of vanishing to a hairline. */
  const prof = new THREE.Shape();
  prof.moveTo(0, -.5);                                              // the claw
  prof.bezierCurveTo(.16, -.44, .46, -.16, .48, .16);               // right flank, widening
  prof.bezierCurveTo(.5, .38, .36, .5, .18, .5);                    // right shoulder
  prof.bezierCurveTo(.1, .5, .05, .46, 0, .42);                     // into the notch
  prof.bezierCurveTo(-.05, .46, -.1, .5, -.18, .5);                 // out of the notch
  prof.bezierCurveTo(-.36, .5, -.5, .38, -.48, .16);                // left shoulder
  prof.bezierCurveTo(-.46, -.16, -.16, -.44, 0, -.5);               // left flank, back to the claw
  const geo = new THREE.ExtrudeGeometry(prof, { depth: .012, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -.006);
  { // curl and cup as functions of the profile's own coordinates
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, p.getZ(i) + 1.1 * x * x - .2 * y * y);
    }
    geo.computeVertexNormals();
  }
  return geo;
}
