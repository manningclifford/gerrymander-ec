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
};

export const STATE_DATA: Record<string, StateInfo> = {
  "01": { name: "Alabama",              abbr: "AL", population: 5108468,  demPct: 34 },
  "02": { name: "Alaska",               abbr: "AK", population: 733583,   demPct: 44 },
  "04": { name: "Arizona",              abbr: "AZ", population: 7431344,  demPct: 48 },
  "05": { name: "Arkansas",             abbr: "AR", population: 3067732,  demPct: 34 },
  "06": { name: "California",           abbr: "CA", population: 38965193, demPct: 65 },
  "08": { name: "Colorado",             abbr: "CO", population: 5877610,  demPct: 56 },
  "09": { name: "Connecticut",          abbr: "CT", population: 3617176,  demPct: 58 },
  "10": { name: "Delaware",             abbr: "DE", population: 1031890,  demPct: 57 },
  "11": { name: "District of Columbia", abbr: "DC", population: 678972,   demPct: 92 },
  "12": { name: "Florida",              abbr: "FL", population: 22610726, demPct: 44 },
  "13": { name: "Georgia",              abbr: "GA", population: 11029227, demPct: 49 },
  "15": { name: "Hawaii",               abbr: "HI", population: 1435138,  demPct: 71 },
  "16": { name: "Idaho",                abbr: "ID", population: 1964726,  demPct: 32 },
  "17": { name: "Illinois",             abbr: "IL", population: 12549689, demPct: 58 },
  "18": { name: "Indiana",              abbr: "IN", population: 6862199,  demPct: 42 },
  "19": { name: "Iowa",                 abbr: "IA", population: 3207004,  demPct: 43 },
  "20": { name: "Kansas",               abbr: "KS", population: 2940865,  demPct: 38 },
  "21": { name: "Kentucky",             abbr: "KY", population: 4526154,  demPct: 35 },
  "22": { name: "Louisiana",            abbr: "LA", population: 4573749,  demPct: 38 },
  "23": { name: "Maine",                abbr: "ME", population: 1395722,  demPct: 55 },
  "24": { name: "Maryland",             abbr: "MD", population: 6180253,  demPct: 67 },
  "25": { name: "Massachusetts",        abbr: "MA", population: 7001399,  demPct: 65 },
  "26": { name: "Michigan",             abbr: "MI", population: 10037261, demPct: 49 },
  "27": { name: "Minnesota",            abbr: "MN", population: 5737915,  demPct: 52 },
  "28": { name: "Mississippi",          abbr: "MS", population: 2939690,  demPct: 39 },
  "29": { name: "Missouri",             abbr: "MO", population: 6196156,  demPct: 40 },
  "30": { name: "Montana",              abbr: "MT", population: 1132812,  demPct: 40 },
  "31": { name: "Nebraska",             abbr: "NE", population: 1978379,  demPct: 41 },
  "32": { name: "Nevada",               abbr: "NV", population: 3194176,  demPct: 49 },
  "33": { name: "New Hampshire",        abbr: "NH", population: 1402054,  demPct: 52 },
  "34": { name: "New Jersey",           abbr: "NJ", population: 9290841,  demPct: 55 },
  "35": { name: "New Mexico",           abbr: "NM", population: 2114371,  demPct: 55 },
  "36": { name: "New York",             abbr: "NY", population: 19571216, demPct: 59 },
  "37": { name: "North Carolina",       abbr: "NC", population: 10835491, demPct: 48 },
  "38": { name: "North Dakota",         abbr: "ND", population: 779261,   demPct: 32 },
  "39": { name: "Ohio",                 abbr: "OH", population: 11785935, demPct: 44 },
  "40": { name: "Oklahoma",             abbr: "OK", population: 4053824,  demPct: 33 },
  "41": { name: "Oregon",               abbr: "OR", population: 4233358,  demPct: 57 },
  "42": { name: "Pennsylvania",         abbr: "PA", population: 12961683, demPct: 49 },
  "44": { name: "Rhode Island",         abbr: "RI", population: 1095962,  demPct: 62 },
  "45": { name: "South Carolina",       abbr: "SC", population: 5373555,  demPct: 43 },
  "46": { name: "South Dakota",         abbr: "SD", population: 919318,   demPct: 37 },
  "47": { name: "Tennessee",            abbr: "TN", population: 7126489,  demPct: 36 },
  "48": { name: "Texas",                abbr: "TX", population: 30503301, demPct: 44 },
  "49": { name: "Utah",                 abbr: "UT", population: 3417734,  demPct: 40 },
  "50": { name: "Vermont",              abbr: "VT", population: 647464,   demPct: 68 },
  "51": { name: "Virginia",             abbr: "VA", population: 8715698,  demPct: 53 },
  "53": { name: "Washington",           abbr: "WA", population: 7812880,  demPct: 60 },
  "54": { name: "West Virginia",        abbr: "WV", population: 1770071,  demPct: 30 },
  "55": { name: "Wisconsin",            abbr: "WI", population: 5910955,  demPct: 50 },
  "56": { name: "Wyoming",              abbr: "WY", population: 584057,   demPct: 28 },
};

export const ALL_FIPS = Object.keys(STATE_DATA);
