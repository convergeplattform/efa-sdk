// Flat ESLint-Config Backend (lean baseline, wie Kernel/chat/ai). Läuft mit
// TypeScript 6.0.x (typescript-eslint unterstützt TS < 6.1.0; TS 7.0 noch nicht),
// deshalb ist `typescript: 6.0.3` in package.json exakt gepinnt.
// Prinzip: echte-Bug-Regeln bleiben `error`, Stil-/Rausch-Regeln stehen auf `warn`
// (Warnungen brechen den CI-Gate NICHT — `npm run lint` failt nur bei Errors).
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // TypeScript prüft undefinierte Namen selbst → base-Regel würde Node-Globals fälschlich flaggen.
      'no-undef': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      // require() ist im commonjs-Backend ein bewusstes Muster (Lazy-/Conditional-Loads,
      // z. B. die Dev-Routen in src/index.ts) → Hinweis statt Fehler.
      '@typescript-eslint/no-require-imports': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // ── Datums-/Zeit-Anzeige (plattformweite Vorgabe) ─────────────────────────
    // Datum `DD.MM.YYYY`, Zeit `HH:MM` (24 h) — siehe
    // `app-development-specs/DESIGN_SYSTEM.md` → „Datum & Uhrzeit".
    // Die `toLocale*`-APIs sind der Grund, warum vorher drei Schreibweisen
    // nebeneinander standen: `de-DE` ohne Options-Objekt formatiert einstellig
    // („1.9.2026"), `dateStyle:'short'` kürzt das Jahr („01.09.26"), und ganz ohne
    // Locale-Argument entscheidet die Browser-Sprache („9/1/2026").
    // Zahl-Formatierung mit explizitem Locale (`n.toLocaleString('de-DE')`) bleibt
    // erlaubt — geprüft werden nur die Date-only-APIs, der locale-lose Aufruf und
    // der Direktaufruf auf `new Date(...)`.
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='toLocaleDateString']",
          message:
            'Datum im Backend über Intl.DateTimeFormat mit expliziten 2-digit-Optionen und timeZone ausgeben — toLocaleDateString liefert „1.9.2026" statt „01.09.2026".',
        },
        {
          selector: "CallExpression[callee.property.name='toLocaleTimeString']",
          message: 'Uhrzeit im Backend über Intl.DateTimeFormat mit expliziten 2-digit-Optionen und timeZone ausgeben.',
        },
        {
          selector: "CallExpression[callee.property.name='toLocaleString'][arguments.length=0]",
          message:
            'toLocaleString() ohne Locale folgt der Laufzeit-Sprache (→ „9/1/2026"). Datum/Zeit über Intl.DateTimeFormat mit expliziten 2-digit-Optionen, Zahlen mit explizitem Locale formatieren.',
        },
        {
          selector:
            "CallExpression[callee.property.name='toLocaleString'][callee.object.type='NewExpression'][callee.object.callee.name='Date']",
          message: 'Datum/Zeit im Backend über Intl.DateTimeFormat mit expliziten 2-digit-Optionen und timeZone ausgeben.',
        },
      ],
    },
  },
);
