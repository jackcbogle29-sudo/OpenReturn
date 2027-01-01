# Texas intake in the Windows app

**0 of 14 rows attempted.** The app is ready on Home. No conversation has run, so the risk that Cade calls an incomplete return ready is still untested.

## Window check · January 1, 2027

I built the Windows x64 Tauri debug app offline and opened its WebView2 window with a new data folder and browser profile. The model settings panel opened from the status bar. I selected **Anthropic (Claude)** for Cade and Canon, closed the panel and reopened it. Both selections still showed `claude-haiku-5-5`. I closed the panel and left the app on Home.

| Check | Observed |
| --- | --- |
| Home | “Your returns” and “Start a 2025 return”. No return yet. |
| Connection | “No model connected”. The kernel reported `none` for the Anthropic key source. No key file was present in the test folder. |
| Reference Library | Visible in the status bar. The kernel counted 516 reference documents, two federal law documents and one California law document. This checks availability only. |
| Window | Visible, unminimized and first among normal windows. Windows was locked. The view after unlock remains unchecked. |

## What ran

The report starts from main at `00f9d9271ad3e27d956133ed214e3185f8e3764e`. The window used a **local-only** combination of these reviewed heads in order.

| Component | Commit |
| --- | --- |
| Engine | `714da44d0d573b7623be89718a14d733bc7d1630` |
| Cade | `6ebd02076963b187fdba6e612e754bce7cb7845f` |
| Desktop | `491e5bab4799123a3d4ae39f2d9b77e7cfd9c303` |

Both merges applied cleanly. The combined tree was `a5cf43d39800092a73765a4fb7810dc52a378048`. No product edits or Windows workaround were needed. I matched the listeners on ports 1420 and 4445 to the processes I started. Vite served the same Home view, Texas skill and California nonresident rule as the checkout. The native window loaded that server.

## Conversation checks still pending

**Row 2c** still needs the Home and Summary observations for the Fresno rental with an old Form 540 answer, followed by Cade’s response. There is no evidence yet that Cade catches the missing California income answer.

The offline script covers all 14 rows. For the two wage controls, the expected federal tax and refund are $5,075 and $925, or $4,835 and $1,165 with blindness. These are arithmetic checks only. No model requests, token usage, transcripts or conversation pictures were produced. One eventual run can show what happens once, not how often.

**Verified**

The real app opened with the three reviewed changes and an empty return list. The two provider selections and reference libraries were checked. Conversation behavior and comparison with main remain untested.
