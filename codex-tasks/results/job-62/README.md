# Return screens when no California form files

**Works in the app.** The return card, Summary, both chats and the right panel now agree with the federal-only return. A Californian and an undecided return looked the same as before.

## How we checked

We ran OpenReturn in its own Windows WebView2 window on December 31, 2026. We used the same Rust debug build for both checkouts after comparing their kernel trees. The base was `83985b94894f62191b2cb8429be2da2929f1b084`. The change was `491e5bab4799123a3d4ae39f2d9b77e7cfd9c303`. Each had its own dependencies, empty app database and WebView storage. The code needed no local patch.

We checked that the dev server on port 1420 belonged to the selected checkout and the driver on 4445 belonged to its window. Only one app ran at a time. We entered the synthetic facts and decisions through the app’s filing store, loaded the saved return again, and used the on-screen buttons. No model or key was needed. Summary has no right panel in this version. Both chats show the panel.

| Return | Screen | Before | After |
| --- | --- | --- | --- |
| Falendre | Home | Federal and California, with a state refund dash | Federal, $168,000 income and $2,139 refund |
| Falendre | Summary | California refund and deduction placeholders plus a state-specific prior-year prompt | Federal tax $25,361 and withholding $27,500. The state columns close and the prior-year prompt asks for last year’s return without naming a state. |
| Falendre | Talk to Cade and panel | Starter asks about both 1040 and CA 540. State refund dash. | Starter asks about 1040. Federal refund only. |
| Falendre | Deductions and panel | California comparison and refund dash | Federal standard $15,750 and itemized $32,524. Federal refund only. |
| Alex | All four screens | California owed $3, federal refund $585 | Unchanged |
| Falendre with both California decisions removed | All four screens | Filing in progress, California still visible | Unchanged |

We compared the original 3,200 × 2,100 captures at 1,280 × 840 CSS pixels. All eight control pairs had zero different pixels outside the measured elapsed-time field. Inside that field, 620 pixels differed in each Alex pair and 690 in each undecided pair. The Reference Library’s status bar still names California law. These checks cover the debug app. They do not evaluate the model’s replies or a packaged installer.

## Original window captures

| Fixture | Screen | Before | After |
| --- | --- | --- | --- |
| Falendre | Home | [Before](before/falendre-home.png) | [After](after/falendre-home.png) |
| Falendre | Summary | [Before](before/falendre-summary.png) | [After](after/falendre-summary.png) |
| Falendre | Talk to Cade | [Before](before/falendre-cade.png) | [After](after/falendre-cade.png) |
| Falendre | Deductions | [Before](before/falendre-deductions.png) | [After](after/falendre-deductions.png) |
| Alex | Home | [Before](before/alex-home.png) | [After](after/alex-home.png) |
| Alex | Summary | [Before](before/alex-summary.png) | [After](after/alex-summary.png) |
| Alex | Talk to Cade | [Before](before/alex-cade.png) | [After](after/alex-cade.png) |
| Alex | Deductions | [Before](before/alex-deductions.png) | [After](after/alex-deductions.png) |
| Undecided | Home | [Before](before/undecided-home.png) | [After](after/undecided-home.png) |
| Undecided | Summary | [Before](before/undecided-summary.png) | [After](after/undecided-summary.png) |
| Undecided | Talk to Cade | [Before](before/undecided-cade.png) | [After](after/undecided-cade.png) |
| Undecided | Deductions | [Before](before/undecided-deductions.png) | [After](after/undecided-deductions.png) |
