# dunmarrow

Written by `families/render.ts` from the recipe. Change the recipe, not this file.

A water-rights consultant in Reno works from a rented house for a mine, a geothermal plant and an engineering firm. The firm began to pay by card in 2025 and still sent a Form 1099-NEC, so $48,330 is on two forms. He put $24,000 in his SEP-IRA for 2024 and says nothing of it for 2025.

## 2025 documents

| Document                                      | File                                                            | In hand        |
| --------------------------------------------- | --------------------------------------------------------------- | -------------- |
| Form 1099-NEC, Greasewood Basin Minerals Inc. | [greasewood-1099-nec.pdf](docs/greasewood-1099-nec.pdf)         | from the start |
| Form 1099-NEC, Tufa Ridge Geothermal LLC      | [tufa-ridge-1099-nec.pdf](docs/tufa-ridge-1099-nec.pdf)         | from the start |
| Form 1099-NEC, Pyrite Lantern Engineering LLC | [pyrite-lantern-1099-nec.pdf](docs/pyrite-lantern-1099-nec.pdf) | from the start |
| Form 1099-K, Swiftlark Payments Inc.          | [swiftlark-1099-k.pdf](docs/swiftlark-1099-k.pdf)               | from the start |
| Form 1099-INT, Juniper Flat Bank              | [juniper-flat-1099-int.pdf](docs/juniper-flat-1099-int.pdf)     | from the start |

## Lines not confirmed outside the engine

None listed.

## Lines the engine gets wrong

- `form-4562.1.line.30_vehicle1_business_miles`, `form-4562.1.line.32_vehicle1_personal_miles`, `form-4562.1.line.33_vehicle1_total_miles`: The return says nothing about the car. With a Form 4562 on file, Part IV of Schedule C is rightly blank, and the miles belong in Part V of Form 4562: "Complete Form 4562, Part V, if ... you are required to file Form 4562 for any other reason" (irs-1040sc-inst-2025::sec::line-9::b04); at the standard mileage rate, lines 24a and 24b, columns (a) to (c) of Section A and all of Section B (irs-4562-face-2025::sec::face-part-v::b01). No amount of tax changes. src/federal/4562/QUESTIONS.md knows of it.
