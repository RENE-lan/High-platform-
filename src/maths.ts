// The phone has no typesetter for equations, so $\frac{1}{2}x^{2}$ is written with ordinary signs: (1/2)x².
const UP: Record<string, string> = { 0: '\u2070', 1: '\u00b9', 2: '\u00b2', 3: '\u00b3', 4: '\u2074', 5: '\u2075', 6: '\u2076', 7: '\u2077', 8: '\u2078', 9: '\u2079', '+': '\u207a', '-': '\u207b', n: '\u207f' }
const DOWN: Record<string, string> = { 0: '\u2080', 1: '\u2081', 2: '\u2082', 3: '\u2083', 4: '\u2084', 5: '\u2085', 6: '\u2086', 7: '\u2087', 8: '\u2088', 9: '\u2089' }
const SIGN: Record<string, string> = { times: '\u00d7', cdot: '\u00b7', div: '\u00f7', pm: '\u00b1', le: '\u2264', leq: '\u2264', ge: '\u2265', geq: '\u2265', ne: '\u2260', neq: '\u2260', approx: '\u2248', pi: '\u03c0', theta: '\u03b8', alpha: '\u03b1', beta: '\u03b2', Delta: '\u0394', degree: '\u00b0', circ: '\u00b0', infty: '\u221e', to: '\u2192', rightarrow: '\u2192', angle: '\u2220', sum: '\u03a3', quad: ' ', left: '', right: '' }
const all = (s: string, map: Record<string, string>) => [...s].every((c) => map[c]) ? [...s].map((c) => map[c]).join('') : ''
const short = (s: string) => /^[\w.\u00b2\u00b3]*$/.test(s) ? s : `(${s})`
function plain(tex: string) {
  let t = tex, before = ''
  while (t !== before) {  // the innermost brackets first
    before = t
    t = t.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, a: string, b: string) => `${short(a)}/${short(b)}`).replace(/\\sqrt\s*\{([^{}]*)\}/g, (_, a: string) => `\u221a${short(a)}`)
      .replace(/\^\s*(?:\{([^{}]*)\}|(\w))/g, (_, a?: string, b?: string) => { const v = a ?? b ?? ''; return all(v, UP) || `^${short(v)}` }).replace(/_\s*(?:\{([^{}]*)\}|(\w))/g, (_, a?: string, b?: string) => { const v = a ?? b ?? ''; return all(v, DOWN) || `_${short(v)}` })
      .replace(/\\(?:text|mathrm)\s*\{([^{}]*)\}/g, '$1')
  }
  return t.replace(/\\([A-Za-z]+)\s*/g, (_, w: string) => SIGN[w] ?? w).replace(/[{}]/g, '').replace(/\\[,;! ]/g, ' ')
}
/** The same rule as on the platform: "$5 and $10" is money, not an equation. */
export const maths = (text: string) => text.replace(/\$(?!\s)([^$\n]{1,400}?\S|\S)\$(?!\d)/g, (_, tex: string) => plain(tex))
