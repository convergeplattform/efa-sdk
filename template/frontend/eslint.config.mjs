// Flat ESLint-Config Frontend (lean baseline, React-aware, wie Kernel/chat/ai).
// Läuft mit TypeScript 6.0.x (typescript-eslint unterstützt TS < 6.1.0; TS 7.0
// noch nicht), deshalb ist `typescript: 6.0.3` in package.json exakt gepinnt.
// Prinzip: echte-Bug-Regeln bleiben `error`, Stil-/Rausch-Regeln stehen auf `warn`
// (Warnungen brechen den CI-Gate NICHT — `npm run lint` failt nur bei Errors).
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks },
    rules: {
      // TypeScript prüft undefinierte Namen selbst → base-Regel würde Browser-Globals fälschlich flaggen.
      'no-undef': 'off',
      // React-Hooks: Regelverstöße sind echte Bugs (error), fehlende Deps nur Hinweis (warn).
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      // Leeres Interface, das nur einen Supertype erweitert, ist ein gängiges Muster (Props-Aliase).
      '@typescript-eslint/no-empty-object-type': 'warn',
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
            'Datum über formatDate()/formatDateTime() aus „@efa-one/sdk/frontend/format“ ausgeben — toLocaleDateString liefert „1.9.2026" statt „01.09.2026".',
        },
        {
          selector: "CallExpression[callee.property.name='toLocaleTimeString']",
          message: 'Uhrzeit über formatTime()/formatDateTime() aus „@efa-one/sdk/frontend/format“ ausgeben.',
        },
        {
          selector: "CallExpression[callee.property.name='toLocaleString'][arguments.length=0]",
          message:
            'toLocaleString() ohne Locale folgt der Browser-Sprache (→ „9/1/2026"). Datum/Zeit über „@efa-one/sdk/frontend/format“, Zahlen mit explizitem Locale formatieren.',
        },
        {
          selector:
            "CallExpression[callee.property.name='toLocaleString'][callee.object.type='NewExpression'][callee.object.callee.name='Date']",
          message: 'Datum/Zeit über formatDate()/formatDateTime()/formatTime() aus „@efa-one/sdk/frontend/format“ ausgeben.',
        },
      ],
    },
  },
);
