// World-space coordinates, seconds, and zero-based frames from the 48-frame attack atlas.
const FPS = 96;
const OPEN_TIME = 16 / FPS;
const TURN_TIME = 15 / FPS;
const CLOSE_TIME = 17 / FPS;
const EPS = 1e-9;
// Only outbound flight uses the faster clock. Yaw, hit duration and return use game time.
const OUTBOUND_RATE = 1.5;
const LAUNCH_TIME = OPEN_TIME / OUTBOUND_RATE;
const FLIGHT_STEP = 1 / (240 * OUTBOUND_RATE);

function validEnemy(enemy) {
  return enemy && enemy.id != null && enemy.alive && Number.isFinite(enemy.x) && Number.isFinite(enemy.z);
}

function nearest(enemies, x, z) {
  let winner = null;
  let best = Infinity;
  for (const enemy of enemies) {
    if (!validEnemy(enemy)) continue;
    const distance = Math.hypot(enemy.x - x, enemy.z - z);
    if (distance < best) {
      winner = enemy;
      best = distance;
    }
  }
  return winner;
}

function smooth(t) {
  const p = Math.max(0, Math.min(1, t));
  return p * p * (3 - 2 * p);
}

export function createUmbrellaSeeker({
  homeX = 3.5, homeZ = 0, chaseSpeed = 26, returnSpeed = 30,
  strikeRange = .85, maxChaseTime = 1.5, flightHeight = .72, spins = 2
} = {}) {
  if (![homeX, homeZ, strikeRange, flightHeight].every(Number.isFinite) ||
      strikeRange < 0 || flightHeight < 0 ||
      ![chaseSpeed, returnSpeed, maxChaseTime].every(v => Number.isFinite(v) && v > 0) ||
      ![1, 2].includes(spins)) throw new RangeError("Invalid umbrella seeker options");

  let x, z, phase = "idle", elapsed = 0, targetId = null, turn = 0;
  let lift = 0, closeLift = 0, heldFrame = 31, closeFrame = 31;
  let vx = 0, vz = 0, bank = 0, flightAge = 0;
  let sideX = 0, sideZ = 0, routeLength = 0;
  let heightExtra = 0;
  let seenX, seenZ, targetVX = 0, targetVZ = 0;

  // A single angular clock drives the three precomposited parts through travel and contact.
  let yawTime = 0, alignLeft = 0;
  function rotate(dt) {
    yawTime = (yawTime + dt) % TURN_TIME;
    if (yawTime < EPS || TURN_TIME - yawTime < EPS) yawTime = 0;
  }

  function setPhase(next) {
    phase = next;
    elapsed = 0;
  }

  function currentFrame() {
    if (phase === "idle") return 0;
    if (phase === "launch") return Math.min(16, Math.floor((elapsed * OUTBOUND_RATE + EPS) * FPS));
    if (phase === "chase" || phase === "spin" || (phase === "return" && alignLeft > 0))
      return 16 + Math.min(14, Math.floor((yawTime + EPS) * FPS));
    if (phase === "return") return heldFrame;
    return Math.min(47, closeFrame + Math.floor((elapsed + EPS) * FPS));
  }

  function snapshot(strike = null) {
    return {x, z, lift, bank, frame: currentFrame(), phase, targetId, strikeId: strike?.id ?? null, strike,
      spinIndex: phase === "spin" ? turn : 0, spinProgress: yawTime / TURN_TIME,
      aligning: phase === "return" && alignLeft > 0};
  }

  function home(owner) {
    x = owner.x + homeX;
    z = owner.z + homeZ;
  }

  // The side aim point draws a shallow bow that disappears on final approach.
  function aimAt(target) {
    targetId = target.id;
    seenX = target.x; seenZ = target.z;
    targetVX = 0; targetVZ = 0;
    const dx = target.x - x, dz = target.z - z;
    routeLength = Math.hypot(dx, dz);
    const sign = dx < 0 ? -1 : 1;
    sideX = sign * dz / (routeLength || 1);
    sideZ = -sign * dx / (routeLength || 1);
  }

  function sampleTarget(t, target) {
    const dx = target.x - seenX, dz = target.z - seenZ;
    const response = -Math.expm1(-t / .065);
    const time = Math.max(t, Math.hypot(dx, dz) / chaseSpeed);
    targetVX += (dx / time - targetVX) * response;
    targetVZ += (dz / time - targetVZ) * response;
    seenX = target.x; seenZ = target.z;
  }

  function fly(t, target) {
    flightAge += t;
    const dx = target.x - x, dz = target.z - z;
    const dist = Math.hypot(dx, dz);
    const remaining = Math.max(0, dist - strikeRange * .42);
    const bend = Math.min(3.4, routeLength * .46) *
      smooth((dist - strikeRange) / Math.max(2, routeLength * .86));
    const ax = dx + sideX * bend, az = dz + sideZ * bend;
    const length = Math.hypot(ax, az) || 1;
    const speed = Math.min(chaseSpeed, remaining * 5);
    // Brake relative to the monster, so a sideways-moving enemy remains catchable.
    const match = smooth(1 - remaining / Math.max(4, routeLength));
    const goalVX = speed * ax / length + match * targetVX;
    const goalVZ = speed * az / length + match * targetVZ;
    const throttle = smooth(flightAge / .23) /
      Math.max(1, Math.hypot(goalVX, goalVZ) / chaseSpeed);
    const response = -Math.expm1(-t / .075);
    const oldX = vx, oldZ = vz;
    vx += (throttle * goalVX - vx) * response;
    vz += (throttle * goalVZ - vz) * response;
    x += (oldX + vx) * .5 * t;
    z += (oldZ + vz) * .5 * t;
    const tilt = -Math.expm1(-t / .064);
    bank += (.19 * vx / chaseSpeed - bank) * tilt;
    const breeze = Math.min(1, Math.hypot(vx, vz) / (chaseSpeed * .65));
    heightExtra += (flightHeight * 1.55 * breeze - heightExtra) * tilt;
    lift = flightHeight * smooth(flightAge / OPEN_TIME) + heightExtra;
  }

  // Carry a little momentum into the spin rather than freezing on the contact frame.
  function settle(t) {
    // Match incoming world velocity at contact while preserving the original glide distance.
    const carry = -Math.expm1(-t * OUTBOUND_RATE / .073);
    x += vx * .073 * carry;
    z += vz * .073 * carry;
    vx *= 1 - carry;
    vz *= 1 - carry;
    const relax = Math.exp(-t / .08);
    lift = flightHeight + (lift - flightHeight) * relax;
    bank *= relax;
  }

  function start(owner, enemies = []) {
    if (phase !== "idle") return snapshot();
    home(owner);
    const target = nearest(enemies, x, z);
    if (target) {
      yawTime = 0; alignLeft = 0;
      vx = 0; vz = 0; bank = 0; heightExtra = 0; flightAge = 0;
      aimAt(target);
      setPhase("launch");
    }
    return snapshot();
  }

  function returnHome() {
    // Frame 16 and frame 31 show the same open pose one revolution apart.
    heldFrame = phase === "launch" ? currentFrame() : 31;
    alignLeft = heldFrame === 31 && yawTime > 0 ? TURN_TIME - yawTime : 0;
    targetId = null;
    setPhase("return");
  }

  // Move towards a point on the horizontal plane. limit is a world-space distance.
  function move(tx, tz, distance, limit) {
    if (distance <= EPS) return;
    const amount = Math.min(limit / distance, 1);
    x += (tx - x) * amount;
    z += (tz - z) * amount;
  }

  function update(dt, owner, enemies = []) {
    let left = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    let strike = null;
    if (phase === "idle") home(owner);
    if (phase === "close") home(owner);
    let target;
    if (left > EPS && (phase === "launch" || phase === "chase")) {
      target = enemies.find(e => validEnemy(e) && e.id === targetId) || nearest(enemies, x, z);
      if (!target) returnHome();
      else if (target.id !== targetId) aimAt(target);
      else sampleTarget(left * OUTBOUND_RATE, target);
    }
    // Consume across stage boundaries so a long frame neither loses time nor drops an impact.
    while (left > EPS && phase !== "idle") {
      if (phase === "launch") {
        const t = Math.min(left, LAUNCH_TIME - elapsed, FLIGHT_STEP);
        fly(t * OUTBOUND_RATE, target);
        elapsed += t; left -= t;
        if (elapsed + EPS >= LAUNCH_TIME) setPhase("chase");
      } else if (phase === "chase") {
        const t = Math.min(left, maxChaseTime - elapsed, FLIGHT_STEP);
        const beforeX = x, beforeZ = z;
        fly(t * OUTBOUND_RATE, target);
        rotate(t);
        elapsed += t; left -= t;
        // Sweep the small integration step, including zero-radius, head-on contacts.
        const mx = x - beforeX, mz = z - beforeZ;
        const along = Math.max(0, Math.min(1, ((target.x - beforeX) * mx +
          (target.z - beforeZ) * mz) / (mx * mx + mz * mz || 1)));
        const hitX = beforeX + along * mx, hitZ = beforeZ + along * mz;
        const separation = Math.hypot(target.x - hitX, target.z - hitZ);
        if (separation <= strikeRange + EPS || (strikeRange === 0 &&
          separation < .001 && Math.hypot(vx, vz) < .025)) {
          if (strikeRange === 0) { x = target.x; z = target.z; }
          strike = {id: target.id, x: strikeRange ? hitX : x, z: strikeRange ? hitZ : z,
            targetX: target.x, targetZ: target.z, distance: strikeRange ? separation : 0};
          turn = 1; setPhase("spin");
        } else if (elapsed + EPS >= maxChaseTime) {
          returnHome();
        }
      } else if (phase === "spin") {
        const t = Math.min(left, TURN_TIME - elapsed);
        settle(t);
        rotate(t);
        elapsed += t; left -= t;
        if (elapsed + EPS >= TURN_TIME) {
          if (turn === spins) returnHome();
          else { turn++; setPhase("spin"); }
        }
      } else if (phase === "return") {
        // Complete the partial turn in place before flying back with the open front pose.
        if (alignLeft > 0) {
          const t = Math.min(alignLeft, left);
          settle(t);
          rotate(t);
          left -= t; alignLeft -= t;
          if (alignLeft < EPS) { alignLeft = 0; yawTime = 0; }
          continue;
        }
        const tx = owner.x + homeX, tz = owner.z + homeZ;
        const distance = Math.hypot(tx - x, tz - z);
        const t = Math.min(left, distance / returnSpeed);
        move(tx, tz, distance, t * returnSpeed);
        bank *= Math.exp(-t / .08);
        left -= t;
        if (distance <= t * returnSpeed + EPS) {
          home(owner);
          bank = 0;
          closeLift = lift;
          // Map interrupted opening poses to the corresponding closing pose.
          closeFrame = heldFrame < 16 ? 47 - heldFrame : 31;
          setPhase("close");
        }
      } else {
        const duration = CLOSE_TIME - (closeFrame - 31) / FPS;
        const t = Math.min(left, duration - elapsed);
        elapsed += t; left -= t;
        home(owner);
        lift = closeLift * (1 - smooth(elapsed / duration));
        if (elapsed + EPS >= duration) { lift = 0; turn = 0; setPhase("idle"); }
      }
    }
    return snapshot(strike);
  }

  return {start, update};
}

