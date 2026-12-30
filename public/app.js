import { PRODUCTS, CART_KEY } from './products.js';
import { createSurface, toPad, PERSPECTIVE } from './surface.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const money = (n) => `$${n.toFixed(2)}`;
const byId = (id) => PRODUCTS.find((p) => p.id === id);
const slug = (p) => p.image.split('/').pop().split('.')[0];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const stacked = matchMedia('(max-width: 1000px) and (orientation: portrait), (max-width: 560px)');

/* ---------- Choosing a design ---------- */

const rail = $('rail');
const linkedDesign = () => PRODUCTS.find((p) => `#${slug(p)}` === location.hash);
// A link to a design opens on that design; any other visit opens on a random one.
let current = linkedDesign() || PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];

rail.innerHTML = PRODUCTS.map((p) => `
  <label title="${p.name}">
    <input type="radio" name="design" value="${p.id}">
    <img src="${p.image}" alt="${p.name}" width="108" height="72" decoding="async">
  </label>`).join('');

function showDetails(p) {
  root.style.setProperty('--room', p.room);
  root.style.setProperty('--ink', p.ink);
  $('theme').content = p.room;
  $('name').textContent = p.name;
  $('line').textContent = p.line;
  $('price').textContent = money(p.price);
  $('desk-pad').src = p.image;
  $('add-2').textContent = `Add ${p.name}, ${money(p.price)}`;
}

// Before anything measures the page, so the first paint is already this design.
showDetails(current);
$('poster').src = current.image;

// Brings a thumbnail into view inside the rail only; never moves the page.
function reveal(thumb, behavior) {
  rail.scrollTo({ left: thumb.offsetLeft - (rail.clientWidth - thumb.offsetWidth) / 2, behavior });
}

function select(p, { origin = [0, 0], remember = true } = {}) {
  if (p === current) return;
  current = p;
  showDetails(p);
  const input = rail.querySelector(`[value="${p.id}"]`);
  input.checked = true;
  reveal(input.parentElement, still.matches ? 'auto' : 'smooth');
  if (remember) history.replaceState(null, '', `#${slug(p)}`);
  scene.show(p, origin);
}

const step = (n) => select(PRODUCTS[(PRODUCTS.indexOf(current) + n + PRODUCTS.length) % PRODUCTS.length], { origin: [n * 0.5, 0] });

rail.addEventListener('change', (e) => select(byId(e.target.value)));

/* ---------- Cart ---------- */

let cart = [];

function loadCart() {
  try {
    // Only id and quantity are trusted, so a cart saved long ago gets today's prices.
    cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]')
      .filter((i) => byId(i.id) && i.qty > 0)
      .map((i) => ({ id: i.id, qty: Math.min(Math.floor(i.qty) || 1, byId(i.id).stock) }));
  } catch { cart = []; }
}

function setQty(id, qty) {
  const item = cart.find((i) => i.id === id);
  if (qty < 1) cart = cart.filter((i) => i.id !== id);
  else if (item) item.qty = Math.min(qty, byId(id).stock);
  else cart.push({ id, qty });
  // Private browsing can refuse storage; the cart still works for this visit.
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {}
  renderCart();
}

function renderCart() {
  const count = cart.reduce((n, i) => n + i.qty, 0);
  const total = cart.reduce((n, i) => n + i.qty * byId(i.id).price, 0);
  $('open-cart').textContent = count ? `Cart, ${count}` : 'Cart';
  $('cart-empty').hidden = count > 0;
  $('cart-foot').hidden = !count;
  $('total').textContent = money(total);
  $('cart-error').textContent = '';
  $('items').innerHTML = cart.map(({ id, qty }) => {
    const p = byId(id);
    return `<li data-id="${id}">
      <img src="${p.image}" alt="" width="108" height="72">
      <div><b>${p.name}</b><span>${money(p.price * qty)}</span></div>
      <div class="qty">
        <button data-by="-1" aria-label="${qty > 1 ? 'One fewer' : 'Remove'} ${p.name}">\u2212</button>
        <output>${qty}</output>
        <button data-by="1" aria-label="One more ${p.name}" ${qty >= p.stock ? 'disabled' : ''}>+</button>
      </div>
      <button class="remove" data-by="remove" aria-label="Remove ${p.name}">Remove</button>
    </li>`;
  }).join('');
}

function openCart() {
  if (!$('cart').open) $('cart').showModal();
  // Warm up the connection so the payment page opens sooner.
  if (cart.length && !document.querySelector('link[data-pay]')) {
    const l = Object.assign(document.createElement('link'), { rel: 'preconnect', href: 'https://checkout.stripe.com' });
    l.dataset.pay = '';
    document.head.append(l);
  }
}

function add() {
  setQty(current.id, (cart.find((i) => i.id === current.id)?.qty || 0) + 1);
  openCart();
}

$('add').onclick = $('add-2').onclick = add;
$('open-cart').onclick = openCart;
$('items').addEventListener('click', (e) => {
  const button = e.target.closest('[data-by]');
  if (!button) return;
  const { id } = button.closest('li').dataset;
  const { by } = button.dataset;
  setQty(id, by === 'remove' ? 0 : cart.find((i) => i.id === id).qty + Number(by));
  // Re-rendering replaced the button, so hand focus to its successor.
  ($('items').querySelector(`[data-id="${id}"] [data-by="${by}"]:not(:disabled)`) || $('close-cart')).focus();
});
$('cart').addEventListener('click', (e) => { if (e.target === $('cart') || e.target.closest('[data-close]')) $('cart').close(); });
addEventListener('storage', (e) => { if (e.key === CART_KEY) { loadCart(); renderCart(); } });

function readyToPay(ready) {
  $('pay').disabled = !ready;
  $('pay-label').textContent = ready ? 'Check out' : 'Opening secure checkout';
}

$('pay').onclick = async () => {
  readyToPay(false);
  $('cart-error').textContent = '';
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // The server sets the prices; it only needs to know what and how many.
      body: JSON.stringify({ items: cart.map(({ id, qty }) => ({ id, quantity: qty })) }),
    });
    const data = await res.json();
    if (!res.ok || !data.url) throw new Error(data.error || `Checkout returned ${res.status}`);
    location.href = data.url;
  } catch (err) {
    console.error('Checkout error:', err);
    readyToPay(true);
    $('cart-error').textContent = 'Checkout did not open. You have not been charged and your cart is saved. Please try again.';
  }
};
// Coming back from Stripe with the browser's back button restores this page as it was.
addEventListener('pageshow', (e) => { if (e.persisted) { readyToPay(true); loadCart(); renderCart(); } });

/* ---------- The surface ---------- */

const scene = (() => {
  const stage = $('stage'), poster = $('poster'), canvas = $('surface');
  const story = $('story'), slot = $('slot'), designs = $('designs');
  const lerp = (a, b, t) => a + (b - a) * t;
  const ramp = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

  let surface = null, vw = 0, vh = 0, size = 0, travel = 1, frames = [], quality = 1;
  let seen = true, calm = false, raf = 0, last = 0, slow = 0, count = 0, lastInput = 0;
  let at = 0, time = 0, swell = 1;
  let from = null, to = null, ring = -1, ringOrigin = [0, 0];
  const mouse = { x: 0, y: 0, over: false, sx: 0, sy: 0 };
  let press = [0, 0], dent = 0;

  // Where the pad is at each point of the scroll. Lengths are pixels from the
  // centre of the screen. The first frame matches the #poster rule in the CSS.
  function measure() {
    vw = stage.clientWidth; vh = stage.clientHeight; size = poster.offsetWidth;
    travel = Math.max(1, story.offsetHeight - vh);
    const wide = !stacked.matches;
    const s = slot.getBoundingClientRect(), d = designs.getBoundingClientRect();
    const rest = {
      x: s.left + s.width / 2 - vw / 2, y: s.top - d.top + s.height / 2 - vh / 2,
      tilt: 0.55, spin: -0.17, scale: Math.min(s.width / size, s.height / (size * 0.62)), winX: 1, winY: 1,
    };
    const start = { x: wide ? vw * 0.2 : 0, y: wide ? 0 : vh * 0.04, tilt: 0.84, spin: -0.42, scale: wide ? 1.4 : 2.3, winX: 0.25, winY: 1 / 3 };
    const open = { x: 0, y: vh * (wide ? 0.1 : 0.03), tilt: wide ? 0.98 : 0.7, spin: -0.1, scale: wide ? 0.84 : 0.9, winX: 1, winY: 1 };
    const full = { x: 0, y: 0, tilt: 0, spin: 0, scale: Math.max(vw / size, vh / (size / 1.5)) * 1.12, winX: 1, winY: 1 };
    frames = still.matches
      ? [[0, open], [0.45, open], [0.95, rest]]
      : [[0, start], [0.06, start], [0.46, open], [0.6, open], [0.92, full], [1.12, full], [1.92, rest]];
    if (surface) surface.resize(vw, vh, Math.min(devicePixelRatio || 1, 2) * quality);
  }

  // 0 to 1 is the story, 1 to 2 is the shop arriving.
  function position() {
    const y = scrollY - story.offsetTop;
    if (still.matches) return Math.max(0, y / vh);
    return y <= travel ? Math.max(0, y / travel) : 1 + Math.min(1, (y - travel) / vh);
  }

  function poseAt(t) {
    let i = 0;
    while (i < frames.length - 2 && t > frames[i + 1][0]) i++;
    const [ta, a] = frames[i], [tb, b] = frames[i + 1], k = ramp(ta, tb, t), p = {};
    for (const key in a) p[key] = lerp(a[key], b[key], k);
    return p;
  }

  function copy(t) {
    if (still.matches) return;
    const s = root.style;
    s.setProperty('--open', ramp(0.06, 0.46, t).toFixed(3));
    s.setProperty('--h1', (1 - ramp(0.64, 0.76, t)).toFixed(3));
    s.setProperty('--c1', (1 - ramp(0.12, 0.2, t)).toFixed(3));
    s.setProperty('--c2', (ramp(0.26, 0.34, t) - ramp(0.64, 0.72, t)).toFixed(3));
    s.setProperty('--c3', (ramp(0.82, 0.92, t) - ramp(1.04, 1.3, t)).toFixed(3));
    s.setProperty('--pick', ramp(1.45, 1.8, t).toFixed(3));
  }

  let copiedAt = -1;
  function frame(now) {
    raf = 0;
    const dt = Math.min(50, now - last || 16);
    const idle = now - lastInput > 2500 && ring < 0;
    // Nothing is happening: half the frame rate is plenty for a slow swell.
    if (idle && surface && !calm && now - last < 30) { raf = requestAnimationFrame(frame); return; }
    last = now;
    const ease = (ms) => 1 - Math.exp(-dt / ms);

    const target = position();
    at = still.matches ? target : lerp(at, target, ease(70));
    if (Math.abs(at - target) < 0.0004) at = target;
    if (at !== copiedAt) { copy(at); copiedAt = at; }
    const pose = poseAt(at);

    mouse.sx = lerp(mouse.sx, mouse.x, ease(160));
    mouse.sy = lerp(mouse.sy, mouse.y, ease(160));
    const flat = 1 - ramp(0.6, 0.92, at) + ramp(1.12, 1.92, at);
    pose.spin += mouse.sx * 0.07 * flat;
    pose.tilt += mouse.sy * -0.06 * flat;

    if (!surface) {
      poster.style.transform = `perspective(${PERSPECTIVE}px) translate(${pose.x}px,${pose.y}px) rotateX(${pose.tilt}rad) rotateZ(${pose.spin}rad) scale(${pose.scale})`;
      poster.style.clipPath = `inset(${(1 - pose.winY) * 50}% ${(1 - pose.winX) * 50}% round ${size * 0.012}px)`;
    } else {
      const hit = toPad(mouse.x * vw / 2, mouse.y * vh / 2, pose, size);
      const on = mouse.over && Math.abs(hit[0]) < pose.winX / 2 && Math.abs(hit[1]) < pose.winY / 3;
      if (on) press = dent < 0.002 ? hit : [lerp(press[0], hit[0], ease(45)), lerp(press[1], hit[1], ease(45))];
      dent = lerp(dent, on ? 0.012 + 0.022 * flat : 0, ease(110));
      if (ring >= 0) { ring += dt / 620; if (ring > 1.7) { ring = -1; from = to; } }
      if (!calm && !still.matches) time += dt / 1000;
      swell = lerp(swell, still.matches || calm ? 0 : flat, ease(200));
      surface.draw({ pose, size, from, to, ring, origin: ringOrigin, press, dent, time, swell: 0.011 * swell });

      // If this device cannot keep up, spend less on it rather than stutter.
      if (!idle && document.hasFocus() && ++count > 12) {
        slow = lerp(slow, dt, 0.08);
        if (count > 50 && slow > 26) {
          count = 0; slow = 0;
          if (quality > 0.5) { quality = 0.5; measure(); } else calm = true;
        }
      }
    }

    const settled = at === target && ring < 0 && dent < 0.0005 && Math.abs(mouse.sx - mouse.x) + Math.abs(mouse.sy - mouse.y) < 0.002;
    const quiet = !surface || still.matches || (calm && swell < 0.01);
    if (!(settled && quiet)) wake();
    else last = 0;
  }

  function wake() { if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame); }
  function touched() { lastInput = performance.now(); wake(); }

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  addEventListener('scroll', touched, { passive: true });
  new ResizeObserver(() => { measure(); touched(); }).observe(stage);
  still.addEventListener('change', () => { root.removeAttribute('style'); showDetails(current); measure(); copiedAt = -1; touched(); });
  const point = (e) => {
    const r = stage.getBoundingClientRect();
    const mx = (e.clientX - r.left) / vw * 2 - 1, my = (e.clientY - r.top) / vh * 2 - 1;
    if (!mouse.over) press = [9, 9];
    mouse.x = mx; mouse.y = my; mouse.over = Math.abs(my) <= 1;
    touched();
  };
  const leave = () => { mouse.over = false; mouse.x = mouse.y = 0; touched(); };
  addEventListener('pointermove', point, { passive: true });
  addEventListener('pointerdown', point, { passive: true });
  document.documentElement.addEventListener('pointerleave', leave);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (e.pointerType !== 'mouse') leave(); });

  const picture = async (p) => {
    const img = rail.querySelector(`[value="${p.id}"] + img`);
    await img.decode();
    return surface.texture(p.id, img);
  };

  measure();
  at = position();
  wake();

  // The page is already painted and usable; bring the surface to life after that.
  requestAnimationFrame(() => setTimeout(async () => {
    try {
      surface = createSurface(canvas);
      if (!surface) return;
      const p = current;
      const t = await picture(p);
      if (!to) from = to = t;
      measure();
      canvas.addEventListener('webglcontextlost', () => {
        surface = null; poster.src = current.image; stage.classList.remove('live'); touched();
      });
      stage.classList.add('live');
      touched();
    } catch (err) {
      console.warn('Live surface unavailable, using the still image.', err);
      surface = null;
      touched();
    }
  }));

  return {
    async show(p, origin) {
      poster.src = p.image;
      if (!surface) return touched();
      try {
        const t = await picture(p);
        if (p !== current) return; // a newer choice arrived while this one loaded
        from = to || t; to = t; ringOrigin = origin; ring = still.matches ? -1 : 0;
      } catch (err) { console.warn('Could not load', p.image, err); }
      touched();
    },
  };
})();

// Swipe the pad to change design on touch screens.
let swipe = null;
$('slot').addEventListener('pointerdown', (e) => { swipe = e.pointerType === 'mouse' ? null : e.clientX; });
$('slot').addEventListener('pointerup', (e) => {
  if (swipe !== null && Math.abs(e.clientX - swipe) > 40) step(e.clientX < swipe ? 1 : -1);
  swipe = null;
});

/* ---------- Start ---------- */

// Drop the product list that older versions of the shop cached in the browser.
try { localStorage.removeItem('mousepad-products'); localStorage.removeItem('mousepad-products-version'); } catch {}
const first = rail.querySelector(`[value="${current.id}"]`);
first.checked = true;
reveal(first.parentElement, 'instant');
loadCart();
renderCart();

function openLink() {
  if (location.hash === '#cart') { history.replaceState(null, '', '/'); return openCart(); }
  const linked = linkedDesign();
  if (!linked) return;
  select(linked, { remember: false });
  $('designs').scrollIntoView({ behavior: 'instant' });
}
openLink();
addEventListener('hashchange', openLink);
