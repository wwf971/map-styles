// The words of block maps (doc/map-styles-language.md): every text the editor, the render and the
// store show goes through mapBlockWord, in English as written here. Block maps know no language of
// their own: a package showing them in another sets the function (mapBlockWordSet), and a function
// reading an observable language makes what is drawn follow it (an observer, a computed value).
//
//   mapBlockWord('Undo')                                   'Undo', or what the function set makes of it
//   mapBlockWord('{count} blocks', { count: 3 })          a value put in by its name

export type MapBlockWordGet = (text: string, valueByName?: Record<string, string | number>) => string

export function mapBlockWordFill(text: string, valueByName?: Record<string, string | number>) {
  if (!valueByName) return text
  return text.replace(/\{(\w+)\}/g, (whole, name) => (name in valueByName ? String(valueByName[name]) : whole))
}

let wordGet: MapBlockWordGet = mapBlockWordFill

export function mapBlockWord(text: string, valueByName?: Record<string, string | number>) {
  return wordGet(text, valueByName)
}

export function mapBlockWordSet(wordGetNext: MapBlockWordGet | null) {
  wordGet = wordGetNext ?? mapBlockWordFill
}
