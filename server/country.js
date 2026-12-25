// The one country a film counts for on the countries slide. Its language decides, not where it was filmed.

// TMDB's original_language, then the countries where it is a main language. The first is the language's best-known
// film country. "cn" is TMDB's own code for Cantonese. French is always France, as the project's owner said.
const LANGUAGES = `
en US GB CA AU NZ IE ZA NG GH KE UG JM TT BS BB BZ GY SG IN PH PK
es ES MX AR CO CL PE VE CU UY PY BO EC GT HN SV NI CR PA DO PR GQ
pt BR PT AO MZ CV GW ST TL
zh CN TW HK SG MO
cn HK CN MO
ar EG SA LB JO PS SY IQ MA DZ TN AE QA KW BH OM YE LY SD MR
de DE AT CH LI LU
nl NL BE SR
ru RU BY KZ KG
ko KR KP
fa IR AF TJ
bn IN BD
ta IN LK SG
ur PK IN
pa IN PK
sw TZ KE UG
ms MY BN SG
ro RO MD
el GR CY
sr RS BA ME
hr HR BA
sq AL XK
ha NG NE
qu PE BO
ca ES AD
ps AF PK
fr FR
ja JP
it IT
da DK
sv SE
no NO
nb NO
nn NO
fi FI
is IS
pl PL
cs CZ
sk SK
hu HU
bg BG
sl SI
bs BA
mk MK
uk UA
et EE
lv LV
lt LT
tr TR
he IL
hi IN
te IN
ml IN
kn IN
mr IN
th TH
vi VN
id ID
tl PH
ka GE
hy AM
az AZ
kk KZ
ky KG
tg TJ
tk TM
uz UZ
mn MN
km KH
lo LA
my MM
ne NP
si LK
dz BT
bo CN
am ET
so SO
wo SN
yo NG
ig NG
zu ZA
xh ZA
af ZA
rw RW
ln CD
mg MG
ny MW
sn ZW
st LS ZA
tn BW ZA
ga IE
cy GB
gd GB
eu ES
gl ES
lb LU
mt MT
mi NZ
sm WS
to TO
gn PY
ay BO
kl GL
fo FO
`

const COUNTRIES = new Map(LANGUAGES.trim().split('\n').map((line) => {
  const [language, ...countries] = line.split(' ')
  return [language, countries]
}))

/** Every country a film can count for, so these are all the flags that are needed. */
export const ALL_COUNTRIES = [...new Set([...COUNTRIES.values()].flat())].sort()

/**
 * The two-letter country code of TMDB's movie/{id}, or null without a language that is known here. Among the
 * countries where its language is a main one: the first of TMDB's origin_country, else of its
 * production_countries, else the language's best-known film country.
 */
export function countryOf(movie) {
  const spoken = COUNTRIES.get(movie.original_language)
  if (!spoken) return null
  const spokenIn = (code) => spoken.includes(code)
  const made = (movie.production_countries ?? []).map((country) => country.iso_3166_1)
  return (movie.origin_country ?? []).find(spokenIn) ?? made.find(spokenIn) ?? spoken[0]
}
