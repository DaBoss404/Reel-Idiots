# 🎣 Reel Idiots

A goofy online **co-op 3D first-person fishing game** for 2–4 players, playable right in the browser.

## How to play

1. Open the game, type a name, pick a color.
2. **Host online game** → you get a 5-letter room code (and a "Copy invite link" button). Friends paste the code into **Join**. You can also **Play solo**.
3. Fish!

| Control | Action |
| --- | --- |
| WASD / mouse | Move / look (click the screen to grab the mouse) |
| Hold **Left Click**, release | Charge & cast |
| **Click** when the bobber dunks | Hook the fish |
| Reeling | Beat a series of random mini-challenges (timing, combos, mashing, rings, zones, darting) to pull the fish closer |
| **E** | Talk to the shop crab / birds / ferry · keep a catch |
| **Q** / **G** | Release a catch / put it in your Fish Tank |
| **I** / **J** / **Tab** | Bag / team Fishdex / leaderboard |
| **F** | Show off your best fish to everyone |
| **T** | Chat |
| Space / Shift | Jump / run |

**📱 Mobile mode** turns on automatically on phones and tablets (toggle it in the main menu, or add `?mobile=1` to the URL):
left thumb anywhere on the left side = joystick (push all the way to run), drag the right side to look,
hold the big 🎣 button to charge a cast and tap it to hook. While reeling, tap anywhere on the screen for the click
challenges (hold for the zone one) and on-screen arrows pop up for the combo and darting challenges. The ✋ button
appears next to shops, birds, the ferry and the tank; the top buttons open your bag, Fishdex, leaderboard, show off and chat.
Type `2012` into chat to open the cheat menu on mobile.

## Features

- **Challenge-based reeling** – every stage of a fight is a random mini-challenge. Clear it and the fish comes closer; mess up and you lose a try. Bigger fish need more stages, give fewer tries and are harder. Better rods give more tries, better reels give more time.
- **Dark water** – you only see the shadows of the fish swimming below.
- **Mythic fish** – one per island (MEGALODON, Frost Wyrm, The Kraken, Abyssal Leviathan): enormous, worth a fortune and the hardest fish in the game.
- **Don't swim out too far** – you can jump into the deep ocean, but stay in for 30 seconds and the island's mythic eats you. You respawn with no fish, and the team wallet is emptied.
- **Shared team wallet, personal gear** – all money goes into one pot, but every rod, reel, bait, lure, storage upgrade and gadget you buy is *only for you*.
- **Sell to birds** – Pelican Pete pays extra for big fish (10 kg+), Gary the Gull pays more for small fish and *loves junk*.
- **48 funny species** across 4 islands, including **The Chonk**, the **Mimic Octopus** (it disguises itself as other fish in the water *and* on your line), Pufferfish, MEGA CHONK and more.
- **Shiny (x5) and Golden (x15) variants** of every fish.
- **Fish Tanks** on every island – put any fish in your tank and it earns the team money over time. Everyone's tank fish swim together.
- **Progress together** – save up as a team to unlock Frosty Lake, Rocky Coast and the Deep Ocean Rig via the ferry.
- **Shared world** – everyone sees each other, each other's lines and bobbers, the same fish swimming in the water, everyone's tank fish, and show-offs. Team Fishdex + leaderboards for biggest and most valuable catches.
- Saves automatically in your browser (the host's browser stores the team wallet/progress; each player's gear and bag are stored on their own device).

## Tech

- [Three.js](https://threejs.org/) for all graphics (every model is procedural – no asset files).
- [PeerJS](https://peerjs.com/) (WebRTC) for multiplayer: the host's browser runs the shared world and friends connect peer-to-peer, so it works on static hosting like Vercel with no game server. Uses the free public PeerJS matchmaking server.
- [Vite](https://vitejs.dev/) build.

```bash
npm install
npm run dev     # local dev server
npm run build   # production build in dist/
```

### Deploying to Vercel

Import this repository at <https://vercel.com/new>. Vercel auto-detects Vite (`vercel.json` is included) — no settings to change. Every push to `main` redeploys.

### Notes

- Multiplayer is peer-to-peer. On a few very strict networks (some school/corporate Wi-Fi), WebRTC can be blocked; try a different network or a phone hotspot if friends can't connect.
- For local multiplayer testing with your own PeerJS server: `?peerhost=127.0.0.1&peerport=9000`.
