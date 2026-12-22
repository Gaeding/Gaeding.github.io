// Auslosung und persönliche Links. Kennt weder Oberfläche noch Netzwerk.
const Wichteln = (() => {
  const MIN = 3, MAX_NAME = 40;
  const ABC = 'abcdefghijklmnopqrstuvwxyz234567';

  // Gleichverteilte Zufallszahl 0..n-1 ohne Modulo-Verzerrung
  function zufall(n) {
    const a = new Uint32Array(1), grenze = Math.floor(2 ** 32 / n) * n;
    do crypto.getRandomValues(a); while (a[0] >= grenze);
    return a[0] % n;
  }
  function mische(liste) {
    const a = [...liste];
    for (let i = a.length - 1; i > 0; i--) { const j = zufall(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Eine Runde: jeder bekommt genau eine neue Person, niemand wird doppelt vergeben.
  function runde(n, erlaubt) {
    const alle = [...Array(n).keys()];
    for (let v = 0; v < 200; v++) {
      const p = mische(alle);
      if (p.every((an, von) => erlaubt(von, an))) return p;
    }
    // Sind kaum noch Paare frei, gezielt suchen. Ein Ergebnis gibt es immer,
    // weil jeder gleich viele freie Partner hat (Heiratssatz).
    const vonFuer = Array(n).fill(-1);
    const setze = (von, gesehen) => {
      for (const an of mische(alle)) {
        if (!erlaubt(von, an) || gesehen.has(an)) continue;
        gesehen.add(an);
        if (vonFuer[an] < 0 || setze(vonFuer[an], gesehen)) { vonFuer[an] = von; return true; }
      }
      return false;
    };
    for (const von of mische(alle)) if (!setze(von, new Set())) throw new Error('Keine Auslosung möglich');
    const p = Array(n);
    vonFuer.forEach((von, an) => { p[von] = an; });
    return p;
  }

  // Jeder beschenkt `anzahl` verschiedene Personen und wird von `anzahl` Personen beschenkt.
  function losen(namen, anzahl) {
    const n = namen.length;
    if (n < MIN) throw new RangeError(`Mindestens ${MIN} Personen nötig`);
    if (!Number.isInteger(anzahl) || anzahl < 1 || anzahl > n - 1) throw new RangeError('Ungültige Anzahl');
    const ziele = namen.map(() => new Set());
    for (let r = 0; r < anzahl; r++) {
      runde(n, (von, an) => von !== an && !ziele[von].has(an)).forEach((an, von) => ziele[von].add(an));
    }
    return namen.map((von, i) => ({ von, an: mische([...ziele[i]]).map(j => namen[j]) }));
  }

  const pruefsumme = b => b.reduce((s, x) => (s * 31 + x) % 65521, 7);

  // Los <-> Code aus Kleinbuchstaben und Ziffern. Der Code verdeckt die Namen nur, er verschlüsselt sie nicht.
  function packen({ von, an }) {
    const text = new TextEncoder().encode([von, ...an].join('\n')), s = pruefsumme(text);
    let bits = 0, wert = 0, aus = 'w';
    for (const b of [s >> 8, s & 255, ...text]) {
      wert = (wert << 8) | b; bits += 8;
      while (bits >= 5) { bits -= 5; aus += ABC[(wert >> bits) & 31]; }
      wert &= (1 << bits) - 1;
    }
    return bits ? aus + ABC[(wert << (5 - bits)) & 31] : aus;
  }
  function auspacken(code) {
    if (!/^w[a-z2-7]{6,}$/.test(code)) return null;
    let bits = 0, wert = 0; const b = [];
    for (const c of code.slice(1)) {
      wert = (wert << 5) | ABC.indexOf(c); bits += 5;
      if (bits >= 8) { bits -= 8; b.push(wert >> bits); wert &= (1 << bits) - 1; }
    }
    const text = b.slice(2);
    if (pruefsumme(text) !== b[0] * 256 + b[1]) return null;
    const [von, ...an] = new TextDecoder().decode(new Uint8Array(text)).split('\n');
    return von && an.length ? { von, an } : null;
  }

  // Eingabe (auch eingefügte Listen) in neue, eindeutige Namen zerlegen
  function neueNamen(eingabe, vorhanden) {
    const da = new Set(vorhanden.map(n => n.toLocaleLowerCase('de'))), neu = [], doppelt = [];
    for (const roh of eingabe.split(/[\n,;]+/)) {
      const name = [...roh.replace(/\s+/g, ' ').trim()].slice(0, MAX_NAME).join('').trim(), k = name.toLocaleLowerCase('de');
      if (!name) continue;
      if (da.has(k)) doppelt.push(name); else { da.add(k); neu.push(name); }
    }
    return { neu, doppelt };
  }
  return { MIN, MAX_NAME, losen, packen, auspacken, neueNamen };
})();
if (typeof module !== 'undefined') module.exports = Wichteln;
