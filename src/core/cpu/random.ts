/** Deterministic xorshift32 generator. The simulation never calls Math.random. */
export class SeededRandom {
  private value: number

  constructor(seed: number) {
    this.value = seed >>> 0 || 1
  }

  /** Uniform value in [0, 1). */
  next() {
    this.value ^= this.value << 13
    this.value ^= this.value >>> 17
    this.value ^= this.value << 5
    return (this.value >>> 0) / 4294967296
  }

  /** Uniform integer in [min, max]. */
  between(min: number, max: number) {
    return min + Math.floor(this.next() * (max - min + 1))
  }

  chance(probability: number) {
    return this.next() < probability
  }

  pick<T>(items: readonly T[]): T | undefined {
    return items.length ? items[Math.floor(this.next() * items.length)] : undefined
  }
}
