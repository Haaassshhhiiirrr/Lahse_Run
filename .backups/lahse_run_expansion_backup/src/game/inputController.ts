export type InputDirection = 'left' | 'right' | 'up' | 'down';

export interface InputCallbacks {
  onAction: (dir: InputDirection, source: 'touch' | 'keyboard') => void;
  onPauseToggle: () => void;
  onQuickRestart?: () => void;
  isGameplayActive: () => boolean;
}

/**
 * Platform-aware Subway Surfers–style input controller.
 * - Touch/Tablet/Mobile: single-gesture swipe detection with velocity flick recognition,
 *   dominant-axis locking, multi-touch conflict guard, and configurable sensitivity.
 * - PC: Arrow keys + WASD + Space, with key-repeat prevention.
 * - Never renders permanent on-screen movement buttons.
 */
export class LahseInputController {
  private element: HTMLElement;
  private callbacks: InputCallbacks;
  private swipeSensitivity = 1.0; // 0.5 (requires longer swipe) .. 1.8 (very light flick)
  private isTouchPlatform: boolean;

  // Touch tracking (strictly one active finger per gesture)
  private activeTouchId: number | null = null;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchStartTime = 0;
  private gestureTriggered = false;

  // Pointer fallback for stylus / mouse drag testing on non-touch laptops
  private activePointerId: number | null = null;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerStartTime = 0;
  private pointerTriggered = false;

  constructor(element: HTMLElement, callbacks: InputCallbacks) {
    this.element = element;
    this.callbacks = callbacks;
    this.isTouchPlatform =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0);

    this.attach();
  }

  public setSwipeSensitivity(value: number): void {
    this.swipeSensitivity = Math.max(0.5, Math.min(1.8, value));
  }

  public getIsTouchPlatform(): boolean {
    return this.isTouchPlatform;
  }

  private getThresholds(): { minDistance: number; minFlickDistance: number; minFlickVelocity: number } {
    // Higher sensitivity => shorter distance & gentler velocity threshold
    const scale = 1 / this.swipeSensitivity;
    return {
      minDistance: Math.max(18, Math.min(54, 30 * scale)),
      minFlickDistance: Math.max(10, Math.min(28, 16 * scale)),
      minFlickVelocity: Math.max(0.22, Math.min(0.65, 0.36 * scale)), // px/ms
    };
  }

  private resolveDirection(dx: number, dy: number, elapsedMs: number): InputDirection | null {
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const maxAxis = Math.max(absX, absY);
    const minAxis = Math.min(absX, absY);

    // Prevent ambiguous diagonal gestures (require clear dominant axis >= 1.25x)
    if (maxAxis < 1 || (minAxis > 0 && maxAxis / minAxis < 1.22)) {
      return null;
    }

    const { minDistance, minFlickDistance, minFlickVelocity } = this.getThresholds();
    const dt = Math.max(1, elapsedMs);
    const velocity = maxAxis / dt;

    const passedDistance = maxAxis >= minDistance;
    const passedQuickFlick = maxAxis >= minFlickDistance && velocity >= minFlickVelocity && dt <= 240;

    if (!passedDistance && !passedQuickFlick) {
      return null;
    }

    if (absX > absY) {
      return dx < 0 ? 'left' : 'right';
    }
    return dy < 0 ? 'up' : 'down';
  }

  private handleTouchStart = (e: TouchEvent): void => {
    if (!this.callbacks.isGameplayActive()) return;
    // Ignore additional fingers while a primary gesture is active
    if (this.activeTouchId !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    this.activeTouchId = touch.identifier;
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
    this.touchStartTime = performance.now();
    this.gestureTriggered = false;
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (!this.callbacks.isGameplayActive() || this.activeTouchId === null) return;
    // Prevent native pull-to-refresh or page scrolling during play
    if (e.cancelable) e.preventDefault();
    if (this.gestureTriggered) return;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier !== this.activeTouchId) continue;
      const dx = touch.clientX - this.touchStartX;
      const dy = touch.clientY - this.touchStartY;
      const elapsed = performance.now() - this.touchStartTime;
      const dir = this.resolveDirection(dx, dy, elapsed);
      if (dir) {
        this.gestureTriggered = true;
        this.callbacks.onAction(dir, 'touch');
      }
      break;
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    if (this.activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier !== this.activeTouchId) continue;
      if (!this.gestureTriggered && this.callbacks.isGameplayActive()) {
        const dx = touch.clientX - this.touchStartX;
        const dy = touch.clientY - this.touchStartY;
        const elapsed = performance.now() - this.touchStartTime;
        const dir = this.resolveDirection(dx, dy, elapsed);
        if (dir) {
          this.gestureTriggered = true;
          this.callbacks.onAction(dir, 'touch');
        }
      }
      this.activeTouchId = null;
      this.gestureTriggered = false;
      break;
    }
  };

  private handleTouchCancel = (e: TouchEvent): void => {
    if (this.activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeTouchId) {
        this.activeTouchId = null;
        this.gestureTriggered = false;
        break;
      }
    }
  };

  // Mouse/pen drag swipe support (ignored for touch pointers since TouchEvent handles them)
  private handlePointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (!this.callbacks.isGameplayActive() || e.button !== 0) return;
    this.activePointerId = e.pointerId;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.pointerStartTime = performance.now();
    this.pointerTriggered = false;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (!this.callbacks.isGameplayActive() || this.activePointerId !== e.pointerId) return;
    if (this.pointerTriggered) return;
    const dx = e.clientX - this.pointerStartX;
    const dy = e.clientY - this.pointerStartY;
    const elapsed = performance.now() - this.pointerStartTime;
    const dir = this.resolveDirection(dx, dy, elapsed);
    if (dir) {
      this.pointerTriggered = true;
      this.callbacks.onAction(dir, 'touch');
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (this.activePointerId === e.pointerId) {
      this.activePointerId = null;
      this.pointerTriggered = false;
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT')
    ) {
      return;
    }

    if (e.repeat) return;

    const key = e.key.toLowerCase();

    if (key === 'escape' || key === 'p') {
      e.preventDefault();
      this.callbacks.onPauseToggle();
      return;
    }

    if (key === 'r' && !this.callbacks.isGameplayActive()) {
      this.callbacks.onQuickRestart?.();
      return;
    }

    if (!this.callbacks.isGameplayActive()) return;

    if (key === 'arrowleft' || key === 'a') {
      e.preventDefault();
      this.callbacks.onAction('left', 'keyboard');
    } else if (key === 'arrowright' || key === 'd') {
      e.preventDefault();
      this.callbacks.onAction('right', 'keyboard');
    } else if (key === 'arrowup' || key === 'w' || key === ' ') {
      e.preventDefault();
      this.callbacks.onAction('up', 'keyboard');
    } else if (key === 'arrowdown' || key === 's') {
      e.preventDefault();
      this.callbacks.onAction('down', 'keyboard');
    }
  };

  private attach(): void {
    this.element.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.element.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    this.element.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    this.element.addEventListener('touchcancel', this.handleTouchCancel, { passive: true });
    this.element.addEventListener('pointerdown', this.handlePointerDown);
    this.element.addEventListener('pointermove', this.handlePointerMove);
    this.element.addEventListener('pointerup', this.handlePointerUp);
    this.element.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('keydown', this.handleKeyDown);
  }

  public dispose(): void {
    this.element.removeEventListener('touchstart', this.handleTouchStart);
    this.element.removeEventListener('touchmove', this.handleTouchMove);
    this.element.removeEventListener('touchend', this.handleTouchEnd);
    this.element.removeEventListener('touchcancel', this.handleTouchCancel);
    this.element.removeEventListener('pointerdown', this.handlePointerDown);
    this.element.removeEventListener('pointermove', this.handlePointerMove);
    this.element.removeEventListener('pointerup', this.handlePointerUp);
    this.element.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('keydown', this.handleKeyDown);
  }
}
