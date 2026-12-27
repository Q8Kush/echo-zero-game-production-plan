/** Floating stick: appears wherever the thumb lands on the playfield. */
export function attachTouchStick(area: HTMLElement, onMove: (x: number, y: number) => void): void {
  const el = document.createElement('div');
  el.className = 'stick';
  el.innerHTML = '<i></i>';
  document.body.append(el);
  const knob = el.firstElementChild as HTMLElement;
  const radius = 50;
  let id = -1, ox = 0, oy = 0;
  area.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || id !== -1) return;
    id = e.pointerId; ox = e.clientX; oy = e.clientY;
    area.setPointerCapture(id);
    el.style.cssText = `display:block;left:${ox}px;top:${oy}px`;
    knob.style.transform = '';
  });
  area.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let x = (e.clientX - ox) / radius, y = (e.clientY - oy) / radius;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    knob.style.transform = `translate(${x * radius}px,${y * radius}px)`;
    onMove(x, y);
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1; el.style.display = 'none'; onMove(0, 0);
  };
  area.addEventListener('pointerup', end);
  area.addEventListener('pointercancel', end);
}
