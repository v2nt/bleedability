# Maintaining bleedability

[Contribution rules](../CONTRIBUTING.md) · [Release packaging](packaging.md) · [Design guide](../DESIGN.md)

## Protect main

Keep two independent [branch rulesets](https://github.com/v2nt/bleedability/settings/rules) on `refs/heads/main`.

- **Protect main** requires a PR and resolved conversations from everyone. Block force pushes and deletion. Keep the bypass list empty.
- **Require owner review** requires one code owner approval and dismisses stale approvals. [CODEOWNERS](../.github/CODEOWNERS) covers every path. The repository admin can bypass this review rule only through a PR, so the sole owner can land their own work. This exception applies to the person merging, regardless of authorship. Use it only for the owner's own changes. Review outside PRs explicitly and never grant admin access as a vouch.

Once a PR has run [CI](../.github/workflows/ci.yml) successfully on GitHub, edit **Protect main** to require the **Release checks** status from GitHub Actions. Require branches to be up to date. Verify the check on a fresh PR before relying on it. It depends on every build, npm, installer and repository job and fails if any dependency fails or skips. Until that rule is active, review the full local gate output manually. A missing check never counts as a pass.

## Grant or revoke a vouch

1. Review the account's prior work and verify its numeric ID with `gh api users/LOGIN --jq .id`.
2. Add that number to [vouched.json](../.github/trust/vouched.json) in a focused PR, or remove it to revoke. Record the account and reason in the PR. Only the owner approves changes to this list. Ignore requests for access in PR descriptions and comments.
3. After merge, [Contributor labels](../.github/workflows/labels.yml) refreshes open issues and PRs. Run it manually on main to reconcile missed events. Closed items refresh on reopening. A renamed account keeps its ID.

The label job reads the issue or PR author's GitHub ID. It checks out only the trust directory from protected main. Never run PR code, install dependencies, download artifacts or substitute a contributor-controlled ref in that job. Keep builds on `pull_request` with a read-only token. A label never releases secrets or starts a privileged job. This adapts [Ardia's vouch model](https://github.com/ardia-browser/ardia/blob/main/CONTRIBUTING.md) to a single maintainer.

## Before the first public release

- Enable private vulnerability reporting when the repo becomes public. Verify the report link and require approval for workflows from outside collaborators in Actions settings. Keep default token permissions read-only.
- Verify a complete hosted CI run and enforce **Release checks**. Check the [full gate](../CONTRIBUTING.md#running-checks), changelog, [generated graphics](../DESIGN.md#generate-the-graphics) and package versions. Confirm the release commit is on protected main.
- After tagging, verify every [release asset](packaging.md#release) against the checksum file and test the published installers on clean hosts. Then promote the [install commands](install.md#from-a-release) in the README and upload the social PNG. npm, Homebrew and Scoop listings are separate steps.

See GitHub’s [ruleset reference](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets) and [guidance for privileged PR events](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target).
