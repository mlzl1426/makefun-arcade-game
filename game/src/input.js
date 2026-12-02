// Keyboard and mouse state, sampled once per frame by the world update.

export function createInput(canvas) {
  const keysDown = new Set();
  const pressedOnce = new Set();
  const mouse = { x: 640, y: 300, down: false, rightDown: false };

  function toCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener("keydown", (event) => {
    const code = event.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      event.preventDefault();
    }
    if (!keysDown.has(code)) pressedOnce.add(code);
    keysDown.add(code);
  });

  window.addEventListener("keyup", (event) => {
    keysDown.delete(event.code);
  });

  canvas.addEventListener("mousemove", (event) => {
    const point = toCanvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
  });

  canvas.addEventListener("mousedown", (event) => {
    const point = toCanvasPoint(event);
    mouse.x = point.x;
    mouse.y = point.y;
    if (event.button === 0) mouse.down = true;
    if (event.button === 2) mouse.rightDown = true;
    pressedOnce.add("MouseClick");
  });

  window.addEventListener("mouseup", (event) => {
    if (event.button === 0) mouse.down = false;
    if (event.button === 2) mouse.rightDown = false;
  });

  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  function moveVector() {
    let x = 0;
    let y = 0;
    if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) x -= 1;
    if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) x += 1;
    if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) y -= 1;
    if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) y += 1;
    const length = Math.hypot(x, y);
    if (length > 0) {
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  function firing() {
    return mouse.down || keysDown.has("KeyJ") || keysDown.has("Space");
  }

  function dashing() {
    return (
      keysDown.has("ShiftLeft") ||
      keysDown.has("ShiftRight") ||
      keysDown.has("KeyK") ||
      mouse.rightDown
    );
  }

  function consumePress(code) {
    if (!pressedOnce.has(code)) return false;
    pressedOnce.delete(code);
    return true;
  }

  function endFrame() {
    pressedOnce.clear();
  }

  return { keysDown, mouse, moveVector, firing, dashing, consumePress, endFrame };
}
