// Génère data/ciqual.json à partir de la table officielle CIQUAL (ANSES), format XML.
//
// Usage :
//   npm run ciqual                      → télécharge le fichier officiel (ou sa copie Web Archive)
//   npm run ciqual -- chemin/vers.zip   → utilise un fichier déjà téléchargé
//
// Licence des données : Licence Ouverte / Etalab (réutilisation libre avec mention de la source).
//
// Règles de conversion (pour 100 g) :
//   - « - » (valeur manquante) : 0 pour les macros
//   - « traces » et « < x » : 0 (quantité négligeable)
//   - « 12,5 » : virgule décimale
//   - kcal manquantes mais protéines, glucides et lipides connus : kcal ESTIMÉES avec les
//     coefficients du règlement UE 1169/2011 (4 × protéines + 4 × glucides + 9 × lipides
//     + 2 × fibres + 7 × alcool + 2,4 × polyols + 3 × acides organiques), signalées par
//     la colonne « estime » = 1 ; sinon l'aliment est écarté
// Constituants retenus :
//   328   Energie, Règlement UE N° 1169/2011 (kcal/100 g)
//   25000 Protéines, N x facteur de Jones (g/100 g)
//   31000 Glucides (g/100 g)
//   40000 Lipides (g/100 g)
//   34100 Fibres, 60000 Alcool, 34000 Polyols, 65000 Acides organiques (pour l'estimation)

import { writeFileSync, readFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'

const VERSION = '2020_07_07'
const OFFICIAL_URL = `https://ciqual.anses.fr/cms/sites/default/files/inline-files/XML_${VERSION}.zip`
// Copie de ce même fichier par Web Archive (le site de l'ANSES est parfois en maintenance)
const ARCHIVE_URL = `https://web.archive.org/web/20260223153123id_/${OFFICIAL_URL}`
const OUTPUT = new URL('./ciqual.json', import.meta.url)

const CONST = {
  kcal: '328',
  protein: '25000',
  carbs: '31000',
  fat: '40000',
  fibre: '34100',
  alcohol: '60000',
  polyols: '34000',
  organicAcids: '65000',
}
// Coefficients du règlement UE 1169/2011 (kcal par g)
const FACTORS = { protein: 4, carbs: 4, fat: 9, fibre: 2, alcohol: 7, polyols: 2.4, organicAcids: 3 }
const EXCLUDED_GROUPS = new Set(['11']) // aliments infantiles

// ---------- Récupération ----------

async function download(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'ponos-build-ciqual' } })
  const buf = Buffer.from(await res.arrayBuffer())
  if (!res.ok || buf.readUInt32LE(0) !== 0x04034b50) throw new Error(`${url} → HTTP ${res.status}, pas un fichier zip`)
  return buf
}

async function getZip() {
  const local = process.argv[2]
  if (local) {
    console.log(`Fichier local : ${local}`)
    return { buf: readFileSync(local), source: local }
  }
  for (const url of [OFFICIAL_URL, ARCHIVE_URL]) {
    try {
      console.log(`Téléchargement : ${url}`)
      return { buf: await download(url), source: url }
    } catch (e) {
      console.warn(`  échec : ${e.message}`)
    }
  }
  throw new Error('Impossible de récupérer la table CIQUAL. Télécharge le zip XML à la main et passe son chemin en argument.')
}

// ---------- Lecture du zip (sans dépendance) ----------

function readZip(buf) {
  // fin du répertoire central
  let eocd = buf.length - 22
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--
  if (eocd < 0) throw new Error('zip invalide')
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const files = new Map()
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10)
    const compSize = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const localOffset = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen)
    const lNameLen = buf.readUInt16LE(localOffset + 26)
    const lExtraLen = buf.readUInt16LE(localOffset + 28)
    const start = localOffset + 30 + lNameLen + lExtraLen
    const data = buf.subarray(start, start + compSize)
    files.set(name.split('/').pop(), () => (method === 0 ? data : inflateRawSync(data)))
    p += 46 + nameLen + extraLen + commentLen
  }
  return files
}

const decode = (bytes) => new TextDecoder('windows-1252').decode(bytes)

function records(xml, tag) {
  const re = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g')
  const out = []
  for (const m of xml.matchAll(re)) {
    const rec = {}
    for (const f of m[1].matchAll(/<(\w+)>([\s\S]*?)<\/\1>/g)) rec[f[1].toLowerCase()] = f[2].trim()
    out.push(rec)
  }
  return out
}

function parseValue(raw) {
  if (raw === undefined || raw === '-' || raw === '') return null
  if (raw === 'traces' || raw.startsWith('<')) return 0
  const n = Number(raw.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const round1 = (x) => Math.round(x * 10) / 10

// ---------- Programme principal ----------

const { buf, source } = await getZip()
const files = readZip(buf)
// « alim_2020_07_07.xml » mais pas « alim_grp_2020_07_07.xml »
const file = (prefix) => {
  const f = [...files.keys()].find((k) => new RegExp(`^${prefix}\\d.*\\.xml$`).test(k))
  if (!f) throw new Error(`fichier ${prefix}*.xml absent du zip`)
  return decode(files.get(f)())
}

// Vérifie que les codes de constituants ont bien le sens attendu
const consts = new Map(records(file('const_'), 'CONST').map((c) => [c.const_code, c.const_nom_fr]))
const expected = {
  kcal: /^Energie, Règlement UE N° 1169\/2011 \(kcal\/100 g\)/,
  protein: /^Protéines, N x facteur de Jones/,
  carbs: /^Glucides \(g\/100 g\)/,
  fat: /^Lipides \(g\/100 g\)/,
  fibre: /^Fibres alimentaires/,
  alcohol: /^Alcool/,
  polyols: /^Polyols totaux/,
  organicAcids: /^Acides organiques/,
}
for (const [k, code] of Object.entries(CONST)) {
  if (!expected[k].test(consts.get(code) ?? '')) throw new Error(`constituant ${code} inattendu : « ${consts.get(code)} »`)
}

const wanted = new Set(Object.values(CONST))
const values = new Map() // alim_code → { const_code: valeur }
for (const c of records(file('compo_'), 'COMPO')) {
  if (!wanted.has(c.const_code)) continue
  const v = values.get(c.alim_code) ?? {}
  v[c.const_code] = parseValue(c.teneur)
  values.set(c.alim_code, v)
}

/** kcal estimées (règlement UE) si protéines, glucides et lipides sont connus ; sinon null. */
function estimateKcal(v) {
  if ([CONST.protein, CONST.carbs, CONST.fat].some((c) => v[c] === null || v[c] === undefined)) return null
  return Object.entries(FACTORS).reduce((sum, [k, f]) => sum + f * (v[CONST[k]] ?? 0), 0)
}

// Contrôle de l'estimation sur les aliments dont les kcal officielles sont connues
const errors = []
for (const v of values.values()) {
  const est = estimateKcal(v)
  if (v[CONST.kcal] > 0 && est !== null) errors.push(Math.abs(est - v[CONST.kcal]))
}
errors.sort((x, y) => x - y)
console.log(`Contrôle de l'estimation sur ${errors.length} aliments : écart médian ${round1(errors[errors.length >> 1])} kcal, 95e centile ${round1(errors[Math.floor(errors.length * 0.95)])} kcal`)

const foods = []
let skipped = 0
let estimated = 0
for (const a of records(file('alim_'), 'ALIM')) {
  if (EXCLUDED_GROUPS.has(a.alim_grp_code)) continue
  const v = values.get(a.alim_code) ?? {}
  let kcal = v[CONST.kcal]
  let isEstimate = 0
  if (kcal === null || kcal === undefined) {
    kcal = estimateKcal(v)
    if (kcal === null) {
      skipped++
      continue
    }
    isEstimate = 1
    estimated++
  }
  foods.push([
    a.alim_code,
    a.alim_nom_fr.replace(/\s+/g, ' '),
    round1(kcal),
    round1(v[CONST.protein] ?? 0),
    round1(v[CONST.carbs] ?? 0),
    round1(v[CONST.fat] ?? 0),
    a.alim_grp_code,
    isEstimate,
  ])
}
foods.sort((x, y) => x[1].localeCompare(y[1], 'fr'))

const groups = Object.fromEntries(
  records(file('alim_grp_'), 'ALIM_GRP')
    .filter((g) => !EXCLUDED_GROUPS.has(g.alim_grp_code))
    .map((g) => [g.alim_grp_code, g.alim_grp_nom_fr]),
)

const output = {
  meta: {
    source: 'Table de composition nutritionnelle des aliments Ciqual, ANSES',
    version: VERSION,
    url: OFFICIAL_URL,
    downloadedFrom: source.startsWith('http') ? source : 'fichier local',
    licence: 'Licence Ouverte / Etalab',
    columns: ['code', 'nom', 'kcal', 'proteines', 'glucides', 'lipides', 'groupe', 'estime'],
    estimate: '4 × protéines + 4 × glucides + 9 × lipides + 2 × fibres + 7 × alcool + 2,4 × polyols + 3 × acides organiques (règlement UE 1169/2011)',
    unit: 'pour 100 g',
  },
  groups,
  foods,
}
writeFileSync(OUTPUT, JSON.stringify(output).replace(/\],\[/g, '],\n['))
console.log(`${foods.length} aliments écrits dans data/ciqual.json (dont ${estimated} aux kcal estimées ; ${skipped} écartés, données insuffisantes)`)
