
# Phant-o-the-wisp

## Concept

My execution is inspired by near-death experiences in which people describe seeing themselves travel through a tunnel towards a light. The Phantom is surrounded by three will-o'-the-wisps. In folklore, these mysterious floating flames often appear alongside ghosts. The title ‘Phant-o-the-wisp’ is a pun. The background is a tunnel of moving black and white stripes. This pattern is inspired by the film ‘Beetlejuice’. Wherever you see the pattern, you know you are in the afterlife.

## Implementation

- **1 hour:** Vite application setup, boilerplate code, Three.js setup, initial scene structure, OrbitControls, CSS and clean up function.
- **2 hours:** Phantom material implementation, translucent glass effect with background distortion, Fresnel effect, fade in, fade out and animated surface stripes.
- **1 hour:** Tunnel material implementation, same surface stripes as the Phantom.
- **2 hours:** Wisps experiments and implementation. Creating frames with shaders is a challenging task. I sped up the process to fit it in 2 hours by finding a flame example online ([https://yoa3d.com/demo/flame/](https://yoa3d.com/demo/flame/)), ripping the source code off it. I then asked AI to analyse and teach me how to recreate it. The process involves making a sphere first, distorting it into an egg shape, randomising the shape with procedural TSL noise (replacing the original noise texture), applying a texture map to it and randomising the texture with material capture.

## Evaluation

My original concept for the background was a dark forest using a sky cube, but I abandoned it because it was not visually interesting enough, and I had no time to recreate the trees in 3D. I wanted to add a light source at the top end of the tunnel to represent heaven. But I decided against it as it did not have the wow effect. There is a minor bug where the wisps interfere with the Phantom at certain viewing angles, but I did not have time to investigate. Given more time, I would have made the wisps attracted to or dispelled by the mouse. I would have liked to add a colour palette to the UI so users can make it red and white or brown and white (McDonald's sundae inspired versions).
