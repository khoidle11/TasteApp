# Native Clerk session verification

Unit tests of the account shell do not establish that the native secure store restores a Clerk session. Before releasing authentication changes, run this check on iOS and Android devices or simulators with a test Clerk environment.

1. Sign in and confirm the account shell shows the signed-in state.
2. Terminate and relaunch the app. Confirm the session restores without a new sign-in.
3. Allow the session to refresh and request the account endpoint. Confirm it succeeds.
4. Sign out, relaunch, and confirm the account shell stays signed out.
5. Repeat with an expired or revoked session. Confirm the app returns to signed-out state and does not display stale account data.

Record platform, build revision, date and pass/fail in the release evidence. Never record session tokens. Device verification is pending for this change.
