const list = "one two three four five six seven eight nine ten eleven twelve";
const lista = "uno dos tres cuatro cinco seis siete ocho nueve diez once doce";
const NUMBERS = new Map([...list.split(" "), ...lista.split(" ")].map((word, i) => [word, (i % 12) + 1]));
for (const word of ["a", "an", "un", "una"]) NUMBERS.set(word, 1);

/** What follows a word that is not the whole amount, or not one at all: "one or two chillies", "a little oil", "five spice powder". */
const NOT_ALONE =
  /^(?:little|bit|few|lot|touch|good|generous|poco|poca|poquito|and|or|to|y|o|hundred|cientos|half|third|quarter|cuarto|tercio|spice|bean|cheese|seed|grain)s?(?!\p{L})/iu;

/** Writes a number at the start in digits, as people say it aloud: "three cloves" → "3 cloves", "half a lemon" → "1/2 lemon". */
export const spellNumber = (text: string): string => {
  const line = text.replace(/^(?:a couple of|a couple|un par de) /i, "two ").replace(/^(?:half an?|half|medi[oa]) (?!(?:and|y) )/i, "1/2 ");
  const [found = "", word, next] = /^(\p{L}+) (?=(\p{L}.*))/u.exec(line) ?? [];
  const number = word && NUMBERS.get(word.toLowerCase());
  return number && !NOT_ALONE.test(next) ? `${number} ${line.slice(found.length)}` : line;
};
