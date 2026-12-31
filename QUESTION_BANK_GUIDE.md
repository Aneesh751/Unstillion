# Building the Unstellion question bank

The built-in bank is exported as `questions` from `src/js/modules/questions.js` (currently imported from `src/data/questions.json`). Edit `src/data/questions.json` directly to publish question changes. The game selects seven different questions at random from the full bank for each Daily Dive; a question cannot appear twice in a run.

Copy this template and replace the example values. Keep IDs unique within the question, and use exact canonical names plus carefully chosen aliases. Do not add aliases that could refer to more than one entity.

```json
{
  "id": "unique-question-id",
  "category": "FACTIONS",
  "text": "Name a faction.",
  "hint": "Optional short prompt hint.",
  "source": "https://example.com/source-for-this-prompt",
  "answers": [
    {
      "id": "unique-answer-id",
      "name": "Canonical display name",
      "aliases": ["recognised alternative name"],
      "rarity": "Untrimmed",
      "points": 10,
      "source": "https://example.com/source-for-this-answer"
    }
  ]
}
```

## Rarity names and points

| Rarity | Points |
|---|---:|
| Untrimmed | 10 |
| Copper | 15 |
| Iron | 30 |
| Gold | 60 |
| Diamond | 85 |
| Unstable | 100 |

Points are fixed by rarity and match the table. A question may have any number of accepted answers, but can have at most one Unstable answer. Aliases are listed in each answer's `aliases` array and must not overlap answers in the same question. A player enters one answer per question. An accepted answer shows each armor rarity from Untrimmed up to the answer's rarity, then advances the run; an incorrect answer leaves the question active until the 25-second timer expires.

The game validates the bank on startup and rejects duplicate IDs, ambiguous aliases, invalid rarity/point values, and questions with multiple Unstable answers.
