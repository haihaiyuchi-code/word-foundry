// A tiny seeded random source (mulberry32) plus the letter bag: the falling
// letters are drawn weighted by how often each letter shows up in English,
// with vowels common enough that a word is usually forgeable. The same seed
// always drops the same letters in the same order.
const LETTER_WEIGHTS = [
  ['e', 12], ['a', 9], ['i', 9], ['o', 8], ['n', 6], ['r', 6], ['t', 6],
  ['l', 4], ['s', 4], ['u', 4], ['d', 4], ['g', 3], ['b', 2], ['c', 2],
  ['m', 2], ['p', 2], ['f', 2], ['h', 2], ['v', 2], ['w', 2], ['y', 2],
  ['k', 1], ['j', 1], ['x', 1], ['q', 1], ['z', 1],
];
const BAG = [];
for (const [letter, weight] of LETTER_WEIGHTS) {
  for (let i = 0; i < weight; i += 1) BAG.push(letter);
}
// Vowels, weighted the same way: every third falling letter is one of these,
// so the tray can almost always spell something.
const VOWELS = ['e', 'e', 'e', 'a', 'a', 'i', 'i', 'o', 'o', 'u'];

export function createRandom(seed) {
  let state = seed >>> 0;
  let draws = 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** An integer from 0 (inclusive) to `max` (exclusive). */
    int(max) {
      return Math.floor(next() * max);
    },
    /** True with probability `p`. */
    chance(p) {
      return next() < p;
    },
    /** One letter from the weighted bag, a vowel every third draw. */
    letter() {
      draws += 1;
      if (draws % 3 === 0) return VOWELS[Math.floor(next() * VOWELS.length)];
      return BAG[Math.floor(next() * BAG.length)];
    },
  };
}
