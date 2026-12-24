/* A Form 1099-S and three ways to report its sale, for the unit tests of the real estate sale tools. */

import {
  makeBusinessPropertySaleFactKey,
  makeForm1099SFactKey,
  makeRealEstateSaleFactKey,
  makeRentalFactKey,
  type Form1099SFactValue,
  type RentalFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { saleIdOfForm } from "../../../../src/mastra/tools/entities/realEstateSaleIdentity";
import type { RealEstateSaleInput } from "../../../../src/mastra/tools/entities/realEstateSaleSchema";
import type { SaleRecord } from "../../../../src/mastra/tools/entities/recordRealEstateSale";

export const FORM_KEY = makeForm1099SFactKey("juniper-title-co", "2025-05-14-88-alder-ct");
export const SPOUSE_FORM_KEY = makeForm1099SFactKey(
  "juniper-title-co",
  "2025-05-14-88-alder-ct-spouse",
);

export const row = (category: string, key: string, value: unknown): TaxFactRow => ({
  id: key,
  userId: "someone",
  taxYear: 2025,
  category,
  key,
  value,
  sourceNote: "",
  createdAt: "2026-02-01T00:00:00Z",
});
export const FORM: Form1099SFactValue = {
  filerName: "Juniper Title Co",
  box1: "2025-05-14",
  box2: 600_000.5,
};
export const form = (key = FORM_KEY, value: Partial<Form1099SFactValue> = {}) =>
  row("other", key, { ...FORM, ...value });

/* The rental that RENTAL sells. */
export const RENTAL_ID = "88-alder-ct";
export const rentalFact = (value: Partial<RentalFactValue> = {}) =>
  row("rental", makeRentalFactKey(RENTAL_ID), {
    propertyType: "single_family",
    priorYearUnallowedLoss: 0,
    ...value,
  });

export const LAND: RealEstateSaleInput = {
  year: 2025,
  form1099SKey: FORM_KEY,
  description: "88 Alder Ct, Fresno, CA",
  use: "investment",
  buyer: "unrelated",
  personalUseBefore: false,
  howAcquired: "bought",
  dateAcquired: "2015-03-01",
  dateSold: "2025-05-14",
  startingBasis: 250_000,
  ownedWithLateSpouse: false,
  buyingCosts: [
    { what: "title insurance", amount: 1200.1 },
    { what: "recording", amount: 95.2 },
  ],
  improvements: [{ what: "fence", amount: 8000 }],
  basisReductions: [{ what: "insurance payment", amount: 1000 }],
  sellingExpenses: [
    { what: "commission", amount: 30_000 },
    { what: "escrow", amount: 1500.75 },
  ],
  depreciation: 0,
  sourceNote: "Stated by the user",
};
export const HOME: RealEstateSaleInput = {
  ...LAND,
  use: "main_home",
  mainHome: {
    ownershipTestMet: true,
    useTestMet: true,
    excludedGainOnAnotherHomeWithinTwoYears: false,
    nonqualifiedUseAfter2008: false,
  },
};
export const RENTAL: RealEstateSaleInput = {
  ...LAND,
  use: "rental",
  depreciation: 60_000,
  rentalId: RENTAL_ID,
  rentalOrBusiness: { landCost: 58_295.3, landValue: 100_000, buildingValue: 200_000 },
};

export const SALE_KEY = makeRealEstateSaleFactKey(saleIdOfForm(FORM_KEY));
export const BUILDING_KEY = makeBusinessPropertySaleFactKey(`${saleIdOfForm(FORM_KEY)}-building`);
export const LAND_KEY = makeBusinessPropertySaleFactKey(`${saleIdOfForm(FORM_KEY)}-land`);

/* The facts after a call: its rows are newer than the ones before. */
export const after = (record: SaleRecord, before: TaxFactRow[]) => [
  ...record.rows.map(({ category, key, value }) => row(category, key, value)),
  ...before,
];
