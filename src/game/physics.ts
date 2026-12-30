/**
 * Pure jump kinematics and continuous 3D swept obstacle collision math.
 * Shared verbatim by worldEngine.ts and automated physics verification tests.
 */

export const PHYSICS = {
  /** Gravity acceleration (m/s^2). */
  GRAVITY: 44,
  /**
   * Single-jump initial upward velocity (m/s).
   * Apex = v^2 / (2g) = 13.6^2 / 88 = 2.10m — clears all low barriers (0.96–1.18m)
   * with margin while staying below tall full walls (2.38–2.82m) and high gates (3.1m).
   */
  JUMP_VELOCITY: 13.6,
  /**
   * Double-jump initial upward velocity (m/s).
   * Adds ~2.04m from the trigger height, letting well-timed double jumps clear
   * full walls (2.38–2.82m) and tall moving/overhead obstacles (up to 3.1m).
   */
  DOUBLE_JUMP_VELOCITY: 13.4,
  FAST_FALL_VELOCITY: -28,
  SPRING_CANCEL_VELOCITY: -26,
  MAX_JUMPS: 2,
  PLAYER_HALF_W: 0.36,
  PLAYER_HALF_Z: 0.32,
  PLAYER_STAND_HEIGHT: 1.72,
  PLAYER_SLIDE_HEIGHT: 0.86,
  /** Deterministic physical hoverboard elevation (visual sine bob is NOT applied here). */
  HOVERBOARD_BASE_LIFT: 0.34,
  HOVERBOARD_SLIDE_LIFT: 0.06,
  /** Skin margin (m) to prevent hairline visual clipping while preserving fair jumps/slides. */
  COLLISION_SKIN: 0.04,
} as const;

export interface JumpState {
  playerY: number;
  velY: number;
  isGrounded: boolean;
  jumpsUsed: number;
}

export interface JumpResult {
  jumped: boolean;
  isDouble: boolean;
  next: JumpState;
}

export interface SweptPlayerVolume {
  prevX: number;
  curX: number;
  prevZ?: number;
  curZ?: number;
  prevBottomY: number;
  curBottomY: number;
  height: number;
  halfWidth?: number;
  halfDepth?: number;
}

export interface SweptObstacleVolume {
  prevX: number;
  curX: number;
  prevZ: number;
  curZ: number;
  halfWidth: number;
  halfDepth: number;
  bottomY: number;
  height: number;
}

export type CollisionReason = 'none' | 'front' | 'side' | 'top' | 'overhead';

export interface CollisionResult {
  collided: boolean;
  reason: CollisionReason;
  tEnter: number;
  tExit: number;
  minPlayerBottom: number;
  maxPlayerTop: number;
}

/**
 * Returns the normalized overlap sub-interval [tEnter, tExit] in [0, 1]
 * for two linearly moving 1D intervals, or null when disjoint.
 */
export function sweptIntervalOverlap(
  a0: number,
  a1: number,
  aHalf: number,
  b0: number,
  b1: number,
  bHalf: number,
): [number, number] | null {
  const d0 = a0 - b0;
  const v = a1 - a0 - (b1 - b0);
  const r = aHalf + bHalf;
  if (Math.abs(v) < 1e-6) {
    return Math.abs(d0) < r ? [0, 1] : null;
  }
  const t1 = (-r - d0) / v;
  const t2 = (r - d0) / v;
  const tEnter = Math.max(0, Math.min(t1, t2));
  const tExit = Math.min(1, Math.max(t1, t2));
  if (tEnter > tExit) return null;
  return [tEnter, tExit];
}

/**
 * Attempts a single jump (when grounded) or double jump (when airborne with jumps remaining).
 */
export function tryJump(state: JumpState): JumpResult {
  if (!state.isGrounded && state.jumpsUsed >= PHYSICS.MAX_JUMPS) {
    return { jumped: false, isDouble: false, next: state };
  }
  const isDouble = !state.isGrounded;
  const nextVelY = isDouble
    ? Math.max(state.velY, PHYSICS.DOUBLE_JUMP_VELOCITY)
    : PHYSICS.JUMP_VELOCITY;
  return {
    jumped: true,
    isDouble,
    next: {
      playerY: state.playerY,
      velY: nextVelY,
      isGrounded: false,
      jumpsUsed: isDouble ? Math.max(state.jumpsUsed, 1) + 1 : 1,
    },
  };
}

/**
 * Advances vertical ballistic motion by dt seconds using semi-implicit Euler integration.
 */
export function stepVerticalMotion(state: JumpState, dt: number): JumpState {
  if (state.isGrounded) return state;
  const safeDt = Math.max(0, dt);
  const nextVelY = state.velY - PHYSICS.GRAVITY * safeDt;
  const nextY = state.playerY + nextVelY * safeDt;
  if (nextY <= 0) {
    return {
      playerY: 0,
      velY: 0,
      isGrounded: true,
      jumpsUsed: 0,
    };
  }
  return {
    playerY: nextY,
    velY: nextVelY,
    isGrounded: false,
    jumpsUsed: state.jumpsUsed,
  };
}

/**
 * Continuous 3D swept AABB collision check between the runner and a solid obstacle.
 * Being airborne never disables collision globally; only true physical clearance
 * above `obstacle.height` or beneath `obstacle.bottomY` avoids collision.
 */
export function checkSweptObstacleCollision(
  player: SweptPlayerVolume,
  obstacle: SweptObstacleVolume,
  skin: number = PHYSICS.COLLISION_SKIN,
): CollisionResult {
  const halfW = player.halfWidth ?? PHYSICS.PLAYER_HALF_W;
  const halfZ = player.halfDepth ?? PHYSICS.PLAYER_HALF_Z;
  const prevPz = player.prevZ ?? 0;
  const curPz = player.curZ ?? 0;

  const zRange = sweptIntervalOverlap(
    obstacle.prevZ,
    obstacle.curZ,
    obstacle.halfDepth,
    prevPz,
    curPz,
    halfZ,
  );
  if (!zRange) {
    return {
      collided: false,
      reason: 'none',
      tEnter: 1,
      tExit: 0,
      minPlayerBottom: Math.min(player.prevBottomY, player.curBottomY),
      maxPlayerTop: Math.max(player.prevBottomY, player.curBottomY) + player.height,
    };
  }

  const xRange = sweptIntervalOverlap(
    obstacle.prevX,
    obstacle.curX,
    obstacle.halfWidth,
    player.prevX,
    player.curX,
    halfW,
  );
  if (!xRange) {
    return {
      collided: false,
      reason: 'none',
      tEnter: 1,
      tExit: 0,
      minPlayerBottom: Math.min(player.prevBottomY, player.curBottomY),
      maxPlayerTop: Math.max(player.prevBottomY, player.curBottomY) + player.height,
    };
  }

  const tEnter = Math.max(zRange[0], xRange[0]);
  const tExit = Math.min(zRange[1], xRange[1]);
  if (tEnter > tExit) {
    return {
      collided: false,
      reason: 'none',
      tEnter,
      tExit,
      minPlayerBottom: Math.min(player.prevBottomY, player.curBottomY),
      maxPlayerTop: Math.max(player.prevBottomY, player.curBottomY) + player.height,
    };
  }

  const dy = player.curBottomY - player.prevBottomY;
  const pBotAtEnter = player.prevBottomY + dy * tEnter;
  const pBotAtExit = player.prevBottomY + dy * tExit;
  const pTopAtEnter = pBotAtEnter + player.height;
  const pTopAtExit = pBotAtExit + player.height;

  const minPlayerBottom = Math.min(pBotAtEnter, pBotAtExit);
  const maxPlayerTop = Math.max(pTopAtEnter, pTopAtExit);

  const overlapsVertically =
    minPlayerBottom < obstacle.height - skin &&
    maxPlayerTop > obstacle.bottomY + skin;

  if (!overlapsVertically) {
    return {
      collided: false,
      reason: 'none',
      tEnter,
      tExit,
      minPlayerBottom,
      maxPlayerTop,
    };
  }

  let reason: CollisionReason = 'front';
  const wasAbove = player.prevBottomY >= obstacle.height - skin;
  const wasBelow = player.prevBottomY + player.height <= obstacle.bottomY + skin;
  if (wasAbove && pBotAtExit < obstacle.height - skin) {
    reason = 'top';
  } else if (wasBelow && maxPlayerTop > obstacle.bottomY + skin) {
    reason = 'overhead';
  } else if (xRange[0] > zRange[0]) {
    reason = 'side';
  }

  return {
    collided: true,
    reason,
    tEnter,
    tExit,
    minPlayerBottom,
    maxPlayerTop,
  };
}
