// The words of icon maps (doc/map-styles-language.md): every text the components of comp-mdx/icon-map
// show goes through iconMapWord, in English as written here. Like block maps, icon maps know no
// language of their own: a package showing them in another sets the function (iconMapWordSet).
//
//   iconMapWord('Gallery')                         'Gallery', or what the function set makes of it
//   iconMapWord('{count} items', { count })

export type IconMapWordGet = (text: string, valueByName?: Record<string, string | number>) => string

export function iconMapWordFill(text: string, valueByName?: Record<string, string | number>) {
  if (!valueByName) return text
  return text.replace(/\{(\w+)\}/g, (whole, name) => (name in valueByName ? String(valueByName[name]) : whole))
}

let wordGet: IconMapWordGet = iconMapWordFill

export function iconMapWord(text: string, valueByName?: Record<string, string | number>) {
  return wordGet(text, valueByName)
}

export function iconMapWordSet(wordGetNext: IconMapWordGet | null) {
  wordGet = wordGetNext ?? iconMapWordFill
}
