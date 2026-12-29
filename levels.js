// Level definitions for Pencil & Eraser
// 12 levels, 12x7 grids.
// Tiles: '#' solid wall, '.' air, 'p' paper (erasable by the eraser), 'f' crumbling floor,
// 'i' ink (solid), 'o' / '=' pressure plate, 'g' gate, '^' spikes, 'b' bounce pad, 'u' one-way ledge.
// Doors must sit on the lowest floor the players use; falling more than half a tile below a door
// row resets the players.

export const LEVELS = [
  { id:1, name:"Hop", par:80, width:12, height:7, tiles:["############","#..........#","#.....uuu..#","#####......#","#####b######","############","############"], pencilStart:[2,3], eraserStart:[1,3], pencilDoor:[9,4], eraserDoor:[10,4], switches:[], notes:"Bounce pad launches you onto the ledge." },
  { id:2, name:"Ink Bridge", par:80, width:12, height:7, tiles:["############","#..........#","#..........#","####...#####","####...#####","####...#####","############"], pencilStart:[3,3], eraserStart:[2,3], pencilDoor:[9,3], eraserDoor:[10,3], switches:[], notes:"Draw a bridge over the gap." },
  { id:3, name:"Plate and Gate", par:80, width:12, height:7, tiles:["############","#..........#","#..........#","#.....g....#","##=#########","############","############"], pencilStart:[1,4], eraserStart:[4,4], pencilDoor:[2,4], eraserDoor:[10,4], switches:[{"id": 1, "plate": [2, 4], "owner": "pencil", "gates": [[6, 3]]}], notes:"Hold the plate to keep the gate open." },
  { id:4, name:"Spike Hop", par:80, width:12, height:7, tiles:["############","#..........#","#..........#","#####......#","#####b^#####","############","############"], pencilStart:[2,3], eraserStart:[1,3], pencilDoor:[9,4], eraserDoor:[10,4], switches:[], notes:"Bounce over the spikes." },
  { id:5, name:"Crumble Bridge", par:80, width:12, height:7, tiles:["############","#..........#","#..........#","#..........#","###ffff#####","###....#####","############"], pencilStart:[2,4], eraserStart:[1,4], pencilDoor:[9,4], eraserDoor:[10,4], switches:[], notes:"Cross quickly, the floor gives way." },
  { id:6, name:"Wall Breaker", par:80, width:12, height:7, tiles:["############","#..........#","#..........#","#...p..p...#","############","############","############"], pencilStart:[1,4], eraserStart:[2,4], pencilDoor:[9,4], eraserDoor:[10,4], switches:[], notes:"Rub the walls away." },
  { id:7, name:"Ledge Shelf", par:80, width:12, height:7, tiles:["############","#..........#","#..........#","#.....uuu..#","####.......#","####bbbbbb##","############"], pencilStart:[2,4], eraserStart:[1,4], pencilDoor:[9,5], eraserDoor:[10,5], switches:[], notes:"Bounce up through the ledge, then drop down." },
  { id:8, name:"Ink Stairs", par:80, width:12, height:7, tiles:["############","#..........#","#......p...#","#..........#","###...######","###...######","############"], pencilStart:[2,4], eraserStart:[1,4], pencilDoor:[9,4], eraserDoor:[10,4], switches:[], notes:"Ink a bridge, then clear the wall." },
  { id:9, name:"Springboard", par:80, width:12, height:7, tiles:["############","#..........#","#.......####","#####......#","#####b######","############","############"], pencilStart:[2,3], eraserStart:[1,3], pencilDoor:[9,4], eraserDoor:[10,4], switches:[], notes:"Bounce onto the shelf, then step down." },
  { id:10, name:"Key Wall", par:80, width:12, height:7, tiles:["############","#..........#","#..........#","#.....g..p.#","##=#########","############","############"], pencilStart:[1,4], eraserStart:[4,4], pencilDoor:[2,4], eraserDoor:[10,4], switches:[{"id": 1, "plate": [2, 4], "owner": "pencil", "gates": [[6, 3]]}], notes:"Hold the plate, then rub the wall." },
  { id:11, name:"Ledge Spikes", par:80, width:12, height:7, tiles:["############","#..........#","####.......#","####uuu....#","####...#####","####^^^#####","############"], pencilStart:[2,2], eraserStart:[1,2], pencilDoor:[9,4], eraserDoor:[10,4], switches:[], notes:"Drop onto the ledge, not into the spikes." },
  { id:12, name:"Grand Finale", par:80, width:12, height:7, tiles:["############","#..........#","#......uuu.#","####.....p.#","####b#######","############","############"], pencilStart:[2,3], eraserStart:[1,3], pencilDoor:[9,4], eraserDoor:[10,4], switches:[], notes:"Everything at once." },
];
