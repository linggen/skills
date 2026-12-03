// classroom.mjs — the classroom a lesson is held in: the pictures, and where the blackboard is on them. Pure. The pictures are the
// same room by day and by night, painted with the local FLUX in 灵境's ink-and-watercolour hand (tools/paint-classroom.py, seed 11,
// the edges cropped). Chalk is drawn over the board by the page, never in the picture. The phone's copy: lingyu_classroom.dart.

/** The two shapes: `wide` for a window, `tall` for a narrow one and a phone. `ratio` width over height; `board` where the blackboard's
 *  writing surface is, as parts of the picture (left, top, width, height), the same by day and by night. */
export const PICTURES = Object.freeze({
  wide: Object.freeze({ ratio: 1449 / 907, board: Object.freeze([0.25, 0.16, 0.6, 0.44]) }),
  tall: Object.freeze({ ratio: 845 / 1511, board: Object.freeze([0.262, 0.27, 0.61, 0.28]) }),
});
export const pictureFile = (shape, night) => 'art/classroom-' + shape + '-' + (night ? 'night' : 'day') + '.webp';

/** Lanterns are lit from six in the evening to seven in the morning (`hour` by the student's clock, 0 to 23). */
export const isNight = hour => hour >= 18 || hour < 7;
