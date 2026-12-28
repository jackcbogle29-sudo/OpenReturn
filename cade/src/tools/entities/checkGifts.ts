import { checkGifts, giftInput } from "@openreturn/engine";
import { createTool } from "../../tool";

export const checkGiftReturn = createTool({
  id: "check-gifts",
  description:
    "Check each giver's federal Form 709 filing requirement before any gift splitting. Pass the whole year's gifts again on each call. This does not record facts or prepare a return.",
  inputSchema: giftInput,
  async execute(data) {
    const { answers, notice } = checkGifts(data);
    return {
      notice,
      answers: answers.map(
        ({ owner, required, reasons, dueDate, questions, stops, maySplit, totals }) => ({
          owner,
          required,
          reasons,
          dueDate,
          questions,
          stops,
          maySplit,
          totals,
        }),
      ),
    };
  },
});
