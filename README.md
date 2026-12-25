<div align="center">

# MEGACLONK

**A hard, hand-inked survivor game that runs in your browser.**

[![Watch the MEGACLONK trailer](docs/media/preview.webp)](docs/media/trailer.mp4)

**[▶ Watch the full trailer (1:13, with sound)](docs/media/trailer.mp4)**

*Something is waiting. It has all night.*

</div>

You are a gravedigger gnome, or a frog of questionable magic, or a retired grandmother with a bag of frozen peas. Your weapons fire by themselves. Staying alive is your job.

Level up, build something terrible, find the gate and kill what comes out of it. Then do it twice more.

## Play

Open [`dist/MEGACLONK.html`](dist/MEGACLONK.html), press the **Download raw file** button, then open the file in a modern desktop browser. The whole game is that one file: no install, no server, and it works offline.

| Action | Key |
|---|---|
| Move / look | `W` `A` `S` `D` / mouse |
| Slide | `Shift` |
| Jump | `Space` |
| Open or use | `E` |
| Take a card | `1` `2` `3` |
| Stats and map | `Tab` |
| Pause | `Esc` |
| Full screen (in menus) | `F` |
| Try again after dying | `R` |

## How to survive

- **Slide through attacks, not away from them.** Nothing can touch you for the first quarter second. You carry two charges.
- **Cut it fine.** Slide at the last moment for a perfect dodge: time slows, a charge comes back and you hit much harder for a few seconds.
- **Break the big ones.** Bosses shrug off steady damage. Perfect dodges and slide kicks fill the gold line under their name. When it is full, they fall.
- **Bright red-orange always means danger.**

## What's in it

| | |
|---|---|
| ![Sliding through a pack of enemies](docs/media/slide.jpg) | ![A horde in the Scorchlands](docs/media/horde.jpg) |
| ![Choosing an upgrade card](docs/media/cards.jpg) | ![Shrimpu, Crustacean Assassin](docs/media/heroes.jpg) |
| ![The Undying](docs/media/boss.jpg) | ![The Undying gets back up](docs/media/undying.jpg) |

- **10 heroes**, two unlocked from the start and the rest bought with silver
- **18 weapons, 22 tomes and 34 items** to combine
- **15 kinds of enemy**, plus elites with powers such as splitting, exploding and shielding
- **3 worlds**, each with a boss: The Hollow King, Pharaoh of Ash and The Undying
- **3 difficulties:** Hard, Brutal and Unfair. There is no Easy.
- **28 quests** and permanent upgrades between runs

Every model, texture, icon, sound and piece of music is generated in code. The game ships with no image, model or audio files.

## Build it yourself

You need [Node.js](https://nodejs.org).

```bash
npm install
node tools/build.mjs --real=all --min --out=dist/MEGACLONK.html
```

| Folder | What's there |
|---|---|
| `src/world` | Terrain, props, shrines and hazards |
| `src/art` | Heroes, enemies, bosses and weapon models |
| `src/actors` | Movement, camera, enemy AI, boss fights and the test bot |
| `src/combat` | Weapons, items, upgrades and effects |
| `src/ui` | Menus, HUD, saves, music and sound |
| `src/core`, `src/data` | Shared systems, painted look, names and stats |
| `tools/trailer` | Films the trailer from the real game, frame by frame |

Built with [Three.js](https://threejs.org) and [esbuild](https://esbuild.github.io). Design notes are in [`docs/V2.md`](docs/V2.md).

## Hosting

It is a static site, so any static host works. Use these settings:

- **Build command:** `node tools/build.mjs --real=all --min --out=public/index.html`
- **Output folder:** `public`

## Support

If it killed you and you enjoyed it: **[Support Megaclonk](https://buymemomo.com/hibidhaan)**
