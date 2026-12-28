// The birds. Add one here and it appears in the app's menu and on the page.
//
// `head` and `body` colour the bird: they get a point on a ball and return a colour.
// x goes from the middle (0) to either side (1), y from the bottom (-1) to the top (1), z from the back (-1) to the front (1).
// The beak is at z = 1, the eyes at about x = 0.6, y = 0.15, z = 0.8.
//
// `shape` builds it. head, width, length and wing are multiples of the plain bird; tail, beakLength and beakWidth are lengths.
// upright and beakUp are angles: how steeply it stands, and how far up it points its beak.

export const themes = {
  yellow: {
    name: 'Yellow bird',
    back: '#f2b430', wing: '#e2951f', streak: '#d88a18', flight: '#6a4a2c', bar: '#fff0c0', belly: '#fff7dd',
    beak: '#f0702a', leg: '#c25a26', eye: '#1c1715', line: '#2a1a10',
    shape: { head: 1, width: 1, length: 1, wing: 1, tail: 0.72, beakLength: 0.34, beakWidth: 0.105, upright: 0.62, beakUp: 0.8 },
    head: (x, y, z) => y + 0.35 * z * z > -0.07 ? '#f2b430' : '#fff7dd',
    body: (x, y, z) => y > 0.1 * Math.min(0, z) - 0.02 ? '#f2b430' : '#fff7dd',
  },

  // Passer montanus: chestnut cap, white cheeks with a black spot, black bib, white collar, streaked back, two thin wing bars.
  sparrow: {
    name: 'Tree sparrow',
    back: '#a5784f', wing: '#99602f', streak: '#2c201a', flight: '#5d4836', bar: '#fbf3e4', belly: '#e9e1d5',
    beak: '#3a3533', leg: '#c98f7c', eye: '#14100e', line: '#21160f',
    shape: { head: 0.8, width: 0.86, length: 1.2, wing: 1.2, tail: 0.98, beakLength: 0.3, beakWidth: 0.13, upright: 0.55, beakUp: 0.5 },
    head: (x, y, z) => {
      const spot = Math.hypot((y + 0.2) * 0.9, z - 0.12) < 0.2 && x > 0.6;
      const bib = z > 0.2 && y < -0.08 && x < 0.3;
      const mask = z > 0.6 && Math.abs(y - 0.08) < 0.08 && x < 0.5;
      if (spot || bib || mask) return '#1d1817';
      return y > (z > 0 ? 0.24 : 0.24 + 0.4 * z) ? '#83452b' : '#fffaf0';
    },
    body: (x, y, z) => {
      if (z > 0.8 && x < 0.24 && y > -0.15) return '#1d1817';
      if (y < 0.12 * z) return y > -0.35 ? '#d8c4a8' : '#e9e1d5';
      return z < 0.5 && x < 0.55 && Math.sin(x * 26) > 0.2 ? '#2c201a' : '#a5784f';
    },
  },
};
