const SAMPLE_RATE = 24000;

// Viento entre las copas y pequeños grupos de hojas a ambos lados.
// Solo ruido filtrado, sin tonos sostenidos ni llamadas de animales.
export function createForestLoop(ctx) {
  const size = 19 * SAMPLE_RATE;
  const buffer = ctx.createBuffer(2, size, SAMPLE_RATE);
  const overlap = SAMPLE_RATE / 2;
  let seed = 1219;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let air = 0, bass = 0, breeze = 0;
    for (let i = 0; i < size + overlap; i++) {
      const t = i / SAMPLE_RATE;
      const gust = .65 + .22 * Math.sin(t * .93 + side * .45) + .13 * Math.sin(t * 2.23);
      air += (.045 + .05 * gust) * (random() * 2 - 1 - air);
      bass += .017 * (air - bass);
      breeze += .28 * (air - breeze);
      const sample = gust * (breeze - bass);
      // Fundir la cola con el principio evita clics al reiniciar el bucle.
      if (i < size) data[i] = sample * Math.min(1, i / overlap);
      else data[i - size] += sample * (1 - (i - size) / overlap);
    }
    for (let group = 0; group < 8; group++) {
      const start = random() * size;
      for (let leaf = 0; leaf < 12; leaf++) {
        const offset = Math.floor(start + random() * SAMPLE_RATE * .85);
        const len = Math.floor((.045 + random() * .23) * SAMPLE_RATE);
        const level = .018 + random() * .048;
        let high = 0, low = 0;
        for (let i = 0; i < len; i++) {
          high += .48 * (random() * 2 - 1 - high);
          low += .13 * (high - low);
          data[(offset + i) % size] += level * (high - low) * Math.sin(Math.PI * i / len) ** 2;
        }
      }
    }
  }
  return buffer;
}
