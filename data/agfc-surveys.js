// AGFC aerial waterfowl survey estimates for the Arkansas Delta (Mississippi Alluvial Valley).
// Every number is copied from the AGFC report or AGFC news release linked in `src`.
// mallards: null means the report gave no usable mallard figure (see note).
// approx: true means the source gave a rounded figure ("over 360,000"), not an exact estimate.
// Add each new survey here when AGFC posts it: https://www.agfc.com/education/waterfowl-surveys-and-reports/
// kind: "dec" = December survey, "mws" = early-January midwinter survey, "jan" = late-January survey, "nov" = November survey.
window.AGFC_SURVEYS = {
  updated: "2026-12-18",
  page: "https://www.agfc.com/education/waterfowl-surveys-and-reports/",
  // Long-term averages for the Delta, as stated in the most recent release for each survey type.
  averages: {
    dec: { mallards: 533318, ducks: 1050899, years: "2009–2024", note: "498,164 was 35,154 below and 1,458,354 was 407,455 above the December average", src: "https://www.agfc.com/?p=19522" },
    mws: { mallards: 761612, ducks: 1185099, years: "2010–2025", note: "334,110 was 427,502 below and 544,705 was 640,394 below the midwinter average", src: "https://www.agfc.com/?p=19627" },
    jan: { mallards: 680700, ducks: 1198223, years: "2010–2025", note: "337,479 was 343,221 below and 694,286 was 503,937 below the late-January average", src: "https://www.agfc.com/?p=19715" }
  },
  surveys: [
    { season: "2015–16", kind: "dec", start: "2015-12-07", end: "2015-12-10", mallards: 347277, ducks: 948451, src: "https://www.agfc.com/wp-content/uploads/2023/04/25-Arkansas-December-2015-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2015–16", kind: "mws", start: "2016-01-04", end: "2016-01-06", mallards: 653106, ducks: 996099, src: "https://www.agfc.com/wp-content/uploads/2023/04/24-Arkansas-Midwinter-2016-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2015–16", kind: "jan", start: "2016-01-18", end: "2016-01-20", mallards: 616784, ducks: 992255, src: "https://www.agfc.com/wp-content/uploads/2023/04/23-Arkansas-January-2016-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2016–17", kind: "dec", start: "2016-12-04", end: "2016-12-07", mallards: 445364, ducks: 750174, src: "https://www.agfc.com/wp-content/uploads/2023/04/21-Arkansas-December-2016-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2016–17", kind: "jan", start: "2017-01-16", end: "2017-01-21", mallards: 559579, ducks: 1054934, src: "https://www.agfc.com/wp-content/uploads/2023/04/20-Arkansas-January-2017-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2017–18", kind: "dec", start: "2017-12-04", end: "2017-12-07", mallards: 432977, ducks: 791399, src: "https://www.agfc.com/wp-content/uploads/2023/04/19-Arkansas-December-2017-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2017–18", kind: "mws", start: "2018-01-01", end: "2018-01-04", mallards: 949331, ducks: 1155128, src: "https://www.agfc.com/wp-content/uploads/2023/04/18-Arkansas-January-2018-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2018–19", kind: "nov", start: "2018-11-12", end: "2018-11-16", mallards: 360000, ducks: 837000, approx: true, src: "https://www.agfc.com/wp-content/uploads/2023/04/17-Arkansas-November-2018-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2018–19", kind: "dec", start: "2018-12-09", end: "2018-12-12", mallards: null, ducks: 1200000, approx: true, note: "Nearly 1.2 million ducks, about half mallards; slightly below the December average", src: "https://www.agfc.com/wp-content/uploads/2023/04/16-Arkansas-December-2018-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2018–19", kind: "mws", start: "2019-01-07", end: "2019-01-09", mallards: null, ducks: 1000000, approx: true, note: "Just over 1 million ducks; mallards about 64% of the midwinter average", src: "https://www.agfc.com/wp-content/uploads/2023/04/15-Arkansas-Midwinter-2019-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2018–19", kind: "jan", start: "2019-01-20", end: "2019-01-23", mallards: null, ducks: 1000000, approx: true, note: "Nearly 1 million ducks, a little over half mallards; mallards about 34% below the late-January average", src: "https://www.agfc.com/wp-content/uploads/2023/04/14-Arkansas-January-2019-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2019–20", kind: "nov", start: "2019-11-16", end: "2019-11-19", mallards: 242272, ducks: 681730, src: "https://www.agfc.com/wp-content/uploads/2023/04/13-Arkansas-November-2019-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2019–20", kind: "dec", start: "2019-12-16", end: "2019-12-20", mallards: 447083, ducks: 898656, src: "https://www.agfc.com/wp-content/uploads/2023/04/12-Arkansas-December-2019-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2019–20", kind: "mws", start: "2020-01-06", end: "2020-01-09", mallards: 729960, ducks: 1472083, src: "https://www.agfc.com/wp-content/uploads/2023/04/11-Arkansas-Midwinter-2020-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2019–20", kind: "jan", start: "2020-01-20", end: "2020-01-24", mallards: 546885, ducks: 1044410, src: "https://www.agfc.com/wp-content/uploads/2023/04/10-Arkansas-January-2020-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2020–21", kind: "dec", start: "2020-12-07", end: "2020-12-10", mallards: 255052, ducks: 632977, src: "https://www.agfc.com/wp-content/uploads/2023/04/9-Arkansas-December-2020-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2020–21", kind: "mws", start: "2021-01-04", end: "2021-01-08", mallards: 458314, ducks: 1078209, src: "https://www.agfc.com/wp-content/uploads/2023/04/8-Arkansas-Midwinter-2021-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2020–21", kind: "jan", start: "2021-01-17", end: "2021-01-20", mallards: 527920, ducks: 1208147, src: "https://www.agfc.com/wp-content/uploads/2023/04/7-Arkansas-January-2021-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2021–22", kind: "dec", start: "2021-12-06", end: "2021-12-09", mallards: 326064, ducks: 566456, src: "https://www.agfc.com/wp-content/uploads/2023/04/6-Arkansas-December-2021-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2021–22", kind: "mws", start: "2022-01-03", end: "2022-01-10", mallards: 617459, ducks: 961247, src: "https://www.agfc.com/wp-content/uploads/2023/04/5-Arkansas-Midwinter-2022-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2021–22", kind: "jan", start: "2022-01-17", end: "2022-01-21", mallards: 534805, ducks: 1136186, src: "https://www.agfc.com/wp-content/uploads/2023/04/4-Arkansas-January-2022-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2022–23", kind: "dec", start: "2022-12-04", end: "2022-12-15", mallards: 480846, ducks: 1136558, src: "https://www.agfc.com/wp-content/uploads/2023/04/3-Arkansas-December-2022-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2022–23", kind: "mws", start: "2023-01-01", end: "2023-01-05", mallards: 929248, ducks: 1743324, src: "https://www.agfc.com/wp-content/uploads/2023/04/2-Arkansas-Midwinter-2023-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2022–23", kind: "jan", start: "2023-01-16", end: "2023-01-20", mallards: 464742, ducks: 1207170, src: "https://www.agfc.com/wp-content/uploads/2023/04/1-Arkansas-January-2023-Aerial-Waterfowl-Survey-Report.pdf" },
    { season: "2023–24", kind: "dec", start: "2023-12-04", end: "2023-12-11", mallards: 79365, ducks: 449860, src: "https://agfc.com/?p=12609" },
    { season: "2023–24", kind: "jan", start: "2024-01-25", end: "2024-02-01", mallards: 250401, ducks: 752293, src: "https://www.agfc.com/news/late-winter-mallard-estimates-remain-lowest-in-15-years/" },
    { season: "2024–25", kind: "dec", start: "2024-12-09", end: "2024-12-13", mallards: 153423, ducks: 529977, src: "https://greenhead.net/duck-count-up-december-mallards-elusive/" },
    // 2025 midwinter and late-January figures are AGFC's 2026 numbers plus the stated year-over-year differences.
    { season: "2024–25", kind: "mws", start: "2025-01-06", end: "2025-01-14", mallards: 452018, ducks: 682091, src: "https://www.agfc.com/?p=19627" },
    { season: "2024–25", kind: "jan", start: "2025-01-20", end: "2025-01-24", mallards: 458684, ducks: 793742, src: "https://www.agfc.com/?p=19715" },
    { season: "2025–26", kind: "dec", start: "2025-12-15", end: "2025-12-23", mallards: 498164, ducks: 1458354, src: "https://www.agfc.com/?p=19522" },
    { season: "2025–26", kind: "mws", start: "2026-01-05", end: "2026-01-13", mallards: 334110, ducks: 544705, src: "https://www.agfc.com/?p=19627" },
    { season: "2025–26", kind: "jan", start: "2026-01-19", end: "2026-01-23", mallards: 337479, ducks: 694286, src: "https://www.agfc.com/?p=19715" }
  ]
};
