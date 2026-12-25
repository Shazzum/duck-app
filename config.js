// Settings that change from season to season live here, not in the app code.
// Every regulation below links to its AGFC source. Check it each season.
window.DUCK_CONFIG = {
  place: {
    name: "Halowell Reservoir",
    lat: 34.31,
    lon: -91.64,
    tz: "America/Chicago",
    zoom: 15
  },

  // Default spot for the Brett Morgan Halowell Reservoir Waterfowl Rest Area.
  // Drag its pin in Setup to put it exactly where it is.
  restArea: { name: "Halowell rest area", lat: 34.312724, lon: -91.643612 },

  // Starting blinds, placed from Sam's marked map (numbers 1 to 6) by matching it to satellite
  // imagery of the fields just east and north of Halowell Reservoir (accurate to about 20 m).
  // seedVersion: raise it when these spots change. A phone that already has blinds then moves
  // its blinds with the same id (or name) to the new spots once; names, facings, notes and the
  // hunt log are kept.
  seedVersion: 2,
  seedBlinds: [
    {
      "id": "b1",
      "name": "Blind 1",
      "lat": 34.321077,
      "lon": -91.640738,
      "facing": 90,
      "bestWinds": [],
      "flightPath": false,
      "notes": "Hunts east or west. Placed from Sam's marked map. Drag the pin in Setup if it is off.",
      "facing2": 270
    },
    {
      "id": "b2",
      "name": "Blind 2",
      "lat": 34.316571,
      "lon": -91.630623,
      "facing": 95,
      "bestWinds": [],
      "flightPath": false,
      "notes": "Placed from Sam's marked map. Drag the pin in Setup if it is off."
    },
    {
      "id": "b3",
      "name": "Blind 3",
      "lat": 34.315489,
      "lon": -91.632777,
      "facing": 90,
      "bestWinds": [],
      "flightPath": false,
      "notes": "Placed from Sam's marked map. Drag the pin in Setup if it is off."
    },
    {
      "id": "b4",
      "name": "Blind 4",
      "lat": 34.315399,
      "lon": -91.628834,
      "facing": 85,
      "bestWinds": [],
      "flightPath": false,
      "notes": "Placed from Sam's marked map. Drag the pin in Setup if it is off."
    },
    {
      "id": "b5",
      "name": "Blind 5",
      "lat": 34.31348,
      "lon": -91.631915,
      "facing": 150,
      "bestWinds": [],
      "flightPath": false,
      "notes": "Placed from Sam's marked map. Drag the pin in Setup if it is off."
    },
    {
      "id": "b6",
      "name": "Blind 6",
      "lat": 34.312052,
      "lon": -91.632979,
      "facing": 95,
      "bestWinds": [],
      "flightPath": false,
      "notes": "Placed from Sam's marked map. Drag the pin in Setup if it is off."
    }
  ],

  regs: {
    season: "2026–27",
    // Statewide (private land) shooting hours for ducks: minutes relative to sunrise and sunset.
    // WMAs differ (noon closure). This app is for private land next to the WMA.
    shootStartMinBeforeSunrise: 30,
    shootEnd: "sunset",
    // Regular duck season segments (inclusive), from the AGFC 2026–27 season page.
    duckSegments: [
      ["2026-11-21", "2026-11-29"],
      ["2026-12-10", "2026-12-23"],
      ["2026-12-26", "2027-01-31"]
    ],
    specialHunts: [
      ["2027-02-06", "2027-02-07", "Youth and military/veteran hunt"]
    ],
    bag: "6 ducks a day: no more than 4 mallards (2 hens), 3 wood ducks, 3 pintails, 2 redheads, 2 canvasbacks, 2 black ducks, 1 scaup, 1 mottled duck.",
    sourceName: "AGFC waterfowl seasons and bag limits",
    sourceUrl: "https://agfc.com/en/hunting/migratory-birds/waterfowl/waterfowl-seasons-and-bag-limits",
    guidebookUrl: "https://www.agfc.com/regulations/guidebooks/"
  },

  // Weather severity index (Schummer et al. 2010) settings.
  wsi: {
    line: 8,            // the line to draw; mallards tend to move once WSI passes about 7 to 8
    pastDays: 21,       // days of history for the "consecutive days" counters
    lats: [36.5, 38, 39.5, 41, 42.5, 44, 45.5, 47, 48.5],
    lons: [-100, -97.5, -95, -92.5, -90, -87.5, -85]
  },

  // Optional AI helper (worker/ folder). Leave url empty; it can also be set on the phone in Setup.
  ai: { url: "" },

  links: [
    { name: "AGFC waterfowl reports and aerial surveys", url: "https://www.agfc.com/en/news/tag/arkansas-wildlife-waterfowl-report" },
    { name: "Ducks Unlimited migration map", url: "https://www.ducks.org/hunting/migration-map" },
    { name: "eBird: Arkansas County sightings", url: "https://ebird.org/region/US-AR-001" },
    { name: "eBird: mallard sightings map", url: "https://ebird.org/map/mallar3" },
    { name: "NWS forecast for the reservoir", url: "https://forecast.weather.gov/MapClick.php?lat=34.31&lon=-91.64" },
    { name: "AGFC regulations guidebooks", url: "https://www.agfc.com/regulations/guidebooks/" }
  ]
};
