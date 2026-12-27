# Micro floppy animation

An interactive 3D model of the 3.5-inch micro floppy disk, the kind that was everywhere in the 80s and 90s. The metal shutter slides open, the disk spins, and the whole thing comes apart.

![Label side with the shutter open](docs/front.png)

## Try it

**[Open it in your browser](https://a-taylor.github.io/micro_floppy_animation/floppy.html)**, or download [`floppy.html`](floppy.html). It's one self-contained file that works offline.

| Do this | What happens |
| --- | --- |
| Drag the metal shutter | It slides open and the disk spins; let go and it springs shut |
| Drag the background, scroll | Orbit and zoom |
| <kbd>Space</kbd> | Play or pause |
| <kbd>F</kbd> | Flip to the other side |
| <kbd>E</kbd> | Explode or reassemble |
| <kbd>W</kbd>, or click the tab on the back | Slide the write-protect tab |
| <kbd>↑</kbd> <kbd>↓</kbd> | Change the spin speed (real drives run at 300 rpm) |
| <kbd>R</kbd> | Reset the view |

![Exploded view with each part labelled](docs/exploded.png)

![Hub side](docs/back.png)

## How accurate is it?

The main dimensions come from [ECMA-125](https://ecma-international.org/publications-and-standards/standards/ecma-125/), the 1987 standard for the high-density 3.5-inch disk: the case, head windows, hub and its holes, disk, locating holes and notches, plus which way the shutter opens and the disk turns.

The standard doesn't cover everything. The spring, liners, wiper tab, write-protect tab, shutter pressings and the ribs on the back are shaped by eye. The magnetic film is browner and more scuffed than a real one, because a clean disk looks motionless when it spins.

## Build

Needs [Node.js](https://nodejs.org).

```sh
npm install
npm run build   # bundles src/ into floppy.html
```

| File | Contents |
| --- | --- |
| `src/parts.js` | Geometry for every part, in millimetres, and the exploded view |
| `src/textures.js` | Label, brushed metal, plastic grain, liner and film, all drawn in code |
| `src/timeline.js` | Animation state: shutter, spring-back and spin |
| `src/main.js` | Scene, lighting, camera and controls |
| `src/index.html` | Page layout and styles |

To change the handwriting on the label, edit the `write(...)` lines in `src/textures.js` and rebuild.

## Credits

Built with [three.js](https://threejs.org) (MIT). The handwriting is [Covered By Your Grace](https://fonts.google.com/specimen/Covered+By+Your+Grace) by Kimberly Geswein (SIL Open Font License). See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Licence

[MIT](LICENSE) for the code in this repo. The bundled third-party pieces keep their own licences, listed above.
