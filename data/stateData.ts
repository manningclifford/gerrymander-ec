// Electoral votes per state — 2024 apportionment (total = 538)
export const ELECTORAL_VOTES: Record<string, number> = {
  "01": 9,  "02": 3,  "04": 11, "05": 6,  "06": 54, "08": 10, "09": 7,
  "10": 3,  "11": 3,  "12": 30, "13": 16, "15": 4,  "16": 4,  "17": 19,
  "18": 11, "19": 6,  "20": 6,  "21": 8,  "22": 8,  "23": 4,  "24": 10,
  "25": 11, "26": 15, "27": 10, "28": 6,  "29": 10, "30": 4,  "31": 5,
  "32": 6,  "33": 4,  "34": 14, "35": 5,  "36": 28, "37": 16, "38": 3,
  "39": 17, "40": 7,  "41": 8,  "42": 19, "44": 4,  "45": 9,  "46": 3,
  "47": 11, "48": 40, "49": 6,  "50": 3,  "51": 13, "53": 12, "54": 4,
  "55": 10, "56": 3,
};

// 2024 presidential demPct > 50 → D, else → R for initial coloring
export type StateInfo = {
  name: string;
  abbr: string;
  population: number;
  demPct: number; // Dem share of two-party vote, 2024
  senD: number;   // Democrat senators in 119th Congress (0–2); Independents caucusing D counted as D
  senR: number;   // Republican senators in 119th Congress (0–2)
};

// senD/senR: 119th Congress (Jan 2025). Independents caucusing D counted as D. DC has no senators.
export const STATE_DATA: Record<string, StateInfo> = {
  "01": { name: "Alabama",              abbr: "AL", population: 5108468,  demPct: 34, senD: 0, senR: 2 },
  "02": { name: "Alaska",               abbr: "AK", population: 733583,   demPct: 44, senD: 0, senR: 2 },
  "04": { name: "Arizona",              abbr: "AZ", population: 7431344,  demPct: 48, senD: 2, senR: 0 }, // Kelly + Gallego
  "05": { name: "Arkansas",             abbr: "AR", population: 3067732,  demPct: 34, senD: 0, senR: 2 },
  "06": { name: "California",           abbr: "CA", population: 38965193, demPct: 65, senD: 2, senR: 0 }, // Padilla + Schiff
  "08": { name: "Colorado",             abbr: "CO", population: 5877610,  demPct: 56, senD: 2, senR: 0 },
  "09": { name: "Connecticut",          abbr: "CT", population: 3617176,  demPct: 58, senD: 2, senR: 0 },
  "10": { name: "Delaware",             abbr: "DE", population: 1031890,  demPct: 57, senD: 2, senR: 0 },
  "11": { name: "District of Columbia", abbr: "DC", population: 678972,   demPct: 92, senD: 0, senR: 0 }, // No senators
  "12": { name: "Florida",              abbr: "FL", population: 22610726, demPct: 44, senD: 0, senR: 2 }, // Scott + Moody
  "13": { name: "Georgia",              abbr: "GA", population: 11029227, demPct: 49, senD: 2, senR: 0 }, // Ossoff + Warnock
  "15": { name: "Hawaii",               abbr: "HI", population: 1435138,  demPct: 71, senD: 2, senR: 0 },
  "16": { name: "Idaho",                abbr: "ID", population: 1964726,  demPct: 32, senD: 0, senR: 2 },
  "17": { name: "Illinois",             abbr: "IL", population: 12549689, demPct: 58, senD: 2, senR: 0 },
  "18": { name: "Indiana",              abbr: "IN", population: 6862199,  demPct: 42, senD: 0, senR: 2 }, // Young + Banks
  "19": { name: "Iowa",                 abbr: "IA", population: 3207004,  demPct: 43, senD: 0, senR: 2 },
  "20": { name: "Kansas",               abbr: "KS", population: 2940865,  demPct: 38, senD: 0, senR: 2 },
  "21": { name: "Kentucky",             abbr: "KY", population: 4526154,  demPct: 35, senD: 0, senR: 2 },
  "22": { name: "Louisiana",            abbr: "LA", population: 4573749,  demPct: 38, senD: 0, senR: 2 },
  "23": { name: "Maine",                abbr: "ME", population: 1395722,  demPct: 55, senD: 1, senR: 1 }, // King(I→D) + Collins(R)
  "24": { name: "Maryland",             abbr: "MD", population: 6180253,  demPct: 67, senD: 2, senR: 0 }, // Van Hollen + Alsobrooks
  "25": { name: "Massachusetts",        abbr: "MA", population: 7001399,  demPct: 65, senD: 2, senR: 0 },
  "26": { name: "Michigan",             abbr: "MI", population: 10037261, demPct: 49, senD: 2, senR: 0 }, // Peters + Slotkin
  "27": { name: "Minnesota",            abbr: "MN", population: 5737915,  demPct: 52, senD: 2, senR: 0 },
  "28": { name: "Mississippi",          abbr: "MS", population: 2939690,  demPct: 39, senD: 0, senR: 2 },
  "29": { name: "Missouri",             abbr: "MO", population: 6196156,  demPct: 40, senD: 0, senR: 2 },
  "30": { name: "Montana",              abbr: "MT", population: 1132812,  demPct: 40, senD: 0, senR: 2 }, // Daines + Sheehy
  "31": { name: "Nebraska",             abbr: "NE", population: 1978379,  demPct: 41, senD: 0, senR: 2 },
  "32": { name: "Nevada",               abbr: "NV", population: 3194176,  demPct: 49, senD: 2, senR: 0 }, // Cortez Masto + Rosen
  "33": { name: "New Hampshire",        abbr: "NH", population: 1402054,  demPct: 52, senD: 2, senR: 0 },
  "34": { name: "New Jersey",           abbr: "NJ", population: 9290841,  demPct: 55, senD: 2, senR: 0 }, // Kim + Booker
  "35": { name: "New Mexico",           abbr: "NM", population: 2114371,  demPct: 55, senD: 2, senR: 0 },
  "36": { name: "New York",             abbr: "NY", population: 19571216, demPct: 59, senD: 2, senR: 0 },
  "37": { name: "North Carolina",       abbr: "NC", population: 10835491, demPct: 48, senD: 0, senR: 2 },
  "38": { name: "North Dakota",         abbr: "ND", population: 779261,   demPct: 32, senD: 0, senR: 2 },
  "39": { name: "Ohio",                 abbr: "OH", population: 11785935, demPct: 44, senD: 0, senR: 2 }, // Moreno + Husted
  "40": { name: "Oklahoma",             abbr: "OK", population: 4053824,  demPct: 33, senD: 0, senR: 2 },
  "41": { name: "Oregon",               abbr: "OR", population: 4233358,  demPct: 57, senD: 2, senR: 0 },
  "42": { name: "Pennsylvania",         abbr: "PA", population: 12961683, demPct: 49, senD: 1, senR: 1 }, // Fetterman(D) + McCormick(R)
  "44": { name: "Rhode Island",         abbr: "RI", population: 1095962,  demPct: 62, senD: 2, senR: 0 },
  "45": { name: "South Carolina",       abbr: "SC", population: 5373555,  demPct: 43, senD: 0, senR: 2 },
  "46": { name: "South Dakota",         abbr: "SD", population: 919318,   demPct: 37, senD: 0, senR: 2 },
  "47": { name: "Tennessee",            abbr: "TN", population: 7126489,  demPct: 36, senD: 0, senR: 2 },
  "48": { name: "Texas",                abbr: "TX", population: 30503301, demPct: 44, senD: 0, senR: 2 },
  "49": { name: "Utah",                 abbr: "UT", population: 3417734,  demPct: 40, senD: 0, senR: 2 }, // Lee + Curtis
  "50": { name: "Vermont",              abbr: "VT", population: 647464,   demPct: 68, senD: 2, senR: 0 }, // Welch + Sanders(I→D)
  "51": { name: "Virginia",             abbr: "VA", population: 8715698,  demPct: 53, senD: 2, senR: 0 },
  "53": { name: "Washington",           abbr: "WA", population: 7812880,  demPct: 60, senD: 2, senR: 0 },
  "54": { name: "West Virginia",        abbr: "WV", population: 1770071,  demPct: 30, senD: 0, senR: 2 },
  "55": { name: "Wisconsin",            abbr: "WI", population: 5910955,  demPct: 50, senD: 1, senR: 1 }, // Baldwin(D) + Johnson(R)
  "56": { name: "Wyoming",              abbr: "WY", population: 584057,   demPct: 28, senD: 0, senR: 2 },
};

export const ALL_FIPS = Object.keys(STATE_DATA);
