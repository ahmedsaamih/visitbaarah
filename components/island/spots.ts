/* Where each part of the story happens. Metres from the middle of Baarah: x east, z south.
   To move a stop, change `look`; `ring` is the outline drawn around the place. */
export type Spot = {
  label: string;
  pin: [number, number];
  look: [x: number, y: number, z: number];
  /** Camera around `look`: compass angle it stands at (0 = south, 90 = east), degrees above the ground, metres away. */
  turn: number; tilt: number; far: number;
  /** Phones stand further back. */
  phone?: number;
  dusk?: number;
  /** Which side of the pin its name sits on; stops without one have no pin. */
  side?: "left" | "right";
  rings?: [number, number][][];
  /** The exact position still has to be confirmed by someone who knows the island. */
  unconfirmed?: boolean;
};

const lagoonEast: [number, number][] = [[946, -47], [991, -28], [1015, -38], [1054, -188], [1053, -363], [1044, -528], [1018, -642], [971, -644], [994, -479], [1005, -376], [991, -291], [969, -186], [944, -79]];
const lagoonSouth: [number, number][] = [[-131, 964], [-152, 1044], [11, 1036], [134, 987], [254, 903], [438, 735], [567, 587], [533, 556], [211, 850], [63, 947], [-25, 968], [-74, 965]];
const lagoonSouthWest: [number, number][] = [[-659, 690], [-712, 636], [-739, 607], [-770, 592], [-808, 605], [-829, 628], [-820, 653], [-778, 687], [-814, 713], [-744, 746], [-723, 757], [-693, 796], [-623, 803], [-621, 843], [-521, 889], [-431, 933], [-348, 976], [-249, 1029], [-182, 1042], [-157, 951], [-288, 931], [-387, 895], [-482, 842], [-542, 795], [-621, 716]];
export const VILLAGE: [number, number][] = [[413, -557], [638, -500], [708, -450], [688, -275], [613, -200], [575, -50], [663, -37], [675, 100], [463, 125], [463, 238], [375, 375], [288, 538], [150, 475], [38, 438], [5, 355], [113, 175], [200, 0], [250, -250], [313, -312], [375, -325]];

/* The camera circles the island one way only: every `turn` is larger than the one before (add 360 rather than going back),
   30 to 40 degrees apart, more for long flights. Anything else makes the camera swing to and fro. */
export const SPOTS = {
  sky: { label: "Baarah", pin: [0, 0], look: [-60, 0, 40], turn: -14, tilt: 47, far: 3500, phone: 1.75 },
  harbour: { label: "The harbour", side: "left", pin: [98, -70], look: [40, 0, -70], turn: 22, tilt: 25, far: 784, phone: 1.25, rings: [[[-300, -425], [-200, -500], [-50, -500], [175, -475], [230, -350], [212, -100], [125, 100], [-50, 250], [-175, 270], [-300, 125], [-350, -50], [-355, -150], [-500, -300], [-525, -375]]] },
  village: { label: "The people", side: "right", pin: [420, -120], look: [390, 0, -90], turn: 56, tilt: 35, far: 728, phone: 1.2, rings: [VILLAGE] },
  kamanaa: { label: "Kamanaa Magu", side: "right", pin: [919, 163], look: [850, 0, 148], turn: 88, tilt: 27, far: 400, phone: 1.25 },
  mosque: { label: "The old mosque", side: "right", pin: [474, 72], look: [470, 2.5, 66], turn: 122, tilt: 21, far: 62, phone: 1.4 },
  ship: { label: "Where Kalhuohfummi was built", side: "left", pin: [279, -294], look: [274, 3, -291], turn: 154, tilt: 18, far: 104, phone: 1.3 },
  mangroves: { label: "The mangrove lagoons", side: "right", pin: [-300, 965], look: [-300, 0, 950], turn: 188, tilt: 28, far: 504, phone: 1.25, rings: [lagoonSouthWest, lagoonSouth] },
  wetland: { label: "The protected wetland", side: "right", pin: [1020, -330], look: [1000, 0, -300], turn: 216, tilt: 28, far: 602, phone: 1.25, rings: [lagoonEast] },
  reef: { label: "Baarah Corner", side: "left", pin: [-1440, -560], look: [-1452, -11.4, -558], turn: 276, tilt: 5, far: 36, phone: 1.12, unconfirmed: true },
  baiypen: { label: "Dhigu Baiypen", side: "left", pin: [201, -10], look: [201, 1, -9], turn: 386, tilt: 22, far: 54, phone: 1.35 },
  koadi: { label: "Koadi and Bodu Beru", side: "left", pin: [235, -126], look: [230, 2.5, -128], turn: 422, tilt: 16, far: 68, phone: 1.3, dusk: 0.42 },
  beach: { label: "The north beach", pin: [-190, -600], look: [-160, 0, -600], turn: 456, tilt: 17, far: 420, phone: 1.2, dusk: 0.85, rings: [[[-237, -650], [-75, -750], [-62, -550], [-200, -512]]] },
  leaving: { label: "Baarah", pin: [0, 0], look: [-60, 0, 40], turn: 492, tilt: 44, far: 3700, phone: 1.75 },
} satisfies Record<string, Spot>;

export type SpotId = keyof typeof SPOTS;
