/*
 * Keeps Canon on the model and the law libraries that the settings name. A review that found no
 * Canon runs once one is connected, for the return that is open.
 */
import { retryUnreachedReviews } from "../../../../cade/src/workflows/reviewDecision";
import { connectCanon } from "../../canonHost";
import { setLawSwitches } from "../../canonHost/libraryDb";
import type { DesktopKernel } from "../../kernel/types";
import { LAWS } from "../lawLibraries";
import type { AppSettings } from "./appSettings";
import type { ReturnList } from "./returnList";

export function keepCanonConnected(
  kernel: DesktopKernel,
  { laws, canonModel }: AppSettings,
  { state }: ReturnList,
): void {
  const setSwitches = () => {
    const included = laws.get();
    setLawSwitches(LAWS.filter((law) => !included.includes(law)).map(({ library }) => library));
  };

  let retriedFor: string | null = null;
  const retryReviews = () => {
    const { open } = state.get();
    const openId = open?.id ?? null;
    if (!canonModel.get() || openId === retriedFor) return;
    retriedFor = openId;
    if (!open) return;
    void retryUnreachedReviews({ userId: open.ownerId, filingId: open.id }).catch((err: unknown) =>
      console.error("[canon] retry of waiting reviews failed:", err),
    );
  };

  const connect = () => {
    connectCanon(kernel, canonModel.get());
    retriedFor = null;
    retryReviews();
  };

  laws.subscribe(setSwitches);
  canonModel.subscribe(connect);
  state.subscribe(retryReviews);
  setSwitches();
  connect();
}
