# Bird Cursor

**Are you ready to trade 10% efficiency for 100% cuteness?**

![A dialog asks the question. The pointer clicks Yes and turns into a tree sparrow.](gifs/hello.gif)

| It follows your pointer | Or it is your pointer | Leave it alone and it sleeps |
| --- | --- | --- |
| ![A yellow bird hops and flies after the pointer](gifs/follow.gif) | ![A tree sparrow ticks off a list with its beak](gifs/pointer.gif) | ![The yellow bird fluffs up, sleeps, and wakes when the pointer moves](gifs/sleep.gif) |

A small bird for your Mac. The clips show the real bird on a mock-up screen.

## Build and run

You need macOS 14 or later and Apple's command line tools (`xcode-select --install`).

```sh
./build.sh
open "Bird Cursor.app"
```

A bird icon appears in the menu bar. There you can:

- choose **Bird follows the pointer** (the default) or **Bird is the pointer**, where the tip of the beak is the click point
- choose the bird: a plain yellow one or a tree sparrow (*Passer montanus*)
- change its size, hide it, or quit

## Try it in a browser

```sh
python3 -m http.server -d web
```

Open http://localhost:8000. The checks are at http://localhost:8000/test.html.

## Is it really 10%?

For the computer, no. On a MacBook Air with an M4, an awake bird keeps about a third of one processor core busy, but slowly: 0.2 to 0.35 W for processor and graphics together. In an hour that is 0.4% to 0.7% of what the battery holds. This was measured with a scripted pointer and the screen off, so it leaves out the work macOS does to put the bird on the screen.

For your hand, measure it: http://localhost:8000/aim.html is a 3-minute test. You click 234 dots with the arrow and with the bird, and it says how much slower the bird makes you, and how sure it is. By the formula in a [1993 study](https://www.yorku.ca/mack/CHI93b.html) of pointers that lag behind the hand, 10% on these dots would take about 23 ms of extra delay. The bird's own delay has not been measured.

## Add your own bird

Birds are themes in [`web/themes.js`](web/themes.js): a list of colours, a body shape, and two small functions that paint the head and the body. Copy one, change it, and look at it in the browser. It appears on the page and in the app's menu by itself; run `./build.sh` again for the app.

## How it works

- `web/bird.js` builds the bird from code with [three.js](https://threejs.org) and works out its pose from springs. There is no model file and no recorded animation.
- `main.swift` shows that page in a small see-through window that moves with the bird. Clicks pass through it.

## Good to know

- It asks for no permissions and makes no network connections.
- It reads where the pointer is, its shape, mouse clicks, and how long ago a key was last pressed (never which key), so the bird can get out of the way while you type.
- Hiding the arrow and noticing when its shape changes use undocumented macOS functions. A macOS update may break them, and the App Store would not accept them. If the bird stops or the app quits, the arrow comes back.
- Tested on Apple silicon with macOS 26 only.

## Licence

MIT. three.js r170 is included under its own [MIT licence](web/three/LICENSE).
