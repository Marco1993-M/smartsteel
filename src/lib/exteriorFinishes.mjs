// Presentation tints, independent of wall build-up and pricing.
export const exteriorFinishes = {
  horizontal: ["Horizontal cladding", "#fffdf7"],
  vertical: ["Vertical cladding", "#dedbd3"],
  seam: ["Standing seam", "#646969"],
  plaster: ["Plaster", "#f3f0e7"],
  timber: ["Timber", "#be956d"],
  stone: ["Natural stone", "#aba69c"]
}
export const finishKey = value => Object.hasOwn(exteriorFinishes,value) ? value : "horizontal"
