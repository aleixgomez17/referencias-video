// Global combat tuning (calibrated by shared/test/combat.test.ts: KO percentages).
export const TUNE = {
  /** launch speed in u/frame per point of knockback */
  launch: 0.003,
  /** launch speed lost per frame (u/frame²) */
  decay: 0.013,
  /** gravity multiplier while a launch is still carrying the fighter */
  launchGrav: 0.35,
};
