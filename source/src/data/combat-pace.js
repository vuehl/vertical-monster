// Real-time battle tuning. Wave clocks, status durations and saved times stay in seconds.
export const combatPace = Object.freeze({
  playerSpeed: 8.2,
  enemySpeed: 1,
  attackRate: 1.35,
  projectileSpeed: 1.1,
  // Travel is separate from firing cadence and the animation speed of area skills.
  projectileTravelRate: 1.45,
  oniAttackRate: 1.08,
  spawnRate: 1.15,
});
