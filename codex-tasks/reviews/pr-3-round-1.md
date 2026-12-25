# Pull request #3, student credit: round 1

Reviewed at `dd7ffb00`, branch `codex-verify-student-credit`. Push the fix to that branch. The same text may have reached you in chat: if it is fixed already, check it against this note and add the marker line.

**Close with:** `Review answered: pr-3 round 1`

One fault, confirmed by running the code. `engine/src/federal/8863/studentsOnReturn.ts`, `conflictsWithStatement`: a wrong number printed by the school blocks a right student.

- **Shows it:** the `lini` sample. Change one digit of Dara's `studentTin` on the Form 1098-T, or make it `000-00-0000`. Her number on the return and in the answers is right, yet both credit lines wait, the same answers don't settle it, and `false` loses $2,500.
- **Rule:** the Form 8863 instructions use the number on page 1 of the return. They don't require the school's to match.
- **Success:** the question stays for a real mismatch, but the taxpayer can confirm the student and get the credit without changing the 1098-T record from what is printed. An all-zero number counts as not printed. Cade's Form 1098-T skill says the same.
- **Must stay:** a second record of one student still gives $2,500, not $4,825.
