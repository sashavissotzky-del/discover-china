# English translation of the content

The content in `src/data/*.json` is written in Hebrew. Each translatable text is stored as `{"he": "...", "en": null}`.

The English translations live in **`src/i18n/content-en.json`**: one entry per text, with the Hebrew as the key and the English as the value. They are kept outside `src/data` so that re-extracting the dashboard never wipes them. The site looks a text up by its Hebrew wording (`enOf` in `src/lib/content.ts`).

- If a Hebrew text changes in the dashboard, only that text loses its English.
- Until it is translated again, English pages show it in Hebrew, and a "translation in progress" note appears on them automatically.

## After re-extracting the dashboard

```
python3 tools/i18n/todo.py
```

This prints how many texts still need English and writes them to `tools/i18n/todo/<file>.json`. It also reports "stale" translations: entries whose Hebrew text no longer exists in the content. They do no harm, and can be deleted.

## Adding translations

1. Write `tools/i18n/batches/<file>.json`: a JSON list of English strings, in the same order as `tools/i18n/todo/<file>.json`.
2. Run:
   ```
   python3 tools/i18n/merge.py <file>
   ```
   The script checks that the two lists have the same length before merging.

## Style

- Plain, neutral English addressed to the reader ("you").
- No "we" or "our family".
- City and place names stay in English, with the Chinese as in the source.
- Dates stay as day.month (23.8), as on the rest of the site.
- Prices stay in their original currency.

The first full translation (979 texts) was done on 29.11.2026.
