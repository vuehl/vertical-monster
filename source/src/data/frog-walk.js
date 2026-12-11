// Atlas pose for each 24 fps tick of the walk reference, starting at source frame 18.
export const frogWalkTimeline=Object.freeze([
  0,0,0,0,0,0,1,1,1,2,3,3,4,5,6,7,8,9,
  10,10,10,10,10,11,11,11,12,12,12,13,14,15,16,16,17,17,
  17,18,18,18,18,18,18,19,19,19,20,21,22,23,24,25,25,25,
  26,26,26,27,28,29,30,31,32,33,34,35,36,37,37,37,38,
]);

// Dirt breaks loose as the raised paw touches down. Offsets are atlas pixels
// from the planted sprite pivot, in the same eight-view order as the artwork.
export const frogFootfalls=[
  {tick:18, pads:[[-22,0],[38,-2],[28,0],[18,0],[-5,0],[-22,0],[-30,0],[-36,-2]]},
  {tick:51, pads:[[22,0],[-20,-2],[-4,0],[-20,-2],[20,-1],[31,-2],[3,0],[20,0]]},
];
