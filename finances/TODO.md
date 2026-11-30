<!--
File Name     : TODO.md
Author        : Jason Lamb (with help from ChatGPT)
Description   : Verified follow-up work for the budget tracker.
Revision      : 1.0.0
Created Date  : 2026-10-20
Modified Date : 2026-10-20
Changelog     :
  Rev 1.0.0 - Created a code-informed project backlog.
-->
# Finances TODO

## Requested improvements

- [ ] Let signed-in User Management members with Finances access create their first private budget from the Finances page. Today, a new user must switch the app to legacy authentication, create and sign in to a local account, have an administrator link it, and switch back to shared authentication. Keep administrator-approved linking available for existing budgets and prevent duplicate budgets on repeated setup requests.

## Code-informed improvements

- [ ] Add tests for monthly and annual projections, especially mixed expense frequencies and withholding. Calculations live in `index.php`; `AGENTS.md` confirms there is no automated test framework here.
- [ ] Document backup and restore for each user's JSON budget file without exposing private data. See `README.md` and `lib/Accounts.php`.
