/*
 * Add a state with one import and one entry in PROFILES. Keep the tuple
 * inferred so each form retains its resolver's return type.
 * Use import type for StateSpec to avoid a cycle through the forms loaded here.
 *
 * A state may import from core and read federal results, but never import
 * another state. Only this file joins the state registries. The boundary
 * test enforces both rules.
 */

import type { FormSpec } from "../formSpec.js";
import { CA_PROFILE } from "./ca/index.js";
import { TX_PROFILE } from "./tx/index.js";

const PROFILES = [CA_PROFILE, TX_PROFILE] as const;

export type StateSpec = (typeof PROFILES)[number]["specs"][number];

export const STATE_FORMS: FormSpec[] = PROFILES.flatMap((profile) => profile.specs);
export const STATE_CATALOGS = PROFILES.flatMap((profile) => profile.catalogs);
