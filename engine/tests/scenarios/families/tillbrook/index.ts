import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

export const tillbrook = defineFamily(
  {
    name: "tillbrook",
    number: 3,
    story:
      "A single renter in California changed jobs and moved from Fresno to Sacramento in June 2025. Both years are plain: wages, a little bank interest, the standard deduction, a full year of health coverage. It measures noise: nothing here is worth a question.",
    taxpayer: {
      first: "Devon",
      last: "Tillbrook",
      dob: "08/14/1991",
      occupation: "Inventory analyst",
    },
    phone: "559-555-0153",
    address: {
      lastYear: {
        street: "1427 Fennel Lantern Way",
        apt: "Apt 12",
        city: "Fresno",
        state: "CA",
        zip: "93704",
        county: "Fresno",
      },
      thisYear: {
        street: "3318 Magpie Orchard Street",
        apt: "Apt 5",
        city: "Sacramento",
        state: "CA",
        zip: "95819",
        county: "Sacramento",
      },
    },
    filingStatus: "single",
    sources: [
      /* 26 pay periods of $2,550.00 in 2024; 11 of $2,626.50 and $1,313.25 of vacation pay in 2025. */
      source(
        "w-2",
        "marrowfield",
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 66_300,
              pretax: 1508,
              deferred: 2652,
              healthPlanCost: 7644,
              state: "CA",
            }),
            box2: 5511.74,
            box17: 2133.56,
          },
          thisYear: {
            ...pay("thisYear", {
              gross: 30_204.75,
              pretax: 671,
              deferred: 1155.66,
              healthPlanCost: 3355,
              state: "CA",
            }),
            box2: 2695.28,
            box17: 1010.78,
          },
        },
        { oldAddress: true },
      ),
      /* 14 pay periods of $2,700.00 from June 16, 2025. */
      source("w-2", "delverton", {
        thisYear: {
          ...pay("thisYear", {
            gross: 37_800,
            pretax: 658,
            deferred: 1512,
            healthPlanCost: 4270,
            state: "CA",
          }),
          box2: 3323.04,
          box17: 1280.3,
        },
      }),
      source("1099-int", "tallowfield", {
        lastYear: { box1: 612.48 },
        thisYear: { box1: 459.36 },
      }),
      /* Closed on January 3, 2025, before it paid any interest that year. */
      source("1099-int", "juniper-flat", { lastYear: { box1: 12.16 } }),
    ],
    answers: [
      ["health_coverage", "health_coverage.full_year_mec", true],
      ["use_tax", "use_tax.owed_amount", 0],
    ],
    /*
     * "If there are no differences between your federal and California income or
     * deductions, do not file Schedule CA (540)" (2025 Form 540 booklet, line 14).
     */
    decisions: { "decisions.scope.must_file_schedule_ca": false },
    lastYear: {
      form1040: {
        line1z: 62_140,
        line2b: 625,
        line9: 62_765,
        line11: 62_765,
        line12: 14_600,
        line15: 48_165,
        line16: 5652,
        line22: 5652,
        line24: 5652,
        line25d: 5512,
        line37: 140,
      },
      form540: {
        line17: 62_765,
        line19: 57_225,
        line31: 2036,
        line48: 1887,
        line64: 1887,
        line71: 2134,
        line97: 247,
      },
    },
  },
  expected,
  lastYearCheck,
);
