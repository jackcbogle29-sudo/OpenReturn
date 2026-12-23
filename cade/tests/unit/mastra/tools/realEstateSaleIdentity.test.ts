import { describe, expect, it } from "vitest";
import {
  saleIdOf,
  saleIdOfForm,
  type SaleCall,
  type SaleOnReturn,
} from "../../../../src/mastra/tools/entities/realEstateSaleIdentity";
import { FORM_KEY, SPOUSE_FORM_KEY } from "./realEstateSaleFixtures";

const FORM_ID = saleIdOfForm(FORM_KEY);
const DAY = "2025-05-14";

const recorded = (saleId: string, description: string, forms: string[] = []): SaleOnReturn => ({
  saleId,
  category: "capital_gains",
  key: `real_estate_sale.${saleId}`,
  dateSold: DAY,
  description,
  forms,
});
const idOf = (call: Partial<SaleCall>, sales: SaleOnReturn[]) =>
  saleIdOf({ description: "Unit 6, 500 Bay Street", dateSold: DAY, ...call }, sales);
const refusal = (call: Partial<SaleCall>, sales: SaleOnReturn[]): string => {
  try {
    return `not refused: ${idOf(call, sales)}`;
  } catch (error) {
    return (error as Error).message;
  }
};

describe("the id of a sale with no form", () => {
  const unit5 = recorded("500-bay-street-unit-5", "500 Bay Street, Unit 5, Oakland, CA");
  const unit6 = { description: "500 Bay Street, Unit 6, Oakland, CA 94607" };

  it("is its street with the unit, and the city is no part of it", () => {
    expect(idOf(unit6, [])).toBe("500-bay-street-unit-6");
    expect(idOf({ description: "500 Bay Street, Unit 6, CA" }, [])).toBe(
      "500-bay-street-unit-6-ca",
    );
    expect(idOf({ description: "--" }, [])).toBe("property");
  });

  it("is a new one only when the user says that it is a different property", () => {
    expect(refusal(unit6, [unit5])).toBe(
      "A sale is already recorded as saleId 500-bay-street-unit-5 (500 Bay Street, Unit 5, Oakland, CA, closed 2025-05-14): pass that saleId to correct it or to add its form, or differentProperty true, and no saleId, when the user says that this is a different property. Nothing was recorded.",
    );
    expect(idOf({ ...unit6, differentProperty: true }, [unit5])).toBe("500-bay-street-unit-6");
  });

  it("is never that of a sale at the same address, whatever the call says", () => {
    const again = { description: "500 Bay Street, Unit 5" };
    expect(refusal(again, [unit5])).toMatch(/pass that saleId to correct it/);
    expect(refusal({ ...again, differentProperty: true }, [unit5])).toBe(
      "This address is already recorded as saleId 500-bay-street-unit-5 (500 Bay Street, Unit 5, Oakland, CA, closed 2025-05-14): pass that saleId to correct it, or, for another property at the same address, pass saleId 500-bay-street-unit-5-2 and differentProperty true. Nothing was recorded.",
    );
    const saleId = "500-bay-street-unit-5-2";
    expect(idOf({ ...again, saleId, differentProperty: true }, [unit5])).toBe(saleId);
    // The first sale's address was corrected, so its id is not its street any more.
    const moved = recorded("500-bay-street-unit-6", "500 Bay Street, Unit 9");
    expect(idOf({ ...unit6, differentProperty: true }, [moved])).toBe("500-bay-street-unit-6-2");
  });
});

describe("the id of a sale with a form", () => {
  const lot9 = recorded(FORM_ID, "Lot 9 Pine Road", [FORM_KEY]);
  const lot10 = { description: "Lot 10 Pine Road", form1099SKey: FORM_KEY };

  it("is the form's, and the second property on the form gets its own", () => {
    expect(idOf(lot10, [])).toBe(FORM_ID);
    expect(refusal(lot10, [lot9])).toMatch(/already recorded as saleId .*Lot 9 Pine Road/);
    const itsOwn = `${FORM_ID}-lot-10-pine-road`;
    expect(idOf({ ...lot10, differentProperty: true }, [lot9])).toBe(itsOwn);
    const both = [lot9, recorded(itsOwn, "Lot 10 Pine Road", [FORM_KEY])];
    expect(refusal({ ...lot10, differentProperty: true }, both)).toContain(
      `This address is already recorded as saleId ${itsOwn}`,
    );
  });

  it("is refused when the call names the first property's id", () => {
    const call = { ...lot10, saleId: FORM_ID };
    const reason = `${FORM_ID} is recorded as the sale of Lot 9 Pine Road, not of Lot 10 Pine Road: pass differentProperty false when this is the same property with its address corrected, or, for a different property, leave out saleId and pass differentProperty true. Nothing was recorded.`;
    expect(refusal(call, [lot9])).toBe(reason);
    expect(refusal({ ...call, differentProperty: true }, [lot9])).toBe(reason);
    expect(idOf({ ...call, differentProperty: false }, [lot9])).toBe(FORM_ID);
    expect(idOf({ ...call, description: "Lot 9 Pine Road, Austin, TX 78701" }, [lot9])).toBe(
      FORM_ID,
    );
  });

  it("is each form's own for two units at one address", () => {
    const unit = { description: "Lot 9 Pine Road", form1099SKey: SPOUSE_FORM_KEY };
    expect(refusal(unit, [lot9])).toMatch(/already recorded/);
    expect(idOf({ ...unit, differentProperty: true }, [lot9])).toBe(saleIdOfForm(SPOUSE_FORM_KEY));
  });
});
