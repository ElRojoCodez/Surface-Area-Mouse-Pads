// The catalogue, used by both the page and api/checkout.js, which charges these prices.
// To use a real photo or print file, change `image` (3:2 ratio).
// `room` is the page colour behind the pad and `ink` is the text on top of it.
export const PRODUCTS = [
  { id: 'p1', name: 'How ya doin?', price: 1.08, stock: 500, image: '/designs/how-ya-doin.svg', room: '#ffb81c', ink: '#201a12', line: 'Someone should ask you that every morning.' },
  { id: 'p2', name: 'Eurotos - Pink', price: 42, stock: 10, image: '/designs/eurotos-pink.svg', room: '#ffc4d6', ink: '#4a0a26', line: 'Be soft here. The rest of the day is hard enough.' },
  { id: 'p3', name: 'Proto \\ 130.35', price: 42, stock: 10, image: '/designs/proto-130-35.svg', room: '#ff6a33', ink: '#1f1410', line: 'For the version of you that is still being drawn.' },
  { id: 'p4', name: 'Fundamentals - Polygon', price: 42, stock: 10, image: '/designs/fundamentals-polygon.svg', room: '#1f55e0', ink: '#ffffff', line: 'Get the simple things right and watch what follows.' },
  { id: 'p5', name: 'Satellite', price: 42, stock: 10, image: '/designs/satellite.svg', room: '#2c84d8', ink: '#04122b', line: 'From up here, the inbox looks very small.' },
  { id: 'p6', name: 'My Sailboat', price: 42, stock: 10, image: '/designs/my-sailboat.svg', room: '#ff8f63', ink: '#0a2f39', line: 'You always said that one day you would go. Go.' },
  { id: 'p7', name: 'Waves', price: 42, stock: 10, image: '/designs/waves.svg', room: '#a5dfe0', ink: '#06303f', line: 'Every deadline is weather. It passes.' },
  { id: 'p8', name: 'Polybuis', price: 42, stock: 10, image: '/designs/polybuis.svg', room: '#b4abdf', ink: '#1d1642', line: 'Look at one thing. Look at it properly.' },
  { id: 'p9', name: 'God of War', price: 42, stock: 10, image: '/designs/god-of-war.svg', room: '#b3200c', ink: '#fff1e6', line: 'Monday never stood a chance.' },
  { id: 'p10', name: 'Unknown', price: 42, stock: 10, image: '/designs/unknown.svg', room: '#a9b0b5', ink: '#171b1e', line: 'No map for this part. Good.' },
  { id: 'p11', name: 'Minified - Dark', price: 42, stock: 10, image: '/designs/minified-dark.svg', room: '#36393e', ink: '#f1f2f3', line: 'Everything you did not need, gone.' },
  { id: 'p12', name: 'Nightshade - Moon', price: 42, stock: 10, image: '/designs/nightshade-moon.svg', room: '#5a4391', ink: '#fbf3df', line: 'For the work that only happens after midnight.' },
];

export const CART_KEY = 'mousepad-cart';
