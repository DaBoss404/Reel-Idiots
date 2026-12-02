// ---------------------------------------------------------------------------
// Reel Idiots — game data: fish, islands, gear
// ---------------------------------------------------------------------------

export const RARITIES = {
  junk:      { name: 'Junk',      color: '#9e8f73', rank: 0, spawn: 7,   pay: 1 },
  common:    { name: 'Common',    color: '#e0e6ea', rank: 1, spawn: 58,  pay: 1 },
  uncommon:  { name: 'Uncommon',  color: '#6ee07a', rank: 2, spawn: 24,  pay: 1.4 },
  rare:      { name: 'Rare',      color: '#4fb3ff', rank: 3, spawn: 9,   pay: 2 },
  epic:      { name: 'Epic',      color: '#c86bff', rank: 4, spawn: 3.5, pay: 3 },
  legendary: { name: 'Legendary', color: '#ffb23f', rank: 5, spawn: 1.6, pay: 4.5 },
  mythic:    { name: 'MYTHIC',    color: '#ff3b5c', rank: 6, spawn: 0.5, pay: 7 },
};

export const VARIANTS = {
  normal: { name: '',       mult: 1 },
  shiny:  { name: 'Shiny',  mult: 8 },
  golden: { name: 'Golden', mult: 25 },
};

// shape: fish | puffer | chonk | octopus | eel | boot | crab | shark | angler | squid | disc | rock | toaster
// size: visual length (m) at average weight. strength: how hard it pulls (0.2 weak .. 4 monstrous)
export const FISH = [
  // ---------------- Starter Isle ----------------
  { id: 'snackerel', name: 'Snackerel', island: 'starter', rarity: 'common', kg: [0.2, 0.9], value: 8, strength: 0.25, size: 0.45,
    shape: 'fish', colors: ['#7fb8e6', '#e8f4ff', '#4b84b8'], desc: 'Tastes like regret and sea salt.' },
  { id: 'bluegill_bill', name: 'Bluegill Bill', island: 'starter', rarity: 'common', kg: [0.3, 1.6], value: 12, strength: 0.3, size: 0.55,
    shape: 'fish', colors: ['#4a7fd8', '#ffd27a', '#2b4f99'], extras: ['mustache'], desc: 'Owes you twenty bucks. Will never pay it back.' },
  { id: 'honkfish', name: 'Honkfish', island: 'starter', rarity: 'uncommon', kg: [0.5, 2.2], value: 30, strength: 0.45, size: 0.6,
    shape: 'fish', colors: ['#ff8a2a', '#ffffff', '#222222'], extras: ['nose', 'stripes'], desc: 'HONK. That is all it says. HONK.' },
  { id: 'pufferfish', name: 'Pufferfish', island: 'starter', rarity: 'uncommon', kg: [0.5, 3], value: 40, strength: 0.5, size: 0.6,
    shape: 'puffer', colors: ['#f2d46b', '#fff6cf', '#c9a33b'], desc: 'Inflates when emotionally overwhelmed. Which is always.' },
  { id: 'old_boot', name: 'Old Boot', island: 'starter', rarity: 'junk', kg: [0.5, 1.2], value: 3, strength: 0.15, size: 0.4,
    shape: 'boot', colors: ['#6b4a2b', '#3d2a18', '#d9d0c0'], desc: 'Still has a sock in it. Still warm. Why is it warm?' },
  { id: 'sad_sunfish', name: 'Sad Sunfish', island: 'starter', rarity: 'rare', kg: [5, 30], value: 160, strength: 0.9, size: 1.3,
    shape: 'disc', colors: ['#b9c4cf', '#e5ebf0', '#8795a3'], desc: 'Having a really rough week. Be gentle.' },
  { id: 'mimic_octopus', name: 'Mimic Octopus', island: 'starter', rarity: 'epic', kg: [2, 8], value: 650, strength: 1.2, size: 0.9,
    shape: 'octopus', colors: ['#d9775a', '#f5c3a8', '#a34a33'], mimic: true, desc: 'A master of disguise. It was pretending to be something else the whole time.' },
  { id: 'chonk', name: 'The Chonk', island: 'starter', rarity: 'legendary', kg: [60, 260], value: 2600, strength: 2.4, size: 3.2,
    shape: 'chonk', colors: ['#8fa86b', '#e9e2b8', '#5d7343'], desc: 'An absolute unit. Has never once skipped a meal. Or a second meal.' },

  { id: 'jelly_belly', name: 'Jelly Belly', island: 'starter', rarity: 'common', kg: [0.3, 1.2], value: 14, strength: 0.25, size: 0.5,
    shape: 'jelly', colors: ['#ff9ad5', '#ffd1ec', '#ff5fb8'], desc: 'Wobbly. Squishy. Mildly stingy. 10/10 would boop.' },
  { id: 'smoochfish', name: 'Smoochfish', island: 'starter', rarity: 'common', kg: [0.4, 1.5], value: 15, strength: 0.3, size: 0.5,
    shape: 'fish', colors: ['#ffb347', '#ffe0b0', '#ff7a3a'], extras: ['lips'], desc: 'It just wants a smooch. It will not take no for an answer.' },
  { id: 'cool_tuna', name: 'Cool Tuna', island: 'starter', rarity: 'uncommon', kg: [2, 8], value: 55, strength: 0.6, size: 0.9,
    shape: 'fish', colors: ['#3d5a99', '#c9d6f0', '#26386b'], extras: ['sunglasses'], desc: 'Too cool for your bait. Bites anyway.' },
  { id: 'flat_soda', name: 'Flat Soda Can', island: 'starter', rarity: 'junk', kg: [0.1, 0.4], value: 4, strength: 0.1, size: 0.25,
    shape: 'can', colors: ['#e2312f', '#ffffff', '#c0c6cc'], desc: 'Still fizzing. Somehow. Do not drink.' },
  { id: 'pancake_ray', name: 'Pancake Ray', island: 'starter', rarity: 'rare', kg: [4, 25], value: 230, strength: 0.95, size: 1.4,
    shape: 'ray', colors: ['#c9a06b', '#f2e2c4', '#8a6a3f'], desc: 'Flat as a pancake. Twice as syrupy. Serve with butter.' },

  { id: 'megalodon', name: 'MEGALODON', island: 'starter', rarity: 'mythic', kg: [20000, 60000], value: 9000, strength: 5.2, size: 11,
    shape: 'shark', colors: ['#5f7385', '#e3e9ee', '#3d4d5c'], extras: ['jaws'], mythic: true,
    desc: 'Extinct? Apparently not. Eats swimmers who stay in the deep water too long.' },

  // ---------------- Frosty Lake ----------------
  { id: 'brrrout', name: 'Brrrout', island: 'frost', rarity: 'common', kg: [0.5, 3], value: 26, strength: 0.4, size: 0.6,
    shape: 'fish', colors: ['#9fb7c9', '#f0f6fa', '#d46a8a'], extras: ['scarf'], desc: 'Wears a tiny scarf. Still freezing.' },
  { id: 'frozen_fishstick', name: 'Frozen Fishstick', island: 'frost', rarity: 'junk', kg: [0.2, 0.5], value: 6, strength: 0.1, size: 0.3,
    shape: 'toaster', colors: ['#e3a64a', '#f2d29b', '#e3a64a'], desc: 'Someone lost their lunch. Like, a long time ago.' },
  { id: 'snowball_puffer', name: 'Snowball Puffer', island: 'frost', rarity: 'uncommon', kg: [1, 4], value: 85, strength: 0.6, size: 0.7,
    shape: 'puffer', colors: ['#ffffff', '#e8f6ff', '#bfe3ff'], desc: 'Please do not throw it at your friends. (Do it.)' },
  { id: 'icicle_pike', name: 'Icicle Pike', island: 'frost', rarity: 'uncommon', kg: [2, 9], value: 110, strength: 0.8, size: 1.4,
    shape: 'eel', colors: ['#a7e3ff', '#ffffff', '#5aaee0'], desc: 'Pointy. Cold. Judgmental.' },
  { id: 'yeti_crab', name: 'Yeti Crab', island: 'frost', rarity: 'rare', kg: [3, 10], value: 320, strength: 1.0, size: 0.8,
    shape: 'crab', colors: ['#f2efe6', '#ffffff', '#c9bfa8'], extras: ['fur'], desc: 'Hairy. Like, REALLY hairy. Needs a haircut.' },
  { id: 'brain_freeze_eel', name: 'Brain Freeze Eel', island: 'frost', rarity: 'epic', kg: [5, 16], value: 950, strength: 1.5, size: 2.0,
    shape: 'eel', colors: ['#7ad0ff', '#ff7ad9', '#3d8fd1'], desc: 'Looking at it directly gives you a headache.' },
  { id: 'chonksicle', name: 'Chonksicle', island: 'frost', rarity: 'legendary', kg: [100, 400], value: 6200, strength: 2.9, size: 3.8,
    shape: 'chonk', colors: ['#b8e4ff', '#ffffff', '#7fb8e0'], extras: ['icecap'], desc: 'The Chonk\'s frosty cousin. Even chonkier. Somehow.' },

  { id: 'tuxedo_trout', name: 'Tuxedo Trout', island: 'frost', rarity: 'common', kg: [0.5, 2.5], value: 28, strength: 0.4, size: 0.6,
    shape: 'fish', colors: ['#222833', '#ffffff', '#111111'], extras: ['bowtie'], desc: 'Dressed for a fancy dinner. Is, unfortunately, the dinner.' },
  { id: 'freezer_jelly', name: 'Freezer Jelly', island: 'frost', rarity: 'uncommon', kg: [1, 3], value: 90, strength: 0.55, size: 0.7,
    shape: 'jelly', colors: ['#9fe3ff', '#e8f9ff', '#5ac8f0'], desc: 'Accidentally invented the slushie.' },
  { id: 'narwhal_jr', name: 'Narwhal Jr.', island: 'frost', rarity: 'rare', kg: [20, 60], value: 680, strength: 1.4, size: 2.0,
    shape: 'fish', colors: ['#c4ccd6', '#f2f5f8', '#8a96a3'], extras: ['sword'], desc: 'The unicorn of the sea. Smaller than advertised.' },

  { id: 'frost_wyrm', name: 'FROST WYRM', island: 'frost', rarity: 'mythic', kg: [15000, 45000], value: 14000, strength: 5.6, size: 13,
    shape: 'eel', colors: ['#bfe8ff', '#ffffff', '#5aa8e0'], extras: ['bigmouth'], mythic: true,
    desc: 'An ice-breathing sea serpent. The lake is not frozen. It is AFRAID.' },

  // ---------------- Rocky Coast ----------------
  { id: 'pebblefish', name: 'Pebblefish', island: 'rocky', rarity: 'common', kg: [1, 4], value: 45, strength: 0.5, size: 0.5,
    shape: 'rock', colors: ['#8c8c8c', '#b5b5b5', '#5e5e5e'], desc: 'It\'s a rock. No wait. It blinked.' },
  { id: 'soggy_phone', name: 'Soggy Phone', island: 'rocky', rarity: 'junk', kg: [0.2, 0.3], value: 15, strength: 0.1, size: 0.25,
    shape: 'toaster', colors: ['#2b2b2b', '#4fb3ff', '#2b2b2b'], desc: '43 missed calls from "Mom".' },
  { id: 'rock_lobster', name: 'Rock Lobster', island: 'rocky', rarity: 'uncommon', kg: [2, 6], value: 150, strength: 0.9, size: 0.8,
    shape: 'crab', colors: ['#e0482f', '#ffb199', '#9e2a18'], desc: 'Born to party. Forced to be a lobster.' },
  { id: 'grumpy_grouper', name: 'Grumpy Grouper', island: 'rocky', rarity: 'uncommon', kg: [5, 22], value: 190, strength: 1.0, size: 1.2,
    shape: 'fish', colors: ['#7a6a4f', '#c9b48a', '#4f4330'], extras: ['frown'], desc: 'Hates you specifically.' },
  { id: 'nailhead_shark', name: 'Nailhead Shark', island: 'rocky', rarity: 'rare', kg: [20, 80], value: 720, strength: 1.6, size: 2.2,
    shape: 'shark', colors: ['#7f93a3', '#e6edf2', '#56687a'], desc: 'The hammerhead\'s cheaper, pointier cousin.' },
  { id: 'mimic_octopus_rocky', name: 'Mimic Octopus', island: 'rocky', rarity: 'epic', kg: [3, 10], value: 800, strength: 1.4, size: 1.0,
    shape: 'octopus', colors: ['#7f6aa8', '#c7b8e6', '#4f3f78'], mimic: true, dexId: 'mimic_octopus', desc: 'A master of disguise. This one dresses in purple.' },
  { id: 'boulder_chonk', name: 'Boulder Chonk', island: 'rocky', rarity: 'legendary', kg: [150, 500], value: 13000, strength: 3.3, size: 4.4,
    shape: 'chonk', colors: ['#8a8278', '#cfc7bb', '#5e574e'], extras: ['barnacles'], desc: 'Mostly rock. Partly chonk. Entirely heavy.' },

  { id: 'gravel_ray', name: 'Gravel Ray', island: 'rocky', rarity: 'common', kg: [2, 8], value: 60, strength: 0.6, size: 1.1,
    shape: 'ray', colors: ['#8c8a84', '#cfcbc2', '#5e5c57'], desc: 'Camouflaged as the floor. Steps on you back.' },
  { id: 'hermit_karen', name: 'Hermit Karen', island: 'rocky', rarity: 'uncommon', kg: [1, 4], value: 130, strength: 0.8, size: 0.7,
    shape: 'crab', colors: ['#ff9ab0', '#ffd6df', '#d9607a'], extras: ['shell'], desc: 'Would like to speak to the manager of the ocean.' },
  { id: 'swordfish_steve', name: 'Swordfish Steve', island: 'rocky', rarity: 'rare', kg: [15, 60], value: 820, strength: 1.7, size: 2.2,
    shape: 'fish', colors: ['#4a6fa5', '#dce6f2', '#2e4a73'], extras: ['sword'], desc: 'Fences professionally. Has a podcast about it.' },

  { id: 'kraken', name: 'THE KRAKEN', island: 'rocky', rarity: 'mythic', kg: [30000, 80000], value: 22000, strength: 6.0, size: 12,
    shape: 'octopus', colors: ['#8a2a3a', '#e07a8a', '#5a1020'], mythic: true,
    desc: 'Released. Unfortunately. Has strong opinions about ships.' },

  // ---------------- Deep Ocean ----------------
  { id: 'lamp_larry', name: 'Lamp Larry', island: 'deep', rarity: 'common', kg: [3, 10], value: 210, strength: 0.9, size: 0.8,
    shape: 'angler', colors: ['#3d3a5c', '#5f5a8a', '#2a2840'], desc: 'Leaves the light on for you.' },
  { id: 'unlucky_toaster', name: 'Unlucky Toaster', island: 'deep', rarity: 'junk', kg: [2, 3], value: 40, strength: 0.2, size: 0.4,
    shape: 'toaster', colors: ['#c0c6cc', '#2b2b2b', '#c0c6cc'], desc: 'Do NOT plug it in.' },
  { id: 'ghost_squid', name: 'Ghost Squid', island: 'deep', rarity: 'uncommon', kg: [5, 15], value: 420, strength: 1.1, size: 1.3,
    shape: 'squid', colors: ['#d8f3ff', '#ffffff', '#9fd8f0'], desc: 'Boo. (It\'s shy.)' },
  { id: 'abyssal_puffer', name: 'Abyssal Puffer', island: 'deep', rarity: 'rare', kg: [4, 12], value: 1250, strength: 1.4, size: 0.9,
    shape: 'puffer', colors: ['#5a2f7a', '#a36fd1', '#2e1640'], desc: 'Inflates with pure existential dread.' },
  { id: 'baby_kraken', name: 'Baby Kraken', island: 'deep', rarity: 'epic', kg: [30, 90], value: 4200, strength: 2.2, size: 2.0,
    shape: 'octopus', colors: ['#c43d5a', '#ff9fb3', '#7a1f33'], desc: 'Just a baby! Do not meet its mother.' },
  { id: 'mimic_octopus_deep', name: 'Mimic Octopus', island: 'deep', rarity: 'rare', kg: [4, 12], value: 1100, strength: 1.5, size: 1.0,
    shape: 'octopus', colors: ['#3fa58f', '#a8f0df', '#1f6b5a'], mimic: true, dexId: 'mimic_octopus', desc: 'Even deeper. Even sneakier.' },
  { id: 'void_jelly', name: 'Void Jelly', island: 'deep', rarity: 'common', kg: [2, 6], value: 230, strength: 0.8, size: 0.9,
    shape: 'jelly', colors: ['#5a2f9a', '#b98cff', '#3a1a6b'], desc: 'Stared into the abyss. The abyss wobbled back.' },
  { id: 'gulper_greg', name: 'Gulper Greg', island: 'deep', rarity: 'uncommon', kg: [8, 25], value: 480, strength: 1.2, size: 1.8,
    shape: 'eel', colors: ['#2a2a3a', '#5a5a7a', '#141420'], extras: ['bigmouth'], desc: 'Mouth: enormous. Brain: tiny. Vibes: immaculate.' },
  { id: 'disco_ray', name: 'Disco Ray', island: 'deep', rarity: 'rare', kg: [5, 20], value: 1350, strength: 1.5, size: 1.6,
    shape: 'ray', colors: ['#2b1f4a', '#ff6bd6', '#6bf0ff'], extras: ['disco'], desc: 'Glows in 16 colors. Only dances on Fridays.' },
  { id: 'abyssal_swordfish', name: 'Abyssal Swordfish', island: 'deep', rarity: 'epic', kg: [40, 120], value: 4600, strength: 2.4, size: 2.8,
    shape: 'fish', colors: ['#1f2f4a', '#6f86a8', '#0f1a2e'], extras: ['sword'], desc: 'Fences in total darkness. Has never lost. Has never seen.' },
  { id: 'mega_chonk', name: 'MEGA CHONK', island: 'deep', rarity: 'legendary', kg: [500, 2000], value: 42000, strength: 3.9, size: 6.5,
    shape: 'chonk', colors: ['#4a6b8a', '#c9d9e6', '#2e4a63'], extras: ['crown'], desc: 'The final boss of snacking. Legends say it ate a submarine.' },
  { id: 'leviathan', name: 'ABYSSAL LEVIATHAN', island: 'deep', rarity: 'mythic', kg: [80000, 200000], value: 45000, strength: 6.6, size: 16,
    shape: 'angler', colors: ['#1a1030', '#4a2a7a', '#0a0518'], mythic: true,
    desc: 'The thing the MEGA CHONK has nightmares about. Its lure is the size of a car.' },
];

export const FISH_BY_ID = Object.fromEntries(FISH.map((f) => [f.id, f]));
export const dexKey = (f) => f.dexId || f.id;

export const ISLANDS = [
  { id: 'starter', name: 'Starter Isle', cost: 0, origin: [0, 0], radius: 46, peak: 7, seed: 1.3,
    sky: '#8fd3ff', fog: '#bfe8ff', water: ['#3fd0d8', '#1b7fbf'], land: 'tropical',
    blurb: 'Sunny beaches, a wobbly dock and some suspicious seagulls.' },
  { id: 'frost', name: 'Frosty Lake', cost: 1500, origin: [900, 0], radius: 50, peak: 12, seed: 4.1,
    sky: '#cfe3f2', fog: '#e8f2fa', water: ['#86c6e0', '#3d7fa8'], land: 'snow',
    blurb: 'Snowy pines, icy water and fish that wear scarves.' },
  { id: 'rocky', name: 'Rocky Coast', cost: 8000, origin: [0, 900], radius: 52, peak: 18, seed: 7.7,
    sky: '#9fc2d9', fog: '#b8ccd9', water: ['#3aa5a0', '#1f5f78'], land: 'rocky',
    blurb: 'Jagged cliffs, crashing waves and very grumpy groupers.' },
  { id: 'deep', name: 'Deep Ocean Rig', cost: 40000, origin: [900, 900], radius: 22, peak: 1.2, seed: 2.9,
    sky: '#4a6a99', fog: '#3f5a85', water: ['#1f5c8a', '#0a1f40'], land: 'deep',
    blurb: 'An old rig above the abyss. Home of the MEGA CHONK.' },
];
export const ISLAND_BY_ID = Object.fromEntries(ISLANDS.map((i) => [i.id, i]));

// --------------------------- Gear (per player!) ---------------------------
export const GEAR = {
  rod: {
    label: 'Rods', note: 'Stronger rods resist line snapping and cast farther.',
    items: [
      { id: 'twig', name: 'Twig on a String', price: 0, power: 1.0, cast: 18, color: '#8a5a2b', desc: 'Found it on the ground. Works, mostly.' },
      { id: 'bamboo', name: 'Bamboo Rod', price: 200, power: 1.45, cast: 24, color: '#c9b24a', desc: 'Bendy and reliable.' },
      { id: 'fiberglass', name: 'Fiberglass Flinger', price: 1100, power: 2.1, cast: 30, color: '#3f9be0', desc: 'Now we\'re fishing.' },
      { id: 'carbon', name: 'Carbon Crusher', price: 5500, power: 3.0, cast: 36, color: '#333333', desc: 'Lightweight. Heavy duty. Very shiny.' },
      { id: 'chonkhauler', name: 'Chonk Hauler 9000', price: 22000, power: 4.6, cast: 44, color: '#ff4fa3', desc: 'Engineered specifically to defeat chonks.' },
    ],
  },
  reel: {
    label: 'Reels', note: 'Faster reels pull fish in quicker.',
    items: [
      { id: 'rusty', name: 'Rusty Reel', price: 0, speed: 1.0, desc: 'Squeaks. Constantly.' },
      { id: 'spinner', name: 'Spinner Reel', price: 300, speed: 1.35, desc: 'Smooth and clicky.' },
      { id: 'turbo', name: 'Turbo Reel', price: 1600, speed: 1.8, desc: 'Has racing stripes. Faster because of them.' },
      { id: 'hyper', name: 'Hyper Reel X', price: 7500, speed: 2.5, desc: 'Breaks the sound barrier. Allegedly.' },
    ],
  },
  bait: {
    label: 'Bait', note: 'Better bait = faster bites and more rare fish.',
    items: [
      { id: 'bread', name: 'Bread Crumbs', price: 0, bite: 1.0, rare: 0, desc: 'Day-old. Fish are not impressed.' },
      { id: 'worms', name: 'Wiggly Worms', price: 150, bite: 1.4, rare: 0.15, desc: 'They wiggle. Fish love a wiggle.' },
      { id: 'shrimp', name: 'Spicy Shrimp', price: 900, bite: 1.8, rare: 0.35, desc: 'Marinated in hot sauce. Irresistible.' },
      { id: 'glitter', name: 'Glitter Squid', price: 4500, bite: 2.4, rare: 0.7, desc: 'Sparkly. Fabulous. Deadly.' },
    ],
  },
  lure: {
    label: 'Lucky Lures', note: 'Luck boosts rarity, size, and Shiny/Golden chances.',
    items: [
      { id: 'plain', name: 'Plain Hook', price: 0, luck: 0, desc: 'It\'s a hook.' },
      { id: 'clover', name: 'Clover Lure', price: 450, luck: 0.35, desc: 'Four leaves. Five if you squint.' },
      { id: 'rainbow', name: 'Rainbow Spoon', price: 2800, luck: 0.8, desc: 'Shimmers in every color, including new ones.' },
      { id: 'duck', name: 'Golden Rubber Duck', price: 13000, luck: 1.5, desc: 'Squeak of destiny.' },
    ],
  },
  storage: {
    label: 'Fish Storage', note: 'Carry more fish before you have to visit the birds.',
    items: [
      { id: 'bucket', name: 'Leaky Bucket', price: 0, slots: 6, desc: 'Holds 6 fish. And some water. Briefly.' },
      { id: 'cooler', name: 'Picnic Cooler', price: 250, slots: 12, desc: 'Holds 12 fish and a sandwich.' },
      { id: 'crate', name: 'Big Crate', price: 1500, slots: 25, desc: 'Holds 25 fish. Smells forever.' },
      { id: 'fridge', name: 'Fish Fridge', price: 6500, slots: 50, desc: 'Holds 50 fish. Don\'t ask how you carry it.' },
    ],
  },
  gear: {
    label: 'Equipment', note: 'Handy gadgets. Each one is a permanent unlock for YOU.',
    toggles: true,
    items: [
      { id: 'flipflops', name: 'Speedy Flip-Flops', price: 350, desc: '+40% move speed. Slap slap slap.' },
      { id: 'bitebell', name: 'Bite Bell', price: 650, desc: 'Rings on a bite and gives you 60% more time to hook.' },
      { id: 'sonar', name: 'Sonar Hat', price: 2200, desc: 'See rarity glows over fish swimming nearby.' },
      { id: 'petbowl', name: 'Giant Fish Tank', price: 3000, desc: 'Your fish tank holds 10 fish instead of 4.' },
    ],
  },
};

export const GEAR_BY_ID = {};
for (const [cat, c] of Object.entries(GEAR)) for (const it of c.items) GEAR_BY_ID[it.id] = { ...it, cat };

export function fishValue(sp, kg, variant) {
  const mid = (sp.kg[0] + sp.kg[1]) / 2;
  return Math.max(1, Math.round(sp.value * Math.pow(kg / mid, 0.7) * RARITIES[sp.rarity].pay * VARIANTS[variant].mult));
}

export function fishLength(sp, kg) {
  const mid = (sp.kg[0] + sp.kg[1]) / 2;
  return sp.size * Math.cbrt(kg / mid);
}

export const PET_INCOME_INTERVAL = 10; // seconds
export function petIncome(pet) {
  const rank = RARITIES[FISH_BY_ID[pet.sp]?.rarity]?.rank ?? 1;
  const vmult = pet.variant === 'golden' ? 3 : pet.variant === 'shiny' ? 2 : 1; // shinies earn extra in the tank
  return Math.min(5000, Math.max(1, Math.round(pet.value * 0.02 * (1 + rank * 0.15) * vmult)));
}

// Birds that buy fish
export const BIRDS = {
  pelican: {
    name: 'Pelican Pete', line: 'BIG fish for my BIG pouch! I pay extra for anything 10kg+.',
    price: (f) => Math.round(f.value * (f.kg >= 10 ? 1.3 : 0.85)),
  },
  seagull: {
    name: 'Gary the Gull', line: 'MINE! Small snacks and SHINY JUNK. I love junk.',
    price: (f) => {
      const sp = FISH_BY_ID[f.sp];
      if (sp && sp.rarity === 'junk') return Math.round(f.value * 3);
      return Math.round(f.value * (f.kg < 10 ? 1.2 : 0.7));
    },
  },
};

export const fmtMoney = (n) => '$' + Math.floor(n).toLocaleString('en-US');
export const fmtKg = (kg) => (kg >= 100 ? kg.toFixed(0) : kg >= 10 ? kg.toFixed(1) : kg.toFixed(2)) + ' kg';
