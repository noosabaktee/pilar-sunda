/**
 * Reduces RGBA pixels by an integer factor, averaging each block with alpha
 * weighting and keeping binary alpha. Every output pixel maps to one whole
 * source block, so the result stays on a clean pixel grid with hard edges.
 */
export function downsampleBox(source: Uint8ClampedArray, width: number, factor: number): Uint8ClampedArray<ArrayBuffer> {
  const height = source.length / 4 / width
  const outWidth = Math.floor(width / factor), outHeight = Math.floor(height / factor)
  const out = new Uint8ClampedArray(outWidth * outHeight * 4)
  const opaqueThreshold = factor * factor * 255 / 2
  for (let oy = 0; oy < outHeight; oy++) {
    for (let ox = 0; ox < outWidth; ox++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let dy = 0; dy < factor; dy++) {
        for (let dx = 0; dx < factor; dx++) {
          const i = ((oy * factor + dy) * width + ox * factor + dx) * 4
          const alpha = source[i + 3]
          r += source[i] * alpha
          g += source[i + 1] * alpha
          b += source[i + 2] * alpha
          a += alpha
        }
      }
      const o = (oy * outWidth + ox) * 4
      if (a >= opaqueThreshold) {
        out[o] = Math.round(r / a)
        out[o + 1] = Math.round(g / a)
        out[o + 2] = Math.round(b / a)
        out[o + 3] = 255
      }
    }
  }
  return out
}
