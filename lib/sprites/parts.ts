/**
 * Hand-drawn pixel parts. One character is one pixel; "." is transparent and
 * "_" erases what is below. Body coordinates: the head's top outline is row 3,
 * shoes end at row 37; rows -4 to -1 are headroom (see HEADROOM).
 *
 * Color keys (see compose.ts and recipes.ts):
 *   K outline · E eyes · W white · O ground shadow · G metal/frames · L lens · V visor glass
 *   S skin · H hair (brows too) · C facial hair · M mouth · B blush
 *   T top · Q collar · J jacket · A accent (tie, scarf) · P pants/skirt · F shoes
 *   R hat · X Y Z item colors. Lowercase = a darker shade of the same key.
 */
import type { Part } from "./compose";

const at = (y: number, rows: string[], x = 0): Part => ({ x, y, rows });

// ---------------------------------------------------------------------------
// Body: head with face, legs, shoes, shadow
// ---------------------------------------------------------------------------

export const HEAD: Part = at(3, [
  ".......KKKKKKKKKK.......",
  "......KSSSSSSSSSSK......",
  "......KSSSSSSSSSSK......",
  "......KSSSSSSSSSSK......",
  "......KSSSSSSSSSSK......",
  ".....KsSHHSSSSHHSsK.....",
  ".....KsSWESSSSEWSsK.....",
  "......KSWESSSSEWSK......",
  "......KSBSSSSSSBSK......",
  "......KSSSSssSSSSK......",
  ".......KSSSSSSSSK.......",
  "........KKKKKKKK........",
  "..........ssss..........",
]);

/** Mouth variants, drawn over the face. */
export const MOUTH = {
  smile: at(13, ["MM"], 11),
  grin: at(12, ["M..M", ".MM."], 10),
  open: at(13, ["MM", "MM"], 11),
  flat: at(13, ["MMM"], 10),
} as const;
export type Mouth = keyof typeof MOUTH;

/** Eyes closed in a happy arc (celebration frames). */
export const HAPPY_EYES = at(9, ["..SES..SES..", "..ESE..ESE.."], 6);

export const PANTS: Part = at(28, [
  "......KPPPPPPPPPPK......",
  "......KPPPPPPPPPPK......",
  "......KPPPpKKpPPPK......",
  "......KPPPpKKpPPPK......",
  "......KPPPpKKpPPPK......",
  "......KPPPpKKpPPPK......",
  "......KppppKKppppK......",
]);

export const SHORTS: Part = at(28, [
  "......KPPPPPPPPPPK......",
  "......KPPPpKKpPPPK......",
  "......KppppKKppppK......",
  ".......KSSK..KSSK.......",
  ".......KSSK..KSSK.......",
  ".......KSSK..KSSK.......",
  ".......KSSK..KSSK.......",
]);

export const SKIRT: Part = at(28, [
  "......KPPPPPPPPPPK......",
  ".....KPPPPPPPPPPPPK.....",
  ".....KPPPpPPPPpPPPK.....",
  "....KppppppppppppppK....",
  ".....KKKKKKKKKKKKKK.....",
  ".......KSSK..KSSK.......",
  ".......KSSK..KSSK.......",
]);

export const SHOES: Part = at(35, [
  "......KFFFFKKFFFFK......",
  ".....KFFFFFKKFFFFFK.....",
  ".....KKKKKKKKKKKKKK.....",
  "......OOOOOOOOOOOO......",
]);

/** Walk frame: left leg lifted. Drawn instead of the legs' last row and SHOES. */
export const STEP_LEGS: Part = at(33, [
  "......KPPPpKKpPPPK......",
  "......KppppKKpPPPK......",
  ".....KFFFFFKKppppK......",
  ".....KKKKKKKKFFFFFK.....",
  ".............KKKKKK.....",
  "......OOOOOOOOOOOO......",
]);

// ---------------------------------------------------------------------------
// Tops. Rows 15-28: neck to hands. Arms are columns 5-6 and 17-18.
// ---------------------------------------------------------------------------

const HANDS_SHORT = [
  "....KSSKTTTTTTTTKSSK....",
  "....KSSKTTTTTTTTKSSK....",
  "....KSSKTTTTTTTTKSSK....",
  "....KSSKTTTTTTTTKSSK....",
  "....KSSKTTTTTTTTKSSK....",
  "....KSSKTTTTTTTTKSSK....",
  "....KSSKttttttttKSSK....",
  ".....KK..........KK.....",
];

export const TOPS = {
  tee: at(16, [
    ".....KTTTtsSSstTTTK.....",
    "....KTTTTTttttTTTTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KttKTTTTTTTTKttK....",
    ...HANDS_SHORT.slice(1),
  ]),
  longsleeve: at(16, [
    ".....KTTTtsSSstTTTK.....",
    "....KTTTTTttttTTTTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KttKTTTTTTTTKttK....",
    "....KSSKTTTTTTTTKSSK....",
    "....KSSKttttttttKSSK....",
    ".....KK..........KK.....",
  ]),
  sweater: at(16, [
    ".....KTTTtsSSstTTTK.....",
    "....KTTTTtttttTTTTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KYYtYYYYYYYYtYYK....",
    "....KTTtTYTTYTTYtTTK....",
    "....KYYtYYYYYYYYtYYK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KttKTTTTTTTTKttK....",
    "....KSSKtTtTtTtTKSSK....",
    "....KSSKttttttttKSSK....",
    ".....KK..........KK.....",
  ]),
  turtleneck: at(15, [
    ".........KTTTTK.........",
    ".....KTTTtTTTTtTTTK.....",
    "....KTTTTTttttTTTTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KttKTTTTTTTTKttK....",
    "....KSSKTTTTTTTTKSSK....",
    "....KSSKttttttttKSSK....",
    ".....KK..........KK.....",
  ]),
  shirt: at(16, [
    ".....KTTTQsSSsQTTTK.....",
    "....KTTTTQQttQQTTTTK....",
    "....KTTtTTTtTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTtTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTtTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTtTTTTtTTK....",
    "....KttKTTTTTTTTKttK....",
    "....KSSKTTTTTTTTKSSK....",
    "....KSSKttttttttKSSK....",
    ".....KK..........KK.....",
  ]),
  polo: at(16, [
    ".....KTTTQsSSsQTTTK.....",
    "....KTTTTQQttQQTTTTK....",
    "....KTTtTTTWTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KttKTTTWTTTTKttK....",
    ...HANDS_SHORT.slice(1),
  ]),
  hoodie: at(15, [
    "........KTssssTK........",
    ".....KTTTTtsstTTTTK.....",
    "....KTTTTTttttTTTTTK....",
    "....KTTtTTWTTWTTtTTK....",
    "....KTTtTTWTTWTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTTTTTTTTtTTK....",
    "....KTTtTttttttTtTTK....",
    "....KTTtTtTTTTtTtTTK....",
    "....KTTtTtttttttTtTTK...".slice(0, 24),
    "....KttKTTTTTTTTKttK....",
    "....KSSKTTTTTTTTKSSK....",
    "....KSSKttttttttKSSK....",
    ".....KK..........KK.....",
  ]),
  blazer: at(16, [
    ".....KJJJjWSSWjJJJK.....",
    "....KJJJJjWAAWjJJJJK....",
    "....KJJjJjWAAWjJjJJK....",
    "....KJJjJJjAAjJJjJJK....",
    "....KJJjJJJaaJJJjJJK....",
    "....KJJjJJJKJJJJjJJK....",
    "....KJJjJJJjJJJJjJJK....",
    "....KJJjJJJKJJJJjJJK....",
    "....KJJjJJJjJJJJjJJK....",
    "....KjjKJJJjJJJJKjjK....",
    "....KSSKJJJjJJJJKSSK....",
    "....KSSKjjjjjjjjKSSK....",
    ".....KK..........KK.....",
  ]),
  /** Blazer over a plain top, no tie: the collar shows T. */
  blazerOpen: at(16, [
    ".....KJJJjTSSTjJJJK.....",
    "....KJJJJjTTTTjJJJJK....",
    "....KJJjJjTTTTjJjJJK....",
    "....KJJjJJjTTjJJjJJK....",
    "....KJJjJJJjjJJJjJJK....",
    "....KJJjJJJJJJJJjJJK....",
    "....KJJjJJJjJJJJjJJK....",
    "....KJJjJJJJJJJJjJJK....",
    "....KJJjJJJjJJJJjJJK....",
    "....KjjKJJJjJJJJKjjK....",
    "....KSSKJJJjJJJJKSSK....",
    "....KSSKjjjjjjjjKSSK....",
    ".....KK..........KK.....",
  ]),
  cardigan: at(16, [
    ".....KJJJTsSSsTJJJK.....",
    "....KJJJJJTTTTJJJJJK....",
    "....KJJjJJTTTTJJjJJK....",
    "....KJJjJWTTTTJJjJJK....",
    "....KJJjJJTTTTJJjJJK....",
    "....KJJjJJTTTTJJjJJK....",
    "....KJJjJWTTTTJJjJJK....",
    "....KJJjJJTTTTJJjJJK....",
    "....KJJjjjTTTTjjjjJK....",
    "....KjjKJJTTTTJJKjjK....",
    "....KSSKJJTTTTJJKSSK....",
    "....KSSKjjttttjjKSSK....",
    ".....KK..........KK.....",
  ]),
  vest: at(16, [
    ".....KTTTQsSSsQTTTK.....",
    "....KTTTJQQAAQQJTTTK....",
    "....KTTtJJjAAjJJtTTK....",
    "....KTTtJJJaaJJJtTTK....",
    "....KTTtJJJWJJJJtTTK....",
    "....KTTtJJJjJJJJtTTK....",
    "....KTTtJJJWJJJJtTTK....",
    "....KTTtJJJjJJJJtTTK....",
    "....KTTtjjjjjjjjtTTK....",
    "....KttKTTTTTTTTKttK....",
    "....KSSKTTTTTTTTKSSK....",
    "....KSSKttttttttKSSK....",
    ".....KK..........KK.....",
  ]),
  overalls: at(16, [
    ".....KTTTtsSSstTTTK.....",
    "....KTTTPTttttTPTTTK....",
    "....KTTtPTTTTTTPtTTK....",
    "....KTTtPWTTTTWPtTTK....",
    "....KttKPPPPPPPPKttK....",
    "....KSSKPPPPPPPPKSSK....",
    "....KSSKPPpppPPPKSSK....",
    "....KSSKPPpPPpPPKSSK....",
    "....KSSKPPpppPPPKSSK....",
    "....KSSKPPPPPPPPKSSK....",
    "....KSSKPPPPPPPPKSSK....",
    "....KSSKppppppppKSSK....",
    ".....KK..........KK.....",
  ]),
  apron: at(16, [
    ".....KTTTAsSSsATTTK.....",
    "....KTTTTAttttATTTTK....",
    "....KTTtTATTTTATtTTK....",
    "....KTTtTAAAAAATtTTK....",
    "....KttKAAAAAAAAKttK....",
    "....KSSKAAAAAAAAKSSK....",
    "....KSSKAAAAAAAAKSSK....",
    "....KSSKAaaaaaaAKSSK....",
    "....KSSKAaAAAAaAKSSK....",
    "....KSSKAaaaaaaAKSSK....",
    "....KSSKAAAAAAAAKSSK....",
    "....KSSKaaaaaaaaKSSK....",
    ".....KK..........KK.....",
  ]),
  /** A flowing robe that also covers the legs (draw without pants). */
  robe: at(16, [
    ".....KTTTtsSSstTTTK.....",
    "....KTTTTTttttTTTTTK....",
    "....KTTtTTTYTTTTtTTK....",
    "....KTTtTTYYYTTTtTTK....",
    "....KTTtTTTYTTTTtTTK....",
    "...KTTTtTTTTTTTTtTTTK...",
    "...KTTTtTTTTTTYTtTTTK...",
    "...KTTTtTTTTTYYYtTTTK...",
    "...KTTTtTTTTTTYTtTTTK...",
    "...KtttKTTTTTTTTKtttK...",
    "....KSSKTTTTTTTTKSSK....",
    "....KSSKTTTTTTTTKSSK....",
    "....KKKKTTTTTTTTKKKK....",
    ".....KTTTTTTTTTTTTK.....",
    ".....KTTYTTTTTTTTTK.....",
    "....KTTYYYTTTTTTTTTK....",
    "....KTTTYTTTTTTTYTTK....",
    "...KTTTTTTTTTTTYYYTTK...",
    "...KttttttttttttYtttK...",
    "...KKKKKKKKKKKKKKKKKK...",
  ]),
  /** Bulky suit; pair with the helmet. */
  spacesuit: at(15, [
    ".......KTTTTTTTTK.......",
    "....KKKTTTTTTTTTTKKK....",
    "...KTTTTtTTTTTTtTTTTK...",
    "...KTTTtTTTTTTTTtTTTK...",
    "...KTTTtTKKKKKKTtTTTK...",
    "...KTTTtTKYXZYKTtTTTK...",
    "...KTTTtTKKKKKKTtTTTK...",
    "...KTTTtTTTTTTTTtTTTK...",
    "...KAAAtTTTTTTTTtAAAK...",
    "...KTTTtTTTTTTTTtTTTK...",
    "...KTTTKTTTTTTTTKTTTK...",
    "...KGGGKAAAAAAAAKGGGK...",
    "...KGGGKttttttttKGGGK...",
    "....KKK..........KKK....",
  ]),
} as const;
export type TopStyle = keyof typeof TOPS;

/** Tops that already cover the legs. */
export const FULL_LENGTH: readonly TopStyle[] = ["robe"];

// ---------------------------------------------------------------------------
// Neckwear and other overlays on the top
// ---------------------------------------------------------------------------

export const OVERLAYS = {
  tie: at(17, ["AA", "AA", "AA", "aa", ".K"], 11),
  scarf: at(15, ["...KAAAAK...", "..KAAAAAAK..", "..KaAAAAaK..", "....KAaK....", "....KAAK....", "....KaaK...."], 6),
  lanyard: at(17, ["Z......Z", ".Z....Z.", "..Z..Z..", "...ZZ...", "..KWWK..", "..KXXK..", "..KWWK.."], 8),
  pin: at(18, ["YY", "Yy"], 14),
  necklace: at(17, ["Y....Y", ".YYYY.", "..YY.."], 9),
} as const;
export type Overlay = keyof typeof OVERLAYS;

// ---------------------------------------------------------------------------
// Hair. Drawn after the top, so long styles fall over the shoulders.
// ---------------------------------------------------------------------------

export const HAIR = {
  short: [
    at(1, [
      "........KKKKKKKK........",
      "......KKHHHHHHHHKK......",
      ".....KHHHHHHHHHHHHK.....",
      ".....KHHHHHHHHHhHHK.....",
      ".....KHHHHhhHHHHHHK.....",
      ".....KHHH......hHHK.....",
      ".....KHH........HHK.....",
    ]),
  ],
  sidepart: [
    at(1, [
      "........KKKKKKKK........",
      "......KKHHHHHHHHKK......",
      ".....KHHHHHHHHhHHHK.....",
      ".....KHHHHHHHHHhHHK.....",
      ".....KHHHHHHHHHHhHK.....",
      ".....KHHHHHHH...hHK.....",
      ".....KHH........HHK.....",
    ]),
  ],
  buzz: [
    at(2, [
      ".......KKKKKKKKKK.......",
      "......KHHHHHHHHHHK......",
      "......KHhHhHhHhHhK......",
      "......KH........HK......",
    ]),
  ],
  spiky: [
    at(-1, [
      "........K..K..K.........",
      ".......KHKKHKKHK........",
      "......KHHHHHHHHHKK......",
      ".....KHHHHHHHHHHHHK.....",
      ".....KHHhHHHHhHHHHK.....",
      ".....KHHHHhHHHHhHHK.....",
      ".....KHHH.H..H..HHK.....",
      ".....KHH........HHK.....",
    ]),
  ],
  undercut: [
    at(0, [
      ".......KKKKKKKKK........",
      ".....KKHHHHHHHHHKK......",
      "....KHHHHHHHHHHHHHK.....",
      ".....KHHHHHHHhhHHHHK....",
      "......KhhHHHHHHHHHK.....",
      "......KhhHHHHH..hhK.....",
      "......Kh.....H...hK.....",
      "......Kh.........hK.....",
    ]),
  ],
  curly: [
    at(-1, [
      ".......KK.KKK.KK........",
      ".....KKHHKHHHKHHKK......",
      "....KHHhHHHhHHHhHHK.....",
      "....KHhHHhHHhHHhHHHK....",
      "....KHHHhHHHHhHHHhHK....",
      "....KHhHHHhHHHHhHHHK....",
      "....KHHhH.H..H.HhHHK....",
      "....KHH..........HHK....",
      ".....KH..........HK.....",
    ]),
  ],
  afro: [
    at(-3, [
      "........KKKKKKKK........",
      "......KKHHhHHhHHKK......",
      "....KKHHhHHHHHHhHHKK....",
      "...KHHHHHHhHHhHHHHHHK...",
      "..KHHhHHHHHHHHHHHhHHHK..",
      "..KHHHHhHHhHHHhHHHHHHK..",
      "..KHhHHHHHHHHHHHHHhHHK..",
      "..KHHHHhHHHHHHhHHHHHHK..",
      "..KHHhHHH......HHHhHHK..",
      "..KHHHHH........HHHHHK..",
      "...KHHH..........HHHK...",
      "...KHHH..........HHHK...",
      "....KHH..........HHK....",
      ".....KK..........KK.....",
    ]),
  ],
  puffs: [
    at(-3, [
      "..KKKK............KKKK..",
      ".KHHhHK..........KHhHHK.",
      ".KHhHHHKKKKKKKKKKHHHhHK.",
      ".KHHHHKHHHHHHHHHHKHHHHK.",
      "..KHHKHHHHHHHHHHHHKHHK..",
      "...KK.KHHHhHHhHHHK.KK...",
      "......KHHHHHHHHHHK......",
      "......KHHH....HHHK......",
      "......KHH......HHK......",
    ]),
  ],
  twists: [
    at(-1, [
      "......K.K.K.K.K.K.......",
      ".....KHKHKHKHKHKHK......",
      ".....KHhHhHhHhHhHhK.....",
      ".....KHHHHHHHHHHHHK.....",
      ".....KHhHhHhHhHhHhK.....",
      ".....KHHHHHHHHHHHHK.....",
      ".....KHH........HHK.....",
      ".....KH..........HK.....",
    ]),
  ],
  bob: [
    at(1, [
      "........KKKKKKKK........",
      "......KKHHHHHHHHKK......",
      ".....KHHHHHHHHHHHHK.....",
      ".....KHHHHHHHHHhHHK.....",
      "....KHHHHHHHHHHHhHHK....",
      "....KHHHHhH....HHHHK....",
      "....KHHH........HHHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KhH..........HhK....",
      "....KhhK........KhhK....",
      ".....KK..........KK.....",
    ]),
  ],
  long: [
    at(1, [
      "........KKKKKKKK........",
      "......KKHHHHHHHHKK......",
      ".....KHHHHHHHHHHHHK.....",
      ".....KHHHHHHHHHhHHK.....",
      "....KHHHHHHHHhhHHHHK....",
      "....KHHHH......hHHHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KHHK........KHHK....",
      "....KHHK........KHHK....",
      "....KHhK........KhHK....",
      "....KhhK........KhhK....",
      "....KhhK........KhhK....",
      ".....KK..........KK.....",
    ]),
  ],
  ponytail: [
    at(1, [
      "........KKKKKKKK........",
      "......KKHHHHHHHHKKKK....",
      ".....KHHHHHHHHHHHHHhK...",
      ".....KHHHHHHHHHHhHHHhK..",
      ".....KHHHHHHHHHHHHKKhK..",
      ".....KHHhH.....HHHK.hHK.",
      ".....KHH........HHK.hHK.",
      "....................KhK.",
      "....................KhK.",
      "....................KhK.",
      ".....................K..",
    ]),
  ],
  bun: [
    at(-2, [
      ".........KKKKKK.........",
      "........KHHHHhHK........",
      "........KHhHHHHK........",
      "........KKKKKKKK........",
      "......KKHHHHHHHHKK......",
      ".....KHHHHHHHHHHHHK.....",
      ".....KHHHHHHHHHhHHK.....",
      ".....KHHhhHHHHHHHHK.....",
      ".....KHH........HHK.....",
      ".....KH..........HK.....",
    ]),
  ],
  braids: [
    at(1, [
      "........KKKKKKKK........",
      "......KKHHHhHHHHKK......",
      ".....KHHHHhHHHHHHHK.....",
      ".....KHHHHhHHHHHHHK.....",
      "....KHHHHHhHHHHHHHHK....",
      "....KHHH........HHHK....",
      "....KHH..........HHK....",
      "....KHH..........HHK....",
      "....KhH..........HhK....",
      "....KHh..........hHK....",
      "....KhH..........HhK....",
      "....KHh..........hHK....",
      "....KhH..........HhK....",
      "....KHh..........hHK....",
      "....KhH..........HhK....",
      "....KHh..........hHK....",
      "....KhH..........HhK....",
      ".....KAK........KAK.....",
      ".....KK..........KK.....",
    ]),
  ],
  balding: [
    at(5, [
      ".....KHK........KHK.....",
      ".....KHH........HHK.....",
      ".....KHH........HHK.....",
      "......K..........K......",
    ]),
  ],
  hijab: [
    at(0, [
      "........KKKKKKKK........",
      "......KKHHHHHHHHKK......",
      ".....KHHHHHHHHHHHHK.....",
      "....KHHHHHHHHHHHHhHK....",
      "....KHHHhHHHHHHHHHhK....",
      "....KHHHK........KHHK...".slice(0, 24),
      "....KHHK..........KHK...".slice(0, 24),
      "....KHHK..........KHHK..".slice(0, 24),
      "....KHHK..........KHHK..".slice(0, 24),
      "....KHHK..........KHHK..".slice(0, 24),
      "....KHHK..........KHHK..".slice(0, 24),
      "....KHHK..........KHHK..".slice(0, 24),
      "....KHHHK........KHHHK..".slice(0, 24),
      "....KHhHHKKKKKKKKHHhHK..".slice(0, 24),
      "...KHHHhHHHHHHHHHHhHHHK.".slice(0, 24),
      "...KHHHHHhhhhhhhHHHHHK..".slice(0, 24),
      "...KHHHHHHHHHHHHHHHHHK..".slice(0, 24),
      "...KhHHHHHHHHHHHHHHHhK..".slice(0, 24),
      "....KKKKKKKKKKKKKKKKKK..".slice(0, 24),
    ]),
  ],
  turban: [
    at(-2, [
      ".........KKKKKK.........",
      ".......KKHHHHHHKK.......",
      ".....KKHHhhHHHHHHKK.....",
      "....KHHHHHHhhHHHHHHK....",
      "....KHhhHHHHHHhhHHHK....",
      "....KHHHHhhHHHHHHhhK....",
      "....KHHHHHHHHhHHHHHK....",
      ".....KKHHHHHHHHHHKK.....",
      "......KKKKKKKKKKKK......",
    ]),
  ],
  none: [],
} as const satisfies Record<string, readonly Part[]>;
export type HairStyle = keyof typeof HAIR;

/** Hair styles that hats can't sit on. */
export const COVERED_HEAD: readonly HairStyle[] = ["hijab", "turban"];

// ---------------------------------------------------------------------------
// Faces: facial hair and glasses
// ---------------------------------------------------------------------------

export const FACIAL_HAIR = {
  beard: at(11, [
    ".......C........C.......",
    ".......CC.CCCC.CC.......",
    ".......CCCC..CCCC.......",
    ".......KCCCCCCCCK.......",
    "........KCCCCCCK........",
    ".........KKKKKK.........",
  ]),
  longbeard: at(11, [
    ".......C........C.......",
    ".......CC.CCCC.CC.......",
    ".......CCCC..CCCC.......",
    ".......KCCCCCCCCK.......",
    "........KCCcCCCK........",
    "........KCCCCcCK........",
    ".........KCcCCK.........",
    "..........KKKK..........",
  ]),
  mustache: at(12, ["CCCC", "C..C"], 10),
  stubble: at(11, ["c........c", "cc..cc..cc", ".cccccccc."], 7),
} as const;
export type FacialHair = keyof typeof FACIAL_HAIR;

export const GLASSES = {
  round: at(8, [".GG....GG.", "G..GGGG..G", "G..G..G..G", ".GG....GG."], 7),
  square: at(8, ["GGGG..GGGG", "G..GGGG..G", "G..G..G..G", "GGGG..GGGG"], 7),
  shades: at(9, ["GLEEGGLEEG", ".EEE..EEE."], 7),
} as const;
export type Glasses = keyof typeof GLASSES;

// ---------------------------------------------------------------------------
// Hats (store items). Each brings its own colors.
// ---------------------------------------------------------------------------

export const HATS = {
  beanie: at(-2, [
    "..........KK............",
    ".........KWWK...........",
    "........KKKKKKK.........",
    "......KKRRRRRRRKK.......",
    ".....KRRRrRRRrRRRK......",
    ".....KRRrRRRrRRRrRK.....",
    ".....KRRRRrRRRrRRRK.....",
    ".....KrWrWrWrWrWrWK.....",
    ".....KKKKKKKKKKKKKK.....",
  ]),
  cap: at(-1, [
    "........KKKKKKKK........",
    "......KKRRRRWRRRKK......",
    ".....KRRRRRRRRRRRRK.....",
    ".....KRRRRRRRRRRRrK.....",
    ".....KrrrrrrrrrrrrK.....",
    "....KKKKKKKKKKKKKKKKK...",
    "....KRRRRRRRRRRRRRRRRK..",
    ".....KrrrrrrrrrrrrrrK...",
    "......KKKKKKKKKKKKKK....",
  ]),
  headphones: at(0, [
    "........KKKKKKKK........",
    "......KKGGGGGGGGKK......",
    ".....KGGKKKKKKKKGGK.....",
    "....KGK..........KGK....",
    "....KGK..........KGK....",
    "...KRRK..........KRRK...",
    "...KRRK..........KRRK...",
    "...KRrK..........KrRK...",
    "...KRRK..........KRRK...",
    "....KK............KK....",
  ]),
  partyhat: at(-4, [
    "...........WW...........",
    "...........KK...........",
    "..........KRRK..........",
    "..........KRYK..........",
    ".........KRYRRK.........",
    ".........KYRRYK.........",
    "........KRRYRRYK........",
    "........KKKKKKKK........",
  ]),
  crown: at(-3, [
    "......K....K....K.......",
    ".....KRK..KRK..KRK......",
    ".....KRRKKRRRKKRRK......",
    ".....KRRRRRRRRRRRK......",
    ".....KRXRRRYRRRXRK......",
    ".....KrrrrrrrrrrrK......",
    ".....KKKKKKKKKKKKK......",
  ]),
  wizard: at(-4, [
    "...............KK.......",
    ".............KKRK.......",
    "............KRRK........",
    "...........KRRYRK.......",
    "..........KRRRRRRK......",
    ".........KRRYRRRRK......",
    "........KRRRRRRYRRK.....",
    "....KKKKRRRRRRRRRRKKKK..",
    "...KRRRRRrrrrrrrrrRRRRK.",
    "....KKKKKKKKKKKKKKKKKK..",
  ]),
  flower: at(0, [
    "......YY..XX..YY..XX....",
    ".....YZYYXZXXYZYYXZX....",
    "......YYGGXXGGYYGGXX....",
  ]),
  helmet: at(-2, [
    ".......KKKKKKKKKK.......",
    ".....KKWWWWWWWWWWKK.....",
    "....KWWVVVVVVVVVVWWK....",
    "...KWWVVVVVVVVVVVVWWK...",
    "...KWVVLVVVVVVVVVVVWK...",
    "...KWVLVVVVVVVVVVVVWK...",
    "...KWVVVVVVVVVVVVVVWK...",
    "...KWVVVVVVVVVVVVVVWK...",
    "...KWVVVVVVVVVVVVVVWK...",
    "...KWVVVVVVVVVVVVVVWK...",
    "...KWVVVVVVVVVVVVVVWK...",
    "...KWVVVVVVVVVVVVVVWK...",
    "...KWWVVVVVVVVVVVVWWK...",
    "....KWWWVVVVVVVVWWWK....",
    ".....KKWWWWWWWWWWKK.....",
    ".......KKKKKKKKKK.......",
  ]),
} as const;
export type Hat = keyof typeof HATS;

// ---------------------------------------------------------------------------
// Held items, in the hand on the viewer's left (columns 4-7, rows 25-28).
// ---------------------------------------------------------------------------

export const HELD = {
  mug: at(21, [
    ".z.z...",
    "z.z....",
    "KKKKK..",
    "KXXXKK.",
    "KXYXKSK",
    "KXXXKSK",
    "KxxxKK.",
    ".KKK...",
  ], 0),
  coffee: at(20, [
    ".KKKK..",
    "KWWWWK.",
    "KKKKKK.",
    "KXXXXK.",
    "KYYYYSK",
    "KYYYYSK",
    "KXXXXK.",
    ".KKKK..",
  ], 0),
  boba: at(18, [
    "..KK...",
    "..KZ...",
    ".KKZKK.",
    "KWWWWWK",
    "KXXXXXK",
    "KXXXXXSK",
    "KXXXXXSK",
    "KXEXEXK",
    "KEXEXEK",
    ".KKKKK.",
  ].map((r) => r.slice(0, 7)), 0),
  laptop: at(19, [
    "KKKKKKK",
    "KGGGGGK",
    "KGXGGGK",
    "KGGGGGK",
    "KGGGGGK",
    "KGGGGGK",
    "KGGGGSK",
    "KGGGGSK",
    "KgggggK",
    "KKKKKKK",
  ], 0),
  tablet: at(21, [
    "KKKKKK.",
    "KXXXXK.",
    "KXYYXK.",
    "KXXXXSK",
    "KXYYXSK",
    "KXXXXK.",
    "KKKKKK.",
  ], 0),
  clipboard: at(19, [
    "..KK...",
    "KKGGKK.",
    "KXWWXK.",
    "KXWWXK.",
    "KXZZXK.",
    "KXWWXSK",
    "KXZZXSK",
    "KXWWXK.",
    "KXXXXK.",
    "KKKKKK.",
  ], 0),
  phone: at(24, [
    "KKKK..",
    "KXXK..",
    "KXXSK.",
    "KYYSK.",
    "KKKK..",
  ], 1),
  briefcase: at(26, [
    "...KKK..",
    "..KK.KK.",
    "KKKSSKKK",
    "KXXSSXXK",
    "KXXXXXXK",
    "KKKYYKKK",
    "KXXXXXXK",
    "KxxxxxxK",
    "KKKKKKKK",
  ], 0),
  plant: at(16, [
    "..Z.Z..",
    ".ZZ.ZZ.",
    "ZzZZZzZ",
    ".ZZzZZ.",
    "..ZZZ..",
    "...Z...",
    "KKKKKKK",
    "KXXXXXK",
    ".KXXXSK",
    ".KXXXSK",
    ".KxxxK.",
    "..KKK..",
  ], 0),
  trophy: at(17, [
    "KKKKKKK.",
    "KRRWRRK.",
    "KRRRRRK.",
    "KRRRRRK.",
    ".KRRRK..",
    "..KrK...",
    "..KrK...",
    ".KKKKKK.",
    ".KXXXXSK",
    ".KXXXXSK",
    ".KKKKKK.",
  ], 0),
  book: at(22, [
    "KKKKKK.",
    "KXYXXK.",
    "KXYXXK.",
    "KXYXXSK",
    "KXYXXSK",
    "KxyxxK.",
    "KKKKKK.",
  ], 0),
} as const;
export type Held = keyof typeof HELD;
