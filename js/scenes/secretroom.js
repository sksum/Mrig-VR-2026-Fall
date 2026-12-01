// SECRET ROOM: 4 transparent walls in real physical meters, modular wall
// canvases for virtual decor, and an animated GIF window.

import { G2 } from "../util/g2.js";

// ROOM DIMENSIONS IN METERS -- tune these to your real physical space.
const ROOM = { width: 4, depth: 3, height: 2.5 };

// WALL GEOMETRY: u = horizontal meters along wall (0 = left edge),
// v = meters above floor. Walls face inward.
const WALLS = {
   north: { pos: [0, ROOM.height/2, -ROOM.depth/2], ry:  0             , len: ROOM.width  },
   south: { pos: [0, ROOM.height/2,  ROOM.depth/2], ry:  Math.PI       , len: ROOM.width  },
   west : { pos: [-ROOM.width/2, ROOM.height/2, 0], ry:  Math.PI / 2   , len: ROOM.depth },
   east : { pos: [ ROOM.width/2, ROOM.height/2, 0], ry: -Math.PI / 2   , len: ROOM.depth },
};

let nextTextureChannel = 3; // 1-11 are free per-scene (12-15 are font textures)

// Add a 2D-canvas panel on a wall. Returns the G2 -- draw decor in g2.render.
function addWallCanvas(model, wallName, u, v, wMeters, hMeters) {
   let wall = WALLS[wallName];
   let g2 = new G2();
   let ch = nextTextureChannel++;
   model.txtrSrc(ch, g2.getCanvas());
   // local coords on the wall: x = u - len/2 from wall center, y = v - height/2
   model.add('square').txtr(ch)
      .turnY(wall.ry)
      .move(u - wall.len/2, v - ROOM.height/2, -ROOM.depth/2 + .01)
      .scale(wMeters/2, hMeters/2, .001);
   return g2;
}

export const init = async model => {

   // RESET GLOBAL INPUT HANDLERS -- scenes that assign inputEvents.onPress
   // etc. leave the assignment on the singleton across scene reloads.

   inputEvents.onPress = inputEvents.onRelease = hand => {};

   // 4 TRANSPARENT WALLS (visible from inside)

   for (let name in WALLS) {
      let w = WALLS[name];
      model.add('square').turnY(w.ry).move(...w.pos)
         .scale(w.len/2, ROOM.height/2, .001)
         .color(1, 1, 1, .12).opacity(.15);
   }

   // MODULAR WALL CANVASES -- add canvases anywhere by calling addWallCanvas
   // (none by default now; the window below is an example of a texture panel).

   // ANIMATED GIF WINDOW -- same wall as the door (north).
   // Frames are decoded with ImageDecoder (WebCodecs) onto a canvas that
   // clay re-uploads as a texture every frame, so the ravens animate.

   const WINDOW = { u: 2.5, v: 1.6, w: .9 };          // position/width in meters
   let gifCanvas = document.createElement('canvas');
   gifCanvas._animate = true;                        // tells clay to re-upload every frame
   gifCanvas.width = 439; gifCanvas.height = 390;
   let gifCtx = gifCanvas.getContext('2d');
   model.txtrSrc(nextTextureChannel, gifCanvas);
   model.add('square').txtr(nextTextureChannel++)
      .turnY(WALLS.north.ry)
      .move(WINDOW.u - ROOM.width/2, WINDOW.v - ROOM.height/2, -ROOM.depth/2 + .01)
      .scale(WINDOW.w/2, WINDOW.w/2 * 390/439, .001);

   try {
      let response = await fetch('./media/images/medieval-window.gif');
      let decoder = new ImageDecoder({
         data: await response.arrayBuffer(),
         type: 'image/gif',
      });
      let frame = 0;
      let playGif = async () => {
         let { image } = await decoder.decode({ frameIndex: frame });
         gifCtx.drawImage(image, 0, 0, gifCanvas.width, gifCanvas.height);
         let delay = image.duration / 1000;           // µs -> ms
         frame = (frame + 1) % decoder.tracks.selectedTrack.frameCount;
         setTimeout(playGif, delay);
      };
      playGif();
   } catch (e) {                                       // no ImageDecoder: still frame
      let img = new Image();
      img.src = './media/images/medieval-window.gif';
      img.onload = () => gifCtx.drawImage(img, 0, 0, gifCanvas.width, gifCanvas.height);
   }

}
