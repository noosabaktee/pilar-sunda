/** Combat tuning shared by the simulation, CPU and tests. All durations are 60 Hz ticks. */
export const TICKS_PER_SECOND = 60

export const Rules = {
  roundSeconds: 99,
  defaultBestOf: 3,
  maxRounds: 5,
  /** Round intro: long enough for the spoken three-two-one call, whose "fight" lands at ~2.95 s. */
  introTicks: 180,
  /** Intro ticks at which the call says three, two and one (the banner follows them). */
  countdownTicks: [6, 69, 123] as readonly number[],
  roundEndTicks: 120,

  /** Ticks after the final hit of a move during which a listed cancel may start. */
  cancelWindow: 10,
  /** Presentation freeze when a cinematic super connects. */
  superFreeze: 30,

  knockdownTicks: 35,
  getupTicks: 15,
  wakeupImmunity: 15,
  hitstunImmunity: 16,
  juggleLimit: 3,

  throwTechWindow: 6,
  throwHoldTicks: 6,
  throwHoldStun: 7,
  throwTechStun: 10,
  throwTechImmunity: 15,
  throwTechPush: 2,

  perfectGuardWindow: 3,
  perfectGuardStunReduction: 4,
  perfectGuardCooldown: 20,
  blockPush: 1.3,

  hitPushSingle: 1.6,
  hitPushMulti: 0.5,
  stunFriction: 0.64,
  dashTicks: 10,

  maxProjectiles: 8,
  projectileSpawnOffset: 12,
  projectileHeight: 52,
  projectileMargin: 24,

  trainingRefillDelay: 60,

  meter: { max: 100, normalHit: 8, specialHit: 10, blockedAttacker: 3, blockedDefender: 4, damaged: 5 },
} as const
