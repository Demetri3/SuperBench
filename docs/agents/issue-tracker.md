# GitHub Issues

Track bugs, specifications and features in [Demetri3/SuperBench](https://github.com/Demetri3/SuperBench/issues). Identify the browser edition (`gh-pages`) or research application (`main`) in each issue. Search for duplicates first.

Use the GitHub connector or an authenticated GitHub CLI. Verify the target repository before writing. With the CLI, use `-R Demetri3/SuperBench` when working outside the checkout.

- Search with `gh issue list --state all --search "keywords"` and read the discussion with `gh issue view NUMBER --comments`.
- When asked to publish a specification or ticket, use `gh issue create`. Include intended behavior, acceptance criteria and verification steps. For benchmark bugs, include the workload and revision, browser, reproduction steps and expected versus observed results. Omit private device data.
- Link child work with GitHub sub-issues and record blockers using issue dependencies. If unavailable, add “Part of #123” or “Blocked by #123” to the description. Check all blockers are closed before starting dependent work.
- Use `gh issue edit` for labels and `gh issue comment` for findings. Before closing with `gh issue close`, record the change and verification results.

**PRs as a request surface: no.** Track requests in issues and link implementing pull requests to them.
