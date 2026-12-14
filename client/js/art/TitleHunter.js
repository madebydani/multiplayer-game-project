// Silueta, máscara y astas de la criatura de la portada.
export function paintTitleHunter(ctx, polygon, breath, time, aperture, black, red, antlerHeight = 1) {
  const chest = breath(time);
  const head = 3.8 * breath(Math.max(0, time - .14));
  const lift = 7 * chest, spread = 2.6 * chest;
  ctx.save();
  for (const side of [-1,1]) {
    ctx.save();
    ctx.scale(side,1);
    // Solo se elevan los hombros y el cuello. El manto sigue anclado al suelo.
    polygon(black,[[0,-63-head],[47,-48-head],[67,8-head],[60,66-head],
      [132+spread,117-lift],[156+spread,176-lift*.7],[203,308],
      [157,259],[196,447],[-2,445],[-2,-63-head]]);
    polygon('#242c26',[[55,80-head],[122+spread,126-lift],[138+spread,196-lift*.6],
      [112,156-lift*.8],[91,183-lift*.6],[95,140-lift*.8]]);
    // Máscara, ojos y astas se desplazan como una sola pieza.
    ctx.translate(0,-head);
    ctx.save();
    ctx.scale(1,antlerHeight);
    polygon(black,[[22,-25],[106,-95],[128,-172],[165,-225],[147,-165],[139,-114],
      [191,-150],[223,-215],[215,-151],[176,-108],[123,-72],[51,3]]);
    polygon(black,[[83,-71],[77,-139],[52,-182],[87,-156],[93,-219],[104,-160],[96,-89]]);
    polygon(black,[[143,-126],[187,-219],[167,-144]]);
    ctx.restore();
    polygon('#dbcfac',[[0,-28],[43,-13],[38,27],[20,42],[10,79],[-1,80],[-1,-28]]);
    polygon(black,[[7,11],[36,-2],[27,23],[15,26]]);
    polygon(black,[[2,59],[6,42],[9,60]]);
    polygon('#837f6a',[[39,4],[33,27],[16,34],[12,53],[22,40],[38,26]]);
    ctx.translate(0,13);
    // `aperture` puede ser un número o una función por lado (para cerrar cada ojo por separado).
    ctx.scale(1,Math.max(.02,typeof aperture === 'function' ? aperture(side) : aperture));
    polygon(red,[[17,-1],[25,-5],[21,5]]);
    ctx.restore();
  }
  ctx.restore();
}
