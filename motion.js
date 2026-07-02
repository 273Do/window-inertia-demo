// ウィンドウの位置を取得し、速度・加速度・移動距離・シェイク（揺れ）イベントを算出する

const createMotionTracker = ({
  emaAlpha = 0.25,
  historyLength = 240,
  idleVelocity = 40,
  shakeCooldownMs = 500,
} = {}) => {
  let lastX = window.screenX;
  let lastY = window.screenY;
  let lastTime = performance.now();

  let velocityX = 0;
  let velocityY = 0;
  let smoothVelocityX = 0;
  let smoothVelocityY = 0;
  let smoothAccelX = 0;
  let smoothAccelY = 0;

  let totalDistance = 0;
  let shakeCount = 0;
  let lastShakeAt = 0;

  const history = [];

  // トラッカーを1フレーム進めて新しい状態を返す
  const update = (now, shakeThreshold) => {
    const dt = (now - lastTime) / 1000;
    if (dt <= 0) return null;

    const x = window.screenX;
    const y = window.screenY;
    const dx = x - lastX;
    const dy = y - lastY;

    const vx = dx / dt;
    const vy = dy / dt;
    smoothVelocityX += (vx - smoothVelocityX) * emaAlpha;
    smoothVelocityY += (vy - smoothVelocityY) * emaAlpha;

    const ax = (smoothVelocityX - velocityX) / dt;
    const ay = (smoothVelocityY - velocityY) / dt;
    smoothAccelX += (ax - smoothAccelX) * emaAlpha;
    smoothAccelY += (ay - smoothAccelY) * emaAlpha;

    const accelMagnitude = Math.hypot(smoothAccelX, smoothAccelY);
    const speed = Math.hypot(smoothVelocityX, smoothVelocityY);
    const idle = speed < idleVelocity;
    const angleDeg = idle
      ? 0
      : (Math.atan2(-smoothVelocityY, smoothVelocityX) * 180) / Math.PI;

    totalDistance += Math.hypot(dx, dy);

    history.push({ ax: smoothAccelX, ay: smoothAccelY, mag: accelMagnitude });
    if (history.length > historyLength) history.shift();

    let didShake = false;
    if (
      accelMagnitude > shakeThreshold &&
      now - lastShakeAt > shakeCooldownMs
    ) {
      lastShakeAt = now;
      shakeCount += 1;
      didShake = true;
    }

    lastX = x;
    lastY = y;
    lastTime = now;
    velocityX = smoothVelocityX;
    velocityY = smoothVelocityY;

    return {
      position: { x, y },
      velocity: { x: smoothVelocityX, y: smoothVelocityY, speed },
      acceleration: {
        x: smoothAccelX,
        y: smoothAccelY,
        magnitude: accelMagnitude,
      },
      direction: {
        idle,
        angleDeg,
        unitX: idle ? 0 : smoothVelocityX / speed, // -1 < x < 1
        unitY: idle ? 0 : -smoothVelocityY / speed, // -1 < y < 1
      },
      totalDistance,
      shakeCount,
      didShake,
      history,
      historyLength,
    };
  };

  return { update };
};
