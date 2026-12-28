/**
 * Coin templates for the coin form: picking one fills the title, year, weight, metal, country, tag, price, description,
 * history and collector notes. The same list as Bidalot's admin, which was built from the coins sold there. The texts
 * are true for any coin of the type; the grade, the packaging and anything special about the coin in hand are typed by
 * hand. Loaded only when the list is opened.
 */

type SpecRow = [string, string]

export type CoinTemplate = {
  id: string
  group: string
  name: string
  title: string
  year: number
  /** Grams */
  weight: number
  metal: string
  summary: string
  country: string
  /** Tag names to look for, the most specific first */
  tags: string[]
  /** Usual starting bid and Buy It Now price */
  start: number
  buyNow: number
  keywords: string[]
  /** HTML */
  description: string
  history: string
  notes: string
}

const US = "United States"

// HTML for the rich text fields (TipTap: paragraphs, lists, bold)
const escape = (text: string | number) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const paragraph = (text: string) => `<p>${escape(text)}</p>`
const list = (items: string[]) => `<ul>${items.map((item) => `<li><p>${item}</p></li>`).join("")}</ul>`
const specList = (specs: SpecRow[]) =>
  list(specs.map(([label, value]) => `<strong>${escape(label)}:</strong> ${escape(value)}`))

type CoinFacts = Pick<CoinTemplate, "id" | "group" | "name" | "year" | "weight" | "summary"> &
  Partial<Pick<CoinTemplate, "title" | "country" | "tags" | "start" | "buyNow" | "keywords">> & {
    mint?: string
    intro: string
    specs: SpecRow[]
    history: string[]
    notes: string[]
  }

const coin = ({ mint = "", title, country = US, tags = [], start = 6, buyNow, keywords = [], intro, specs, history, notes, ...rest }: CoinFacts): CoinTemplate => ({
  ...rest,
  // "1921 Morgan Silver Dollar", "1986-S American Silver Eagle Proof"
  title: title || `${rest.year}${mint ? `-${mint}` : ""} ${rest.name}`,
  // "90% silver, 10% copper", or the part before the brackets
  metal: (specs.find(([label]) => label === "Composition")?.[1] ?? "").split(" (")[0].slice(0, 50),
  country,
  tags,
  start,
  buyNow: buyNow ?? start,
  keywords,
  description: paragraph(intro) + specList(specs),
  history: history.map(paragraph).join(""),
  notes: list(notes.map(escape)),
})

const SILVER_90: SpecRow = ["Composition", "90% silver, 10% copper"]
const CU_NI: SpecRow = ["Composition", "75% copper, 25% nickel"]
const CLAD: SpecRow = ["Composition", "Copper-nickel clad (75% copper, 25% nickel over a pure copper core)"]
const GOLDEN: SpecRow = ["Composition", "Manganese brass (88.5% copper, 6% zinc, 3.5% manganese, 2% nickel) over a copper core"]
const BRONZE: SpecRow = ["Composition", "Bronze (95% copper, 5% tin and zinc)"]

export const COIN_TEMPLATE_GROUPS = [
  "Silver dollars",
  "Small dollars",
  "Bullion",
  "Half dollars",
  "Quarters",
  "Dimes",
  "Nickels",
  "Cents",
  "Commemoratives",
  "Ancient",
]

export const COIN_TEMPLATES: CoinTemplate[] = [
  // ── Silver dollars ────────────────────────────────────────────────
  coin({
    id: "morgan-dollar",
    group: "Silver dollars",
    name: "Morgan Silver Dollar",
    year: 1921,
    weight: 26.73,
    summary: "90% silver · 26.73 g · 1878–1904, 1921",
    tags: ["Morgan Dollar", "Morgan", "Silver Dollar", "Silver", "Dollar"],
    buyNow: 40,
    keywords: ["morgan", "dollar", "cc", "carson city"],
    intro: "A United States Morgan silver dollar, the large silver dollar struck from 1878 to 1904 and again in 1921.",
    specs: [
      SILVER_90,
      ["Silver content", "0.7734 troy oz"],
      ["Weight", "26.73 g"],
      ["Diameter", "38.1 mm, reeded edge"],
      ["Designer", "George T. Morgan"],
      ["Mints", "Philadelphia (no mint mark), New Orleans (O), San Francisco (S), Carson City (CC), Denver (D, 1921 only); the mint mark is on the reverse, below the wreath"],
    ],
    history: [
      "Designed by U.S. Mint engraver George T. Morgan, the dollar was created under the Bland-Allison Act of 1878, which required the Treasury to buy silver and coin it into dollars. Liberty was modeled on Anna Willess Williams, a Philadelphia schoolteacher.",
      "Hundreds of millions of these dollars sat in Treasury vaults for decades. The Pittman Act of 1918 melted more than 270 million of them, and the Morgan dollar was struck once more in 1921 before the Peace dollar replaced it.",
    ],
    notes: [
      "Check the mint mark below the wreath on the reverse: Carson City (CC) coins carry a premium.",
      "Key dates include 1889-CC, 1893-CC, 1893-S, 1894 and the 1895 (proof only).",
      "Prooflike (PL) and deep mirror prooflike (DMPL) coins have mirror fields and sell for more.",
      "Cleaning, whizzing (a wire-brushed false shine) and repaired rims lower the value; mention them in the title.",
    ],
  }),
  coin({
    id: "peace-dollar",
    group: "Silver dollars",
    name: "Peace Silver Dollar",
    year: 1922,
    weight: 26.73,
    summary: "90% silver · 26.73 g · 1921–1935",
    tags: ["Peace Dollar", "Peace", "Silver Dollar", "Silver", "Dollar"],
    buyNow: 35,
    keywords: ["peace", "dollar"],
    intro: "A United States Peace silver dollar, struck from 1921 to 1928 and again in 1934 and 1935.",
    specs: [
      SILVER_90,
      ["Silver content", "0.7734 troy oz"],
      ["Weight", "26.73 g"],
      ["Diameter", "38.1 mm, reeded edge"],
      ["Designer", "Anthony de Francisci"],
      ["Mints", "Philadelphia (no mint mark), Denver (D), San Francisco (S); the mint mark is on the reverse, near the tip of the eagle's wing"],
    ],
    history: [
      "The Peace dollar marked the peace that followed World War I. Sculptor Anthony de Francisci won the design competition and modeled Liberty on his wife, Teresa. The reverse shows an eagle at rest on a rock inscribed PEACE.",
      "The 1921 coins were struck in high relief, which wore out the dies quickly, so the relief was lowered from 1922 on.",
    ],
    notes: [
      "1922 and 1923 are the most common dates.",
      "Key dates include 1928 (the lowest mintage of the regular series), 1934-S and the 1921 high relief.",
      "Wear shows first on Liberty's hair above the ear and on the eagle's wing feathers.",
      "Original, even toning adds appeal; cleaned coins are worth less.",
    ],
  }),
  coin({
    id: "eisenhower-silver-dollar",
    group: "Silver dollars",
    name: "Eisenhower Dollar, 40% Silver",
    year: 1971,
    mint: "S",
    weight: 24.59,
    summary: "40% silver · 24.59 g · 1971–1976 (S)",
    tags: ["Eisenhower Dollar", "Ike", "Silver Dollar", "Silver", "Dollar"],
    buyNow: 16,
    keywords: ["ike", "eisenhower", "blue pack", "brown box", "40%"],
    intro: "A 40% silver Eisenhower dollar, struck at San Francisco for collectors from 1971 to 1976 in an uncirculated (blue pack) and a proof (brown box) version.",
    specs: [
      ["Composition", "40% silver overall (outer layers of 80% silver bonded to a core of 20.9% silver)"],
      ["Silver content", "0.3162 troy oz"],
      ["Weight", "24.59 g"],
      ["Diameter", "38.1 mm, reeded edge"],
      ["Designer", "Frank Gasparro"],
      ["Mint", "San Francisco (S), on the front below Eisenhower's neck"],
    ],
    history: [
      "The Eisenhower dollar honored President Dwight D. Eisenhower, who died in 1969. Its reverse adapts the Apollo 11 mission insignia: an eagle landing on the Moon.",
      "Coins made for circulation were copper-nickel; the 40% silver versions were sold only to collectors. For the Bicentennial, coins dated 1776–1976 show the Liberty Bell over the Moon.",
    ],
    notes: [
      "Uncirculated silver coins came in blue Mint envelopes (blue packs), proofs in brown boxes; original packaging adds value.",
      "San Francisco also struck copper-nickel proofs with an S, so check the weight: 24.59 g silver, 22.68 g copper-nickel.",
      "Proofs are graded for cameo contrast: Cameo, Deep Cameo (DCAM) or Ultra Cameo.",
      "Toning from the original packaging is common and can be attractive.",
    ],
  }),

  // ── Small dollars ─────────────────────────────────────────────────
  coin({
    id: "susan-b-anthony-dollar",
    group: "Small dollars",
    name: "Susan B. Anthony Dollar",
    year: 1979,
    mint: "P",
    weight: 8.1,
    summary: "Copper-nickel · 8.1 g · 1979–1981, 1999",
    tags: ["Susan B. Anthony", "Small Dollar", "Dollar"],
    buyNow: 12,
    keywords: ["sba", "anthony", "susan"],
    intro: "A Susan B. Anthony dollar, the small-size dollar struck from 1979 to 1981 and again in 1999.",
    specs: [
      CLAD,
      ["Weight", "8.1 g"],
      ["Diameter", "26.5 mm, reeded edge, with an eleven-sided border on both faces"],
      ["Designer", "Frank Gasparro"],
      ["Mints", "Philadelphia (P), Denver (D), San Francisco (S)"],
    ],
    history: [
      "It was the first circulating U.S. coin to show a real woman: the suffragist Susan B. Anthony. The reverse keeps the Apollo 11 eagle landing on the Moon from the Eisenhower dollar.",
      "Its size and color made it easy to mistake for a quarter, so it was unpopular and production stopped after 1981, apart from a 1999 issue made before the Sacagawea dollar arrived.",
    ],
    notes: [
      "The 1979-P Wide Rim (Near Date) variety, with the date close to the rim, is the key coin.",
      "1981 coins were issued only in mint and proof sets.",
      "1979-S and 1981-S proofs come as Type 1 (filled S) and the scarcer Type 2 (clear S).",
    ],
  }),
  coin({
    id: "sacagawea-dollar",
    group: "Small dollars",
    name: "Sacagawea Dollar",
    year: 2000,
    mint: "P",
    weight: 8.1,
    summary: "Golden manganese brass · 8.1 g · 2000–",
    tags: ["Sacagawea", "Golden Dollar", "Dollar"],
    buyNow: 11,
    keywords: ["sacagawea", "golden dollar", "native american", "cheerios"],
    intro: "A Sacagawea golden dollar, struck since 2000.",
    specs: [
      GOLDEN,
      ["Weight", "8.1 g"],
      ["Diameter", "26.5 mm, plain edge (lettered edge from 2009)"],
      ["Designers", "Glenna Goodacre (front), Thomas D. Rogers Sr. (eagle reverse, 2000–2008)"],
      ["Mints", "Philadelphia (P), Denver (D), San Francisco (S, proofs)"],
    ],
    history: [
      "The coin honors Sacagawea, the Shoshone guide of the Lewis and Clark expedition, shown carrying her infant son Jean Baptiste. Its golden color and plain edge were chosen so it would not be mistaken for a quarter.",
      "Since 2009 the reverse changes every year under the Native American $1 Coin program.",
    ],
    notes: [
      "The 2000-P \"Cheerios\" dollar, with more detailed tail feathers on the eagle, is the key variety.",
      "Proofs are struck at San Francisco and graded for cameo contrast.",
      "The golden surface tones and spots easily; bright, clean coins are worth more.",
    ],
  }),
  coin({
    id: "presidential-dollar",
    group: "Small dollars",
    name: "George Washington Presidential Dollar",
    year: 2007,
    mint: "P",
    weight: 8.1,
    summary: "Golden manganese brass · 8.1 g · 2007–2016, 2020",
    tags: ["Presidential Dollar", "Golden Dollar", "Dollar"],
    buyNow: 12,
    keywords: ["presidential", "president", "golden dollar"],
    intro: "A Presidential $1 coin, from the series honoring U.S. presidents struck from 2007 to 2016, with a final coin in 2020.",
    specs: [
      GOLDEN,
      ["Weight", "8.1 g"],
      ["Diameter", "26.5 mm, lettered edge (year, mint mark and E PLURIBUS UNUM)"],
      ["Reverse", "Statue of Liberty, by Don Everhart"],
      ["Mints", "Philadelphia (P), Denver (D), San Francisco (S, proofs)"],
    ],
    history: [
      "Four presidents were honored each year in the order they served; by law a living president could not appear. The date and mint mark moved to the edge lettering.",
      "IN GOD WE TRUST was also on the edge until 2009, when it moved to the front of the coin.",
    ],
    notes: [
      "Coins with no edge lettering (the 2007 \"Godless\" Washington dollars) are the best-known error.",
      "Edge lettering facing either way is normal; missing or doubled lettering is an error.",
      "Proofs from San Francisco are graded for cameo contrast.",
    ],
  }),

  // ── Bullion ───────────────────────────────────────────────────────
  coin({
    id: "american-silver-eagle",
    group: "Bullion",
    name: "American Silver Eagle",
    year: 2024,
    weight: 31.103,
    summary: "1 oz .999 silver · 31.103 g · 1986–",
    tags: ["Silver Eagle", "American Silver Eagle", "Bullion", "Silver"],
    buyNow: 45,
    keywords: ["ase", "eagle", "bullion", "1 oz", "ounce"],
    intro: "An American Silver Eagle, the U.S. Mint's one-ounce silver bullion coin, struck since 1986.",
    specs: [
      ["Composition", ".999 fine silver"],
      ["Silver content", "1 troy oz"],
      ["Weight", "31.103 g"],
      ["Diameter", "40.6 mm, reeded edge"],
      ["Front", "Walking Liberty, by Adolph A. Weinman"],
      ["Reverse", "Heraldic eagle by John Mercanti (Type 1, 1986–2021) or landing eagle by Emily Damstra (Type 2, from 2021)"],
      ["Face value", "1 dollar"],
    ],
    history: [
      "Authorized by the Liberty Coin Act of 1985, the Silver Eagle borrows the Walking Liberty design first used on the half dollar from 1916 to 1947. It has become one of the best-selling silver bullion coins in the world.",
      "The reverse was redesigned in 2021, so coins of that year come in two types.",
    ],
    notes: [
      "Bullion coins have no mint mark; proof and burnished coins carry a P, S or W.",
      "Milk spots (white haze) are common on silver bullion and lower the grade.",
      "Low-mintage bullion dates include 1994 and 1996.",
      "For 2021 coins, say in the title whether the reverse is Type 1 (heraldic eagle) or Type 2 (landing eagle).",
    ],
  }),
  coin({
    id: "american-silver-eagle-proof",
    group: "Bullion",
    name: "American Silver Eagle Proof",
    year: 1986,
    mint: "S",
    weight: 31.103,
    summary: "1 oz .999 silver proof · 31.103 g · 1986–",
    tags: ["Silver Eagle", "American Silver Eagle", "Proof", "Silver"],
    buyNow: 75,
    keywords: ["ase", "eagle", "proof", "mint box", "certificate"],
    intro: "A proof American Silver Eagle, struck for collectors with mirror fields and frosted designs.",
    specs: [
      ["Composition", ".999 fine silver"],
      ["Silver content", "1 troy oz"],
      ["Weight", "31.103 g"],
      ["Diameter", "40.6 mm, reeded edge"],
      ["Front", "Walking Liberty, by Adolph A. Weinman"],
      ["Reverse", "Heraldic eagle by John Mercanti (to 2021) or landing eagle by Emily Damstra (from 2021)"],
      ["Mints", "San Francisco (S), Philadelphia (P) or West Point (W), depending on the year"],
    ],
    history: [
      "Proof Silver Eagles have been sold to collectors since the series began in 1986, each in a U.S. Mint presentation box with a certificate of authenticity. The first, the 1986-S, was struck at San Francisco.",
    ],
    notes: [
      "The original box and certificate of authenticity add value; say in the title if they are included.",
      "The 1995-W, sold only in the 10th Anniversary set, is the key date.",
      "Graded proofs are labeled PF or PR with a cameo grade such as Deep Cameo (DCAM) or Ultra Cameo.",
      "Look for milk spots and hairlines from handling.",
    ],
  }),
  coin({
    id: "canada-silver-maple-leaf",
    group: "Bullion",
    name: "Canada Silver Maple Leaf",
    year: 2024,
    weight: 31.11,
    summary: "1 oz .9999 silver · 31.11 g · 1988–",
    country: "Canada",
    tags: ["Maple Leaf", "Bullion", "Silver", "World"],
    buyNow: 42,
    keywords: ["maple", "canada", "rcm", "bullion", "1 oz"],
    intro: "A Canadian Silver Maple Leaf, the Royal Canadian Mint's one-ounce silver bullion coin, struck since 1988.",
    specs: [
      ["Composition", ".9999 fine silver"],
      ["Silver content", "1 troy oz"],
      ["Weight", "31.11 g"],
      ["Diameter", "38 mm, reeded edge"],
      ["Face value", "5 dollars"],
      ["Mint", "Royal Canadian Mint; the reigning monarch on the front"],
    ],
    history: [
      "The Maple Leaf was one of the first bullion coins struck in .9999 fine silver.",
      "Since 2014 the reverse has fine radial lines and a small micro-engraved maple leaf as a security mark, and since 2018 the coins have a surface treatment (MintShield) against milk spots.",
    ],
    notes: [
      "On coins from 2014, the small maple leaf security mark shows the last two digits of the year under magnification.",
      "Milk spots are common on older dates.",
      "Privy marks, colored coins and special finishes are worth more than standard bullion; say so in the title.",
    ],
  }),

  // ── Half dollars ──────────────────────────────────────────────────
  coin({
    id: "kennedy-half-1964",
    group: "Half dollars",
    name: "Kennedy Half Dollar, 90% Silver",
    year: 1964,
    weight: 12.5,
    summary: "90% silver · 12.5 g · 1964 only",
    tags: ["Kennedy Half", "Kennedy", "Half Dollar", "Silver"],
    buyNow: 20,
    keywords: ["kennedy", "half", "1964", "jfk"],
    intro: "A 1964 Kennedy half dollar, the only year the Kennedy half was struck for circulation in 90% silver.",
    specs: [
      SILVER_90,
      ["Silver content", "0.3617 troy oz"],
      ["Weight", "12.5 g"],
      ["Diameter", "30.6 mm, reeded edge"],
      ["Designers", "Gilroy Roberts (front), Frank Gasparro (reverse)"],
      ["Mints", "Philadelphia (no mint mark), Denver (D)"],
    ],
    history: [
      "Congress approved the coin within weeks of President Kennedy's assassination in November 1963, and it was released in March 1964. The public kept it as a keepsake, so few circulated.",
      "From 1965 to 1970 the silver was cut to 40%, and since 1971 the half dollar has been copper-nickel clad.",
    ],
    notes: [
      "1964 coins are 90% silver; 1965–1970 coins are 40% silver; later dates have no silver, apart from special silver proofs.",
      "The 1964 Accented Hair proof, with extra lines in the hair above the ear, is a scarce variety.",
      "Bag marks on Kennedy's cheek and jaw lower the grade.",
    ],
  }),
  coin({
    id: "kennedy-half-proof",
    group: "Half dollars",
    name: "Kennedy Half Dollar Proof",
    year: 1983,
    mint: "S",
    weight: 11.34,
    summary: "Clad proof · 11.34 g · San Francisco",
    tags: ["Kennedy Half", "Kennedy", "Proof", "Half Dollar"],
    buyNow: 13,
    keywords: ["kennedy", "half", "proof", "dcam", "pcgs", "ngc"],
    intro: "A proof Kennedy half dollar, struck at San Francisco for the U.S. Mint's collector proof sets.",
    specs: [
      CLAD,
      ["Weight", "11.34 g"],
      ["Diameter", "30.6 mm, reeded edge"],
      ["Designers", "Gilroy Roberts (front), Frank Gasparro (reverse)"],
      ["Mint", "San Francisco (S)"],
    ],
    history: [
      "Proof coins are struck more than once from polished dies on specially prepared blanks, which gives them mirror fields and frosted designs. San Francisco has struck the U.S. proof sets since 1968.",
      "Since 1992 a 90% silver version has also been sold in the silver proof sets.",
    ],
    notes: [
      "Graded proofs carry PR or PF and a cameo grade: Cameo (CAM), Deep Cameo (DCAM) or Ultra Cameo. PR69 DCAM is the most common top grade.",
      "PR70 coins bring a strong premium.",
      "Haze and spots are common on coins from older proof sets.",
    ],
  }),
  coin({
    id: "franklin-half",
    group: "Half dollars",
    name: "Franklin Half Dollar",
    year: 1963,
    weight: 12.5,
    summary: "90% silver · 12.5 g · 1948–1963",
    tags: ["Franklin Half", "Franklin", "Half Dollar", "Silver"],
    buyNow: 22,
    keywords: ["franklin", "half", "fbl", "liberty bell"],
    intro: "A Franklin half dollar, the 90% silver half dollar struck from 1948 to 1963.",
    specs: [
      SILVER_90,
      ["Silver content", "0.3617 troy oz"],
      ["Weight", "12.5 g"],
      ["Diameter", "30.6 mm, reeded edge"],
      ["Designer", "John R. Sinnock"],
      ["Mints", "Philadelphia (no mint mark), Denver (D), San Francisco (S); the mint mark is on the reverse, above the Liberty Bell"],
    ],
    history: [
      "The coin honors Benjamin Franklin, a long-time favorite of Mint Director Nellie Tayloe Ross. The reverse shows the Liberty Bell with a small eagle beside it, added because the law required an eagle on the half dollar.",
      "It was replaced by the Kennedy half dollar in 1964.",
    ],
    notes: [
      "Full Bell Lines (FBL), with complete lines across the bottom of the bell, bring a premium.",
      "Better dates include 1949-S, 1953 and 1955.",
      "Proofs from 1950 to 1963 are often found in their original proof sets.",
    ],
  }),
  coin({
    id: "walking-liberty-half",
    group: "Half dollars",
    name: "Walking Liberty Half Dollar",
    year: 1943,
    weight: 12.5,
    summary: "90% silver · 12.5 g · 1916–1947",
    tags: ["Walking Liberty", "Half Dollar", "Silver"],
    buyNow: 19,
    keywords: ["walking", "walker", "liberty", "half"],
    intro: "A Walking Liberty half dollar, the 90% silver half dollar struck from 1916 to 1947.",
    specs: [
      SILVER_90,
      ["Silver content", "0.3617 troy oz"],
      ["Weight", "12.5 g"],
      ["Diameter", "30.6 mm, reeded edge"],
      ["Designer", "Adolph A. Weinman"],
      ["Mints", "Philadelphia (no mint mark), Denver (D), San Francisco (S); the mint mark is on the front below IN GOD WE TRUST on 1916 and some 1917 coins, then on the reverse at the lower left"],
    ],
    history: [
      "Weinman's design of Liberty striding toward the sunrise, wrapped in the American flag, is often called one of the most beautiful U.S. coins. It came with the 1916 redesign of the dime, quarter and half dollar.",
      "The design returned in 1986 on the American Silver Eagle.",
    ],
    notes: [
      "Key dates include 1916-S, 1921, 1921-D, 1921-S and 1938-D.",
      "Fully struck coins, with a sharp hand and skirt lines on Liberty, are scarce for many dates.",
      "1941 to 1947 dates are the most common.",
    ],
  }),
  coin({
    id: "barber-half",
    group: "Half dollars",
    name: "Barber Half Dollar",
    year: 1908,
    weight: 12.5,
    summary: "90% silver · 12.5 g · 1892–1915",
    tags: ["Barber", "Half Dollar", "Silver"],
    buyNow: 19,
    keywords: ["barber", "half", "liberty head"],
    intro: "A Barber half dollar, the 90% silver half dollar struck from 1892 to 1915.",
    specs: [
      SILVER_90,
      ["Silver content", "0.3617 troy oz"],
      ["Weight", "12.5 g"],
      ["Diameter", "30.6 mm, reeded edge"],
      ["Designer", "Charles E. Barber"],
      ["Mints", "Philadelphia (no mint mark), New Orleans (O), San Francisco (S), Denver (D, from 1906); the mint mark is on the reverse, below the eagle's tail"],
    ],
    history: [
      "Chief Engraver Charles E. Barber designed matching dimes, quarters and half dollars for 1892. Liberty wears a laurel wreath and a headband inscribed LIBERTY.",
      "The coins circulated heavily, so most survive well worn.",
    ],
    notes: [
      "The word LIBERTY on the headband is the quick guide to grade: all letters readable usually means Fine or better.",
      "Key dates include 1892-S, 1893-S, 1897-O, 1897-S, 1913, 1914 and 1915.",
      "Cleaned and polished coins are common and worth less.",
    ],
  }),
  coin({
    id: "seated-liberty-half",
    group: "Half dollars",
    name: "Seated Liberty Half Dollar",
    year: 1876,
    weight: 12.5,
    summary: "90% silver · 12.5 g · 1839–1891",
    tags: ["Seated Liberty", "Half Dollar", "Silver"],
    buyNow: 28,
    keywords: ["seated", "liberty", "half"],
    intro: "A Seated Liberty half dollar, struck from 1839 to 1891.",
    specs: [
      SILVER_90,
      ["Weight", "12.50 g from 1873 (13.36 g before 1853, 12.44 g from 1853 to 1873)"],
      ["Diameter", "30.6 mm, reeded edge"],
      ["Designer", "Christian Gobrecht"],
      ["Mints", "Philadelphia (no mint mark), New Orleans (O), San Francisco (S), Carson City (CC, 1870–1878); the mint mark is on the reverse, below the eagle"],
    ],
    history: [
      "Christian Gobrecht's seated figure of Liberty appeared on all U.S. silver coins of the mid-1800s.",
      "Weight changes are marked on the coins: arrows beside the date (1853–1855 and 1873–1874) show a new weight. IN GOD WE TRUST was added above the eagle in 1866.",
    ],
    notes: [
      "Arrows at the date and the motto above the eagle identify the type; say so in the title.",
      "Carson City (CC) coins are scarcer.",
      "Check for cleaning, scratches and repairs, common on 19th century silver.",
    ],
  }),

  // ── Quarters ──────────────────────────────────────────────────────
  coin({
    id: "washington-quarter-silver",
    group: "Quarters",
    name: "Washington Quarter, 90% Silver",
    year: 1964,
    weight: 6.25,
    summary: "90% silver · 6.25 g · 1932–1964",
    tags: ["Washington Quarter", "Quarter", "Silver"],
    buyNow: 14,
    keywords: ["washington", "quarter", "silver"],
    intro: "A 90% silver Washington quarter, struck from 1932 to 1964.",
    specs: [
      SILVER_90,
      ["Silver content", "0.1808 troy oz"],
      ["Weight", "6.25 g"],
      ["Diameter", "24.3 mm, reeded edge"],
      ["Designer", "John Flanagan"],
      ["Mints", "Philadelphia (no mint mark), Denver (D), San Francisco (S); the mint mark is on the reverse, below the wreath"],
    ],
    history: [
      "The quarter was issued in 1932 for the 200th anniversary of George Washington's birth. It was meant to be a one-year design but replaced the Standing Liberty quarter for good.",
      "In 1965 silver was replaced with copper-nickel clad.",
    ],
    notes: [
      "1932-D and 1932-S are the key dates.",
      "Coins dated 1964 and earlier are 90% silver: the edge shows no copper stripe.",
      "Proofs were struck from 1936 to 1942 and 1950 to 1964.",
    ],
  }),
  coin({
    id: "state-quarter-proof",
    group: "Quarters",
    name: "Texas State Quarter Proof",
    year: 2004,
    mint: "S",
    weight: 5.67,
    summary: "Clad proof · 5.67 g · 1999–2008",
    tags: ["State Quarter", "Quarter", "Proof"],
    buyNow: 14,
    keywords: ["state", "quarter", "50 states", "proof", "dcam", "pcgs"],
    intro: "A proof 50 State quarter, struck at San Francisco for the U.S. Mint's collector proof sets (1999–2008).",
    specs: [
      CLAD,
      ["Weight", "5.67 g (silver proofs: 90% silver, 6.25 g)"],
      ["Diameter", "24.3 mm, reeded edge"],
      ["Front", "George Washington, by John Flanagan (modified by William Cousins)"],
      ["Mint", "San Francisco (S)"],
    ],
    history: [
      "From 1999 to 2008 the Mint issued five state designs a year, in the order the states joined the Union, and each state chose its own design. The program brought millions of new collectors to coins.",
      "It was followed by the D.C. and U.S. Territories quarters in 2009.",
    ],
    notes: [
      "Change the state in the title to match the coin.",
      "Clad proofs weigh 5.67 g; silver proofs from the silver proof sets weigh 6.25 g.",
      "Graded proofs carry a cameo grade; PR69 DCAM is the most common, PR70 brings a premium.",
    ],
  }),
  coin({
    id: "atb-quarter-proof",
    group: "Quarters",
    name: "Grand Canyon America the Beautiful Quarter Proof",
    year: 2010,
    mint: "S",
    weight: 5.67,
    summary: "Clad proof · 5.67 g · 2010–2021",
    tags: ["America the Beautiful", "Quarter", "Proof"],
    buyNow: 16,
    keywords: ["atb", "america the beautiful", "national park", "quarter", "proof"],
    intro: "A proof America the Beautiful quarter, from the series honoring a national park or site in each state and territory (2010–2021).",
    specs: [
      CLAD,
      ["Weight", "5.67 g (silver proofs weigh 6.25 g)"],
      ["Diameter", "24.3 mm, reeded edge"],
      ["Front", "George Washington, by John Flanagan"],
      ["Mint", "San Francisco (S)"],
    ],
    history: [
      "Fifty-six designs were issued, five a year, each honoring a national park or other national site in a state, the District of Columbia or a U.S. territory.",
      "In 2019 and 2020 the West Point Mint struck small numbers for circulation, the first quarters with a W mint mark.",
    ],
    notes: [
      "Change the site in the title to match the coin.",
      "W-mint circulation quarters from 2019 and 2020 bring a premium.",
      "Graded proofs carry a cameo grade; PR69 DCAM is the most common.",
    ],
  }),
  coin({
    id: "standing-liberty-quarter",
    group: "Quarters",
    name: "Standing Liberty Quarter",
    year: 1929,
    weight: 6.25,
    summary: "90% silver · 6.25 g · 1916–1930",
    tags: ["Standing Liberty", "Quarter", "Silver"],
    buyNow: 9,
    keywords: ["standing", "liberty", "slq", "quarter"],
    intro: "A Standing Liberty quarter, the 90% silver quarter struck from 1916 to 1930.",
    specs: [
      SILVER_90,
      ["Silver content", "0.1808 troy oz"],
      ["Weight", "6.25 g"],
      ["Diameter", "24.3 mm, reeded edge"],
      ["Designer", "Hermon A. MacNeil"],
      ["Mints", "Philadelphia (no mint mark), Denver (D), San Francisco (S); the mint mark is on the front, left of the date"],
    ],
    history: [
      "MacNeil's design shows Liberty stepping through a gateway with a shield and an olive branch. The first coins (Type 1, 1916–1917) show her with a bare breast; during 1917 she was covered in chain mail (Type 2).",
      "Dates wore off quickly, so from 1925 the date was recessed into the step.",
    ],
    notes: [
      "Coins before 1925 often have worn or missing dates; a full date matters.",
      "Full Head (FH) coins, with full detail on Liberty's helmet, sell for much more.",
      "Key dates include 1916, 1918/7-S, 1921 and 1923-S.",
    ],
  }),
  coin({
    id: "barber-quarter",
    group: "Quarters",
    name: "Barber Quarter",
    year: 1899,
    weight: 6.25,
    summary: "90% silver · 6.25 g · 1892–1916",
    tags: ["Barber", "Quarter", "Silver"],
    buyNow: 10,
    keywords: ["barber", "quarter", "liberty head"],
    intro: "A Barber quarter, the 90% silver quarter struck from 1892 to 1916.",
    specs: [
      SILVER_90,
      ["Silver content", "0.1808 troy oz"],
      ["Weight", "6.25 g"],
      ["Diameter", "24.3 mm, reeded edge"],
      ["Designer", "Charles E. Barber"],
      ["Mints", "Philadelphia (no mint mark), New Orleans (O), San Francisco (S), Denver (D, from 1906); the mint mark is on the reverse, below the eagle's tail"],
    ],
    history: [
      "Chief Engraver Charles E. Barber designed matching dimes, quarters and half dollars for 1892, with Liberty wearing a laurel wreath and a headband inscribed LIBERTY.",
      "The quarters circulated for decades, so most survive well worn.",
    ],
    notes: [
      "The word LIBERTY on the headband is the quick guide to grade: all letters readable usually means Fine or better.",
      "Key dates are 1896-S, 1901-S and 1913-S.",
      "Cleaned coins are common and worth less.",
    ],
  }),

  // ── Dimes ─────────────────────────────────────────────────────────
  coin({
    id: "mercury-dime",
    group: "Dimes",
    name: "Mercury Dime",
    year: 1942,
    weight: 2.5,
    summary: "90% silver · 2.5 g · 1916–1945",
    tags: ["Mercury Dime", "Mercury", "Dime", "Silver"],
    buyNow: 11,
    keywords: ["mercury", "winged liberty", "dime", "fb"],
    intro: "A Mercury dime (Winged Liberty Head), the 90% silver dime struck from 1916 to 1945.",
    specs: [
      SILVER_90,
      ["Silver content", "0.0723 troy oz"],
      ["Weight", "2.5 g"],
      ["Diameter", "17.9 mm, reeded edge"],
      ["Designer", "Adolph A. Weinman"],
      ["Mints", "Philadelphia (no mint mark), Denver (D), San Francisco (S); the mint mark is on the reverse, left of the fasces"],
    ],
    history: [
      "Weinman's Liberty wears a winged cap, a symbol of freedom of thought, which led the public to mistake her for the god Mercury. The reverse shows a fasces with an olive branch.",
      "It was replaced in 1946 by the Roosevelt dime.",
    ],
    notes: [
      "Full Bands (FB), with the bands across the fasces fully split, bring a premium.",
      "Key dates include 1916-D, 1921, 1921-D and the 1942/1 overdate.",
      "1940s dates are the most common.",
    ],
  }),
  coin({
    id: "roosevelt-dime-silver",
    group: "Dimes",
    name: "Roosevelt Dime, 90% Silver",
    year: 1964,
    weight: 2.5,
    summary: "90% silver · 2.5 g · 1946–1964",
    tags: ["Roosevelt Dime", "Roosevelt", "Dime", "Silver"],
    buyNow: 13,
    keywords: ["roosevelt", "dime", "silver", "fdr"],
    intro: "A 90% silver Roosevelt dime, struck from 1946 to 1964.",
    specs: [
      SILVER_90,
      ["Silver content", "0.0723 troy oz"],
      ["Weight", "2.5 g"],
      ["Diameter", "17.9 mm, reeded edge"],
      ["Designer", "John R. Sinnock"],
      ["Mints", "Philadelphia (no mint mark), Denver (D), San Francisco (S); the mint mark is on the reverse, left of the torch"],
    ],
    history: [
      "The dime was released in January 1946, on what would have been Franklin D. Roosevelt's 64th birthday, less than a year after his death. Roosevelt had founded the March of Dimes to fight polio.",
      "In 1965 the dime changed to copper-nickel clad.",
    ],
    notes: [
      "Dimes dated 1964 and earlier are 90% silver.",
      "Full Torch (FT) coins, with sharp horizontal bands on the torch, bring a premium.",
      "Proofs from 1950 to 1964 come from the Mint's proof sets.",
    ],
  }),

  // ── Nickels ───────────────────────────────────────────────────────
  coin({
    id: "jefferson-nickel-proof",
    group: "Nickels",
    name: "Jefferson Nickel Proof",
    year: 1980,
    mint: "S",
    weight: 5,
    summary: "Copper-nickel proof · 5 g · San Francisco",
    tags: ["Jefferson Nickel", "Nickel", "Proof"],
    buyNow: 7,
    keywords: ["jefferson", "nickel", "proof", "monticello", "westward journey", "dcam"],
    intro: "A proof Jefferson nickel, struck at San Francisco for the U.S. Mint's collector proof sets.",
    specs: [
      CU_NI,
      ["Weight", "5.0 g"],
      ["Diameter", "21.2 mm, plain edge"],
      ["Designer", "Felix Schlag (new front portrait by Jamie Franki from 2006)"],
      ["Mint", "San Francisco (S)"],
    ],
    history: [
      "Felix Schlag's design, with Jefferson's home Monticello on the reverse, replaced the Buffalo nickel in 1938.",
      "The 2004–2005 Westward Journey nickels marked the Lewis and Clark expedition with new designs (Peace Medal, Keelboat, American Bison and Ocean in View), and a forward-facing portrait of Jefferson followed in 2006.",
    ],
    notes: [
      "Graded proofs carry a cameo grade; PR69 DCAM is the most common.",
      "For 2004–2005 coins, name the reverse design (Peace Medal, Keelboat, Bison, Ocean in View) in the title.",
      "Haze and spots are common on coins from older proof sets.",
    ],
  }),
  coin({
    id: "jefferson-war-nickel",
    group: "Nickels",
    name: "Jefferson War Nickel, 35% Silver",
    year: 1943,
    mint: "P",
    weight: 5,
    summary: "35% silver · 5 g · 1942–1945",
    tags: ["War Nickel", "Jefferson Nickel", "Nickel", "Silver"],
    buyNow: 9,
    keywords: ["war nickel", "jefferson", "35%", "silver nickel"],
    intro: "A wartime silver Jefferson nickel, struck from 1942 to 1945 while nickel was needed for the war effort.",
    specs: [
      ["Composition", "56% copper, 35% silver, 9% manganese"],
      ["Silver content", "0.0563 troy oz"],
      ["Weight", "5.0 g"],
      ["Diameter", "21.2 mm, plain edge"],
      ["Designer", "Felix Schlag"],
      ["Mints", "Philadelphia (P), Denver (D), San Francisco (S); a large mint mark above Monticello's dome"],
    ],
    history: [
      "Nickel was a vital war metal, so from late 1942 the five-cent coin was struck in copper, silver and manganese.",
      "To tell the new coins apart, a large mint mark was placed above Monticello, and for the first time Philadelphia coins carried a P.",
    ],
    notes: [
      "The large mint mark above the dome identifies a silver war nickel.",
      "The 1943/2-P overdate is the key variety.",
      "The alloy tends to tone dark; bright original coins are worth more.",
    ],
  }),
  coin({
    id: "buffalo-nickel",
    group: "Nickels",
    name: "Buffalo Nickel",
    year: 1936,
    weight: 5,
    summary: "Copper-nickel · 5 g · 1913–1938",
    tags: ["Buffalo Nickel", "Buffalo", "Nickel"],
    buyNow: 11,
    keywords: ["buffalo", "indian head nickel", "bison", "nickel"],
    intro: "A Buffalo nickel (Indian Head nickel), struck from 1913 to 1938.",
    specs: [
      CU_NI,
      ["Weight", "5.0 g"],
      ["Diameter", "21.2 mm, plain edge"],
      ["Designer", "James Earle Fraser"],
      ["Mints", "Philadelphia (no mint mark), Denver (D), San Francisco (S); the mint mark is on the reverse, below FIVE CENTS"],
    ],
    history: [
      "Fraser's design pairs a Native American portrait with an American bison, said to be modeled on Black Diamond of the Central Park Zoo. It is one of the most admired U.S. coin designs.",
      "The date sits on a raised area and often wore away, leaving many dateless coins.",
    ],
    notes: [
      "A full, readable date is essential; dateless coins are worth little.",
      "Key dates and varieties include 1913-S Type 2, 1918/7-D, 1926-S and the 1937-D 3-Legged.",
      "A full horn on the bison is a sign of a sharp strike.",
    ],
  }),
  coin({
    id: "liberty-v-nickel",
    group: "Nickels",
    name: "Liberty Head V Nickel",
    year: 1900,
    weight: 5,
    summary: "Copper-nickel · 5 g · 1883–1912",
    tags: ["Liberty Nickel", "V Nickel", "Nickel"],
    buyNow: 11,
    keywords: ["liberty", "v nickel", "racketeer", "nickel"],
    intro: "A Liberty Head \"V\" nickel, struck from 1883 to 1912.",
    specs: [
      CU_NI,
      ["Weight", "5.0 g"],
      ["Diameter", "21.2 mm, plain edge"],
      ["Designer", "Charles E. Barber"],
      ["Mints", "Philadelphia (no mint mark); Denver (D) and San Francisco (S) in 1912 only, left of CENTS"],
    ],
    history: [
      "The first 1883 coins showed only the Roman numeral V, and some were gold-plated and passed as $5 gold pieces. The Mint soon added the word CENTS.",
      "Five 1913 Liberty nickels were struck unofficially and are among the most famous U.S. rarities.",
    ],
    notes: [
      "Key dates are 1885, 1886 and 1912-S.",
      "1883 No CENTS coins are common; gold-plated \"racketeer\" nickels are collected too.",
      "Wear shows first on the word LIBERTY on the coronet.",
    ],
  }),
  coin({
    id: "three-cent-nickel",
    group: "Nickels",
    name: "Three Cent Nickel",
    year: 1865,
    weight: 1.94,
    summary: "Copper-nickel · 1.94 g · 1865–1889",
    tags: ["Three Cent", "Nickel"],
    buyNow: 16,
    keywords: ["three cent", "3 cent", "3c", "nickel"],
    intro: "A three-cent nickel, struck from 1865 to 1889.",
    specs: [
      CU_NI,
      ["Weight", "1.94 g"],
      ["Diameter", "17.9 mm, plain edge"],
      ["Designer", "James B. Longacre"],
      ["Mint", "Philadelphia (no mint mark)"],
    ],
    history: [
      "Coin shortages during the Civil War led to the three-cent nickel, which replaced the three-cent paper notes and the tiny three-cent silver coin. The reverse shows the Roman numeral III in a wreath.",
      "It ended in 1889, by which time the five-cent nickel had taken its place.",
    ],
    notes: [
      "1865 to 1870 dates are the most common.",
      "Key dates include 1877 and 1878 (proof only), 1885 and 1887.",
      "Check for cleaning and pitting.",
    ],
  }),

  // ── Cents ─────────────────────────────────────────────────────────
  coin({
    id: "lincoln-wheat-cent",
    group: "Cents",
    name: "Lincoln Wheat Cent",
    year: 1944,
    weight: 3.11,
    summary: "Bronze · 3.11 g · 1909–1958",
    tags: ["Wheat Cent", "Lincoln Cent", "Cent", "Penny", "Copper"],
    buyNow: 12,
    keywords: ["lincoln", "wheat", "penny", "cent", "rd", "vdb"],
    intro: "A Lincoln Wheat cent, struck from 1909 to 1958.",
    specs: [
      BRONZE,
      ["Weight", "3.11 g (1943 steel cents: 2.70 g)"],
      ["Diameter", "19 mm, plain edge"],
      ["Designer", "Victor David Brenner"],
      ["Mints", "Philadelphia (no mint mark), Denver (D), San Francisco (S); the mint mark is below the date"],
    ],
    history: [
      "Issued for the 100th anniversary of Lincoln's birth, it was the first circulating U.S. coin to show a real person. Brenner's initials VDB on the reverse drew complaints and were removed during 1909.",
      "In 1943 cents were made of zinc-coated steel to save copper for the war.",
    ],
    notes: [
      "Graded cents carry a color: Red (RD), Red-Brown (RB) or Brown (BN); Red brings the most.",
      "Key dates include 1909-S VDB, 1914-D, 1922 No D, 1931-S and the 1955 Doubled Die.",
      "A copper-colored 1943 cent or a steel 1944 cent is a major error; check it with a magnet.",
    ],
  }),
  coin({
    id: "indian-head-cent",
    group: "Cents",
    name: "Indian Head Cent",
    year: 1907,
    weight: 3.11,
    summary: "Bronze · 3.11 g · 1859–1909",
    tags: ["Indian Head Cent", "Indian Cent", "Cent", "Penny", "Copper"],
    buyNow: 14,
    keywords: ["indian", "cent", "penny"],
    intro: "An Indian Head cent, struck from 1859 to 1909.",
    specs: [
      ["Composition", "Bronze (95% copper, 5% tin and zinc) from 1864; 88% copper, 12% nickel from 1859 to 1864"],
      ["Weight", "3.11 g (4.67 g for the copper-nickel coins)"],
      ["Diameter", "19 mm, plain edge"],
      ["Designer", "James B. Longacre"],
      ["Mints", "Philadelphia (no mint mark); San Francisco (S) in 1908 and 1909, below the wreath on the reverse"],
    ],
    history: [
      "Longacre's design shows Liberty wearing a Native American headdress. The first coins were thick copper-nickel; in 1864 the cent became thinner bronze.",
      "It was replaced by the Lincoln cent in 1909.",
    ],
    notes: [
      "A full LIBERTY on the headband is a sign of a higher grade.",
      "Key dates include 1869, 1871, 1872, 1877, 1908-S and 1909-S.",
      "Graded coins carry a color (RD, RB or BN), as for Lincoln cents.",
    ],
  }),
  coin({
    id: "large-cent",
    group: "Cents",
    name: "Braided Hair Large Cent",
    year: 1851,
    weight: 10.89,
    summary: "Copper · 10.89 g · 1793–1857",
    tags: ["Large Cent", "Cent", "Copper"],
    buyNow: 22,
    keywords: ["large cent", "braided hair", "coronet", "matron", "copper"],
    intro: "A U.S. large cent, the copper cent struck from 1793 to 1857.",
    specs: [
      ["Composition", "Copper"],
      ["Weight", "10.89 g"],
      ["Diameter", "About 27.5 mm, plain edge"],
      ["Designer", "Christian Gobrecht (Braided Hair type)"],
      ["Mint", "Philadelphia (no mint mark)"],
    ],
    history: [
      "Large cents were among the first coins of the U.S. Mint. Their types are Flowing Hair, Liberty Cap, Draped Bust, Classic Head, Coronet (Matron Head) and Braided Hair.",
      "Rising copper costs led to the smaller Flying Eagle cent in 1857. The 1–70 grading scale used today was first made for large cents.",
    ],
    notes: [
      "Change the type in the title if needed (Coronet, Classic Head, Draped Bust...).",
      "Corrosion, verdigris, holes and rim damage are common; mention any in the title.",
      "Original brown surfaces are preferred over cleaned coins.",
    ],
  }),
  coin({
    id: "two-cent-piece",
    group: "Cents",
    name: "Two Cent Piece",
    year: 1865,
    weight: 6.22,
    summary: "Bronze · 6.22 g · 1864–1873",
    tags: ["Two Cent", "Cent", "Copper"],
    buyNow: 12,
    keywords: ["two cent", "2 cent", "2c"],
    intro: "A two-cent piece, struck from 1864 to 1873.",
    specs: [
      BRONZE,
      ["Weight", "6.22 g"],
      ["Diameter", "23 mm, plain edge"],
      ["Designer", "James B. Longacre"],
      ["Mint", "Philadelphia (no mint mark)"],
    ],
    history: [
      "The two-cent piece was the first U.S. coin to carry the motto IN GOD WE TRUST, added during the Civil War.",
      "It was popular at first but lost its place to the three-cent nickel and ended in 1873.",
    ],
    notes: [
      "1864 and 1865 are the most common dates.",
      "The 1864 Small Motto and the 1872 are scarce; 1873 was struck only as a proof.",
      "On better coins the word WE on the motto ribbon is fully readable.",
    ],
  }),
  coin({
    id: "flying-eagle-cent",
    group: "Cents",
    name: "Flying Eagle Cent",
    year: 1857,
    weight: 4.67,
    summary: "Copper-nickel · 4.67 g · 1856–1858",
    tags: ["Flying Eagle", "Cent", "Penny"],
    buyNow: 14,
    keywords: ["flying eagle", "cent", "small cent"],
    intro: "A Flying Eagle cent, the first U.S. small cent, struck from 1856 to 1858.",
    specs: [
      ["Composition", "88% copper, 12% nickel"],
      ["Weight", "4.67 g"],
      ["Diameter", "19 mm, plain edge"],
      ["Designer", "James B. Longacre"],
      ["Mint", "Philadelphia (no mint mark)"],
    ],
    history: [
      "It replaced the large cent in 1857, and crowds lined up at the Mint to trade old coins for the new ones. The eagle was adapted from the Gobrecht dollar.",
      "The hard alloy was difficult to strike, and the design was replaced by the Indian Head cent in 1859.",
    ],
    notes: [
      "The 1856, struck in small numbers as a pattern, is the key date.",
      "1858 coins come with Large or Small Letters.",
      "Weak strikes on the eagle's tail and wing are common.",
    ],
  }),

  // ── Commemoratives ────────────────────────────────────────────────
  coin({
    id: "washington-half-1982",
    group: "Commemoratives",
    name: "George Washington Half Dollar Proof",
    year: 1982,
    mint: "S",
    weight: 12.5,
    summary: "90% silver proof · 12.5 g · 1982",
    tags: ["Commemorative", "Half Dollar", "Proof", "Silver"],
    buyNow: 15,
    keywords: ["washington", "commemorative", "1982", "half", "mount vernon"],
    intro: "A 1982 George Washington commemorative half dollar, the first U.S. commemorative coin since 1954.",
    specs: [
      SILVER_90,
      ["Silver content", "0.3617 troy oz"],
      ["Weight", "12.5 g"],
      ["Diameter", "30.6 mm, reeded edge"],
      ["Designers", "Elizabeth Jones (front), Matthew Peloso (reverse)"],
      ["Mints", "San Francisco (S, proof), Denver (D, uncirculated)"],
    ],
    history: [
      "Struck for the 250th anniversary of George Washington's birth, it revived the U.S. commemorative coin program after almost thirty years. The front shows Washington on horseback; the reverse shows the east front of Mount Vernon.",
    ],
    notes: [
      "Proofs came in a U.S. Mint box with a certificate; uncirculated coins in a soft pack. Original packaging adds value.",
      "Graded proofs carry a cameo grade such as Deep Cameo (DCAM).",
    ],
  }),
  coin({
    id: "statue-of-liberty-dollar-1986",
    group: "Commemoratives",
    name: "Statue of Liberty Silver Dollar Proof",
    year: 1986,
    mint: "S",
    weight: 26.73,
    summary: "90% silver proof · 26.73 g · 1986",
    tags: ["Commemorative", "Silver Dollar", "Proof", "Silver"],
    buyNow: 28,
    keywords: ["statue of liberty", "ellis island", "commemorative", "1986", "dollar"],
    intro: "A 1986 Statue of Liberty–Ellis Island commemorative silver dollar.",
    specs: [
      SILVER_90,
      ["Silver content", "0.7734 troy oz"],
      ["Weight", "26.73 g"],
      ["Diameter", "38.1 mm, reeded edge"],
      ["Designers", "John Mercanti (front), Matthew Peloso (reverse)"],
      ["Mints", "San Francisco (S, proof), Philadelphia (P, uncirculated)"],
    ],
    history: [
      "Issued for the centennial of the Statue of Liberty, the coin shows the statue with the Ellis Island immigration station on the front and Liberty's torch on the reverse.",
      "Surcharges on each coin helped pay for the restoration of the statue and Ellis Island.",
    ],
    notes: [
      "Proofs and uncirculated coins came in U.S. Mint boxes with a certificate; original packaging adds value.",
      "Graded proofs carry a cameo grade such as Deep Cameo (DCAM).",
    ],
  }),

  // ── Ancient ───────────────────────────────────────────────────────
  coin({
    id: "roman-bronze-constantius",
    group: "Ancient",
    name: "Constantius II Roman Imperial Bronze",
    title: "Constantius II Roman Imperial Bronze (A.D. 337–361)",
    year: 337,
    weight: 2.5,
    summary: "Bronze · about 2–5 g · A.D. 337–361",
    country: "",
    tags: ["Ancient", "Roman", "Bronze"],
    start: 6,
    buyNow: 7,
    keywords: ["roman", "ancient", "constantius", "constantine", "bronze", "fel temp"],
    intro: "A Roman Imperial bronze coin of Emperor Constantius II, who reigned from A.D. 337 to 361.",
    specs: [
      ["Composition", "Bronze (copper alloy, sometimes with a trace of silver)"],
      ["Weight", "About 2–5 g, depending on the size"],
      ["Diameter", "About 15–23 mm"],
      ["Ruler", "Constantius II, son of Constantine the Great"],
      ["Mints", "Struck across the empire; the mint mark is in the exergue, below the reverse design"],
    ],
    history: [
      "Constantius II, a son of Constantine the Great, ruled the eastern half of the Roman Empire from 337 and the whole empire from 353.",
      "Bronze coins of his reign were struck in huge numbers. The common FEL TEMP REPARATIO type (\"happy times restored\") shows a Roman soldier spearing a fallen horseman.",
    ],
    notes: [
      "Weight and size vary: weigh this coin and update the weight. The year field holds 337, the start of his reign.",
      "The mint mark in the exergue (for example SMANT for Antioch) shows where it was struck.",
      "Ancient coins are often uncleaned or patinated; a smooth, even patina is desirable.",
    ],
  }),
]

const normal = (value: string) => value.trim().toLowerCase()

/** The tag that fits a template best: its hints in order, by name or as part of a name ("" when none fits) */
export function matchTag(template: CoinTemplate, tags: { id: number; name: string }[]) {
  for (const hint of template.tags.map(normal)) {
    const match = tags.find((t) => normal(t.name) === hint) ?? tags.find((t) => normal(t.name).includes(hint))
    if (match) return String(match.id)
  }
  return ""
}

export const matchCountry = (template: CoinTemplate, countries: { id: number; name: string }[]) =>
  String(countries.find((c) => template.country && normal(c.name) === normal(template.country))?.id ?? "")

/** Templates whose name, summary, group or keywords hold every word typed */
export function searchTemplates(text: string) {
  const words = normal(text).split(/\s+/).filter(Boolean)
  return COIN_TEMPLATES.filter((t) => {
    const all = normal([t.name, t.title, t.summary, t.group, ...t.keywords].join(" "))
    return words.every((w) => all.includes(w))
  })
}
