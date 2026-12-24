import {
  makeForeignPartnershipK1FactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeTrustK1FactKey,
  readK1Facts,
  type K1FactValue,
  type K1Form,
} from "@openreturn/engine/facts";
import type { Scope } from "../../db/appDb";
import { listFactsByKeys } from "../../db/taxFacts";

export const K1_KEY_OF_FORM: Record<K1Form, (entityId: string) => string> = {
  "1120-S": makeSCorporationK1FactKey,
  "1065": makePartnershipK1FactKey,
  "8865": makeForeignPartnershipK1FactKey,
  "1041": makeTrustK1FactKey,
};

/* The K-1 recorded under this id, the newest one; undefined with none. */
export async function recordedK1(
  scope: Scope,
  year: number,
  entityId: string,
): Promise<{ key: string; value: K1FactValue } | undefined> {
  const keys = Object.values(K1_KEY_OF_FORM).map((keyOf) => keyOf(entityId));
  return readK1Facts(await listFactsByKeys(scope, year, keys)).k1s[0];
}
