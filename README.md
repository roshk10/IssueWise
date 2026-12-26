# IssueWise

**Know Before You Contribute.**

IssueWise helps open-source contributors decide what to do next on a public GitHub issue. Paste an issue URL to see who has volunteered, what the repository team has asked for, and how the task compares with your skills.

An open issue with no assignee can still have someone working on it. The first volunteer may have withdrawn, a newer comment may ask contributors to wait, or a related pull request may already cover part of the fix. IssueWise brings those signals together and links back to the evidence so you can check the recommendation before investing time.

[Try the demo](#try-the-demo) · [Run locally](#run-locally) · [How the analysis works](#how-the-analysis-works) · [Limitations](#limitations)

## Try the demo

[Start the app locally](#run-locally) and open the address printed by Vite. No GitHub account, token, or API key is required.

1. Choose **Try demo** to jump to the **Sample analysis**. The issue, contributors, and activity are fictional. The demo makes no GitHub requests.
2. Open **Your skills (optional)** above the dashboard. Select HTML, CSS, and JavaScript. Add React to see coverage change immediately.
3. Compare **Latest intent by contributor** with the **Contributor intent timeline**. Look for the volunteer who withdrew and the person who only asked about availability.
4. Expand **Repository Team Guidance** to read the instructions. Open **Analysis evidence** near the bottom to see the reasons for the sample risk and difficulty.
5. Under **Since your last visit**, select **Show what changed**. This compares two fictional snapshots. Expand **More changes** for the remaining differences, then choose **Reset simulation** to hide the comparison. Your live history stays untouched.

### Example analysis

The sample issue is **Fix mobile navigation overflow** in `open-dev/community-ui#128`.

| Question | Sample result |
| --- | --- |
| Is it assigned? | Open and unassigned. |
| Is anyone interested? | `@sam-layout` withdrew, `@river-code` asked about availability, and `@devika-ui` recently requested assignment. |
| What changed? | Conflict risk rose from **Low** to **Medium**. The team also asked contributors to wait for assignment and include a regression test. |
| How difficult is it? | **Easy**. The report describes a localized styling fix with mobile and desktop checks. |
| How do my skills compare? | HTML, CSS, and JavaScript match **3 of 4** technologies (**75%**). React is the potential learning gap. |
| What should I do? | **Confirm availability before starting.** Selecting React raises coverage to 100% and leaves this recommendation unchanged. |

### Analyze a live issue

Paste an HTTPS link such as `https://github.com/ankurdotio/open-agent/issues/191` into **GitHub issue URL**. Choose **Analyze Issue**, then **View live GitHub data**. Public issues can change over time.

Use **Read description** for the task details and **Why this assessment?** to inspect supporting evidence. Follow links to the original issue, comments, and pull requests where available. If the data is incomplete, check GitHub before acting.

When a draft is offered, edit it to fit the discussion and select **Copy comment**. You decide whether to post it on GitHub.

## How the analysis works

IssueWise runs deterministic JavaScript rules in the browser. Codex assisted development. No AI model runs during an analysis.

```mermaid
flowchart TD
    A[GitHub issue URL] --> B[Validate URL]
    B --> C[GitHub REST API]
    C --> D[Normalize issue, comments and timeline]
    D --> E[Intent, guidance and conflict risk]
    D --> F[Technologies and difficulty]
    G[Selected skills] --> H[Skill comparison]
    F --> H
    E --> I[Analysis dashboard]
    F --> I
    H --> I
    E -->|Complete snapshot| J[Browser-local history]
    J -->|Previous snapshot| K[Compare visits]
    E --> K
    K --> I
```

### Contributor intent and freshness

The **Contributor Intent Timeline** orders comments chronologically and tracks the latest meaningful state for each contributor. A request for assignment, work in progress, and a reported PR submission represent different commitments. The classifier skips Markdown quotes and fenced code and excludes recognized bots from contributor counts.

A withdrawal ends the earlier active signal. Renewed interest can reactivate it. General discussion and availability questions do not erase an existing commitment. The original comments remain available for review.

Freshness uses the age of the relevant statement at retrieval, in whole days. Signals are **Recent** through day 7, **Aging** from days 8 to 21, and **Stale** after day 21. Stale work may still be underway.

### Conflict risk and next action

The first applicable row determines the risk. The dashboard distinguishes official assignment from inferred activity.

| Outcome | Evidence |
| --- | --- |
| Unavailable | GitHub marks the issue closed. |
| High | An official assignee, recent active development, or a recent report of a submitted PR. |
| Medium | An open referenced PR, a recent assignment request or expression of interest, or an aging commitment. |
| Uncertain | Important data is missing or a relevant status is unknown, with no stronger evidence above. |
| Low | The issue is open and unassigned, retrieval is complete, and no stronger signal applies. Stale commitments still prompt a status check. |

**Repository Team Guidance** looks for instructions in comments from GitHub owners, members, and collaborators. It identifies requests such as waiting for assignment, discussing an approach, adding tests, or pausing contributions. Conflicting instructions prompt clarification. Older guidance remains visible for verification.

Guidance can change the next action independently of risk. For example, an issue with Low competition can still have a request to pause contributions. The editable draft follows the recommendation. Closed issues, active pauses, and incomplete assessments receive no draft.

### Technologies, skills, and difficulty

- **Technology detection** checks the title, labels, and description for supported names, aliases, filenames, and selected package imports. Expand **How were these technologies detected?** to inspect the source and excerpt.
- **Personalized skill gap analysis** divides the number of matched technologies by the number of distinct supported technologies detected. Changing skills updates the result without another GitHub request. Missing selections or missing technology evidence leave the percentage unset.
- **Difficulty estimation** gives specific task evidence precedence over labels. A typo correction, form validation change, and race condition suggest different levels of effort. Explicit labels such as `level: medium` fill gaps. Contradictory ratings without stronger evidence yield **Unknown**. Open **Why this difficulty?** to review the reasoning.

### Since your last visit

Analyze the same issue again to compare it with the last complete snapshot saved in this browser. The comparison can highlight changes in status, assignment, contributor intent, PR references, team guidance, risk, and recommended action. It can also explain reassessments caused by aging evidence. Incomplete analyses leave the previous baseline intact.

## Run locally

Use Git, Node.js 24.x, and npm. The project was verified with Node.js 24.19.0 and npm 12.2.3. No environment file or backend service is required.

```sh
git clone https://github.com/roshk10/IssueWise.git
cd IssueWise
npm ci
npm run dev
```

If you already have the source, start with `npm ci` in the project root. Open the local URL printed by Vite.

### Available commands

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the dependencies recorded in `package-lock.json`. |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Create the production site in `dist/`. |
| `npm run preview` | Serve the production build locally after building. |
| `npm run lint` | Run ESLint. |
| `npm test` | Run Vitest once and exit. |

### Testing

The local verification run passed **419 tests across 16 files**. Run `npm test` to check your checkout. Tests cover URL validation, mocked GitHub responses, classification, recommendations, technology and difficulty evidence, snapshot comparisons, storage failures, and dashboard markup.

For a manual check, run `npm run build` followed by `npm run preview`. Repeat the demo and verify that changing skills updates coverage while the recommended action stays the same.

## Technology and project structure

The frontend uses React 19 with JavaScript, Tailwind CSS 4, and Lucide React icons. Vite 8 handles development and production builds. The browser uses Fetch to read GitHub REST data. Vitest and ESLint provide automated checks.

```text
src/
  App.jsx          Request lifecycle, live and demo modes, skill state
  main.jsx         React entry point
  index.css        Theme, layout and focus styles
  components/      Analyzer form, dashboard, timeline and evidence views
  data/            Supported skills, fictional issue and simulated visits
  services/        GitHub requests, pagination and normalization
  utils/           Analysis rules, skill comparison, storage and snapshots
public/            Static assets, including the IssueWise favicon
vite.config.js     React and Tailwind Vite plugins
```

Tests live alongside the code they exercise in `*.test.js` and `*.test.jsx` files.

## Privacy and data storage

Live analysis sends requests directly from your browser to GitHub. IssueWise has no application server or account system. It never posts comments automatically.

The browser stores selected skills and a snapshot for each of up to 20 recently analyzed issues in `localStorage`. Snapshots include repository and issue identifiers, assignees, contributor usernames and states, comment identifiers, timestamps, PR statuses, guidance summaries, and assessment results. They exclude full issue descriptions and comment bodies.

Use **Clear analysis history** in the footer to remove snapshots while keeping your skills. Use **Clear** in the skill picker to remove selections. History is specific to the browser profile and site address. It does not synchronize across devices. Storage restrictions or quota limits can prevent saving.

## Limitations

- Only public GitHub issues are supported. Private issues and pull request URLs cannot be analyzed.
- GitHub rate limits and network failures can interrupt retrieval. Comments and timeline events are each limited to three pages of up to 100 items. Partial results carry a warning and can miss later activity.
- English-language rules can miss indirect commitments or misread context. Repository associations alone cannot establish who has authority to approve work.
- A reported PR is unverified. A timeline reference alone does not establish that a PR resolves the issue. Low conflict risk never guarantees availability.
- Difficulty is a heuristic. Detected technologies may belong to a reproduction, and skill coverage measures overlap rather than proficiency.
- There is no continuous monitoring. Changes that occur and revert between analyses may go unseen.

## Possible improvements

- Extend language coverage with reviewed examples of ambiguous comments.
- Recognize more repository-specific difficulty conventions while preserving evidence precedence.
- Add browser-level regression tests for keyboard navigation, mobile layouts, and rapid issue switching.

## How Codex was used

Codex assisted with the initial setup, React components, GitHub REST integration, rule-based classification, automated test generation, testing against public issues, debugging, regression fixes, and UI refinement.

Two examples from verification shaped the rules.

- In [react/react#24502](https://github.com/react/react/issues/24502#issuecomment-1121542777), “Thanks - will do the PR.” was initially missed. The classifier now treats it as future interest, without assuming work has started or a PR exists.
- In [open-agent#191](https://github.com/ankurdotio/open-agent/issues/191), the explicit label `level: medium` initially produced `UNKNOWN`. The estimator now returns `MEDIUM` for that label when stronger task evidence is absent.

## Author and acknowledgements

[Roshan Raguraman](https://github.com/roshk10) developed IssueWise for the **Social Winter of Code Season 7 Codex onboarding challenge**.

Thanks to the Social Winter of Code organizers and to the open-source contributors whose public issue discussions helped test and refine the analysis.
