# CodeZero Usage – Task Flow Project

This document is a personal reference of how I used **CodeZero** while developing, reviewing, testing, documenting, and managing the GitHub repository for my Task Flow MERN application.

It records the tasks I gave CodeZero, the workflow I followed, the files and areas it helped me work on, and the important results and limitations.

> **Purpose:** Use this as a practical record of my CodeZero workflow so I can understand and repeat the same process in future projects.

---

## 1. Project context

- **Project:** Task Flow
- **Repository:** [muthuselvi-20/Task_flow](https://github.com/muthuselvi-20/Task_flow)
- **Local project folder:** `D:\Projects\Task Flow`
- **Stack:** React, React Router, Vite, Node.js, Express, MongoDB, and Mongoose.

I used CodeZero as an AI coding agent to work with the existing project repository. I gave it specific tasks in natural language, reviewed its proposed plan where required, and asked it to make changes, run checks, and report the results.

## 2. What I used CodeZero for

1. Reviewing and testing the existing repository.
2. Finding code-quality issues and documenting them.
3. Refactoring frontend components without intentionally changing application behavior.
4. Resolving a Git merge conflict in the root README.
5. Preparing and pushing project changes to GitHub.
6. Planning and adding automated frontend and backend tests.
7. Updating project documentation and the repository structure.

## 3. Repository review and initial testing

### Task I gave CodeZero

I asked CodeZero to test the repository, identify errors and warnings, document findings in a separate `test report.md` file in the repository, and explain the required changes.

### What CodeZero did

It inspected the repository and ran checks including Git working-tree and diff checks, searches for test files and repository instruction files, searches for relevant code patterns, and frontend lint/build and JavaScript syntax checks.

### Result

CodeZero created:

```text
D:\Projects\Task Flow\test report.md
```

The initial report stated that:

- The frontend production build passed.
- JavaScript syntax checks passed.
- Lint passed with four warnings.
- No automated unit or integration test suite was configured at that time.
- The root `README.md` was marked `AA` by Git, indicating an unresolved merge/index conflict.

**Lesson:** Ask the coding agent to document findings in the repository, not only explain them in chat.

## 4. Frontend code-quality improvements

I gave CodeZero individual issues from the report and asked it to fix them carefully.

### 4.1 Move date handling out of component rendering

**File:** `client/src/pages/Dashboard.jsx`

**Issue:** The component called `new Date()` directly during rendering.

**Instruction I gave:**

> Review this file and move the date handling into an appropriate React state/effect or stable value.

**What CodeZero changed:**

- Moved the date-label calculation outside the component render.
- Avoided recalculating the date label on each render.

**Verification reported:** Lint and production build passed. Three unrelated warnings remained at that stage. `test report.md` was updated.

### 4.2 Move a reusable helper out of TaskList

**File:** `client/src/components/TaskList.jsx`

**Issue:** The file exported both a React component and helper functions/constants.

**Instruction I gave:**

> Move reusable helper functions and constants into a separate utility file. The application should not be affected by the changes.

**What CodeZero changed:**

- Moved `formatDate` into `client/src/utils/taskUtils.js`.
- Updated `TaskList.jsx` to import the helper.
- Kept the helper's behavior unchanged.
- Left `TaskList.jsx` exporting only the React component.

**Verification reported:** Lint and production build passed. Two unrelated Fast Refresh warnings remained in `TaskForm.jsx` at that stage.

### 4.3 Move shared task constants into a utility file

**File:** `client/src/components/TaskForm.jsx`

**Issue:** The file exported additional helpers/constants along with the component.

**Instruction I gave:**

> First check where they are imported and update the imports accordingly. Don't blindly move functions. Any action should not affect the working of the application.

**What CodeZero changed:**

- Moved `STATUSES` and `PRIORITIES` into `client/src/utils/taskUtils.js`.
- Updated imports in `TaskForm.jsx`, `Dashboard.jsx`, and `Tasks.jsx`.
- Kept `displayDate` and `displayDateTime` in `TaskForm.jsx` because they were only used there.

**Verification reported:** Lint passed with no warnings, production build succeeded, and the test report was updated.

**Lesson:** Before moving a helper or constant, search for all its usages and update every import. Ask the agent to preserve behavior and run lint/build checks after refactoring.

## 5. Resolving the root README Git conflict

### Issue

The root `README.md` appeared as:

```text
README.md: AA
```

This indicated an unresolved Git merge/index conflict.

### Instructions I gave CodeZero

I asked it to inspect the conflict and resolve it without deleting the README. I wanted it to inspect the working-tree README and both Git index versions, identify the current content, preserve useful documentation, and check that conflict markers and unresolved index entries were gone.

### What CodeZero did

- A Git Helper agent was asked to inspect the conflict, but it could not complete the task because the helper was refused the same operation repeatedly.
- CodeZero then compared the README versions directly.
- It retained the current project documentation.
- It added useful troubleshooting information.
- It corrected the project structure to reflect existing route and utility files.
- It staged the resolved README.

### Result

CodeZero reported that the conflict markers were removed, no unresolved index entries remained for `README.md`, and other working-tree changes were left untouched.

**Lesson:** A merge conflict should be inspected and reconciled. Do not simply delete the conflicted file or blindly choose one version.

## 6. Pushing the project to GitHub

### Task I gave CodeZero

I asked it to push the required project files and changes to:

[https://github.com/muthuselvi-20/Task_flow](https://github.com/muthuselvi-20/Task_flow)

### What CodeZero did

It checked Git status, the current branch, differences between local and remote branches, `.gitignore` files, project files to include, and remote branch state. It staged the required changes, synchronized with the remote `main` branch, and pushed.

### Result reported

- The project changes were pushed to `main`.
- Commit: `3de2561`.
- Code, documentation, test report, and resolved README were included.
- Local `.env` files were excluded.
- The local working tree was clean.
- The remote `main` branch pointed to the pushed commit.

**Lesson:** Before pushing, verify that secrets and `.env` files are excluded, check Git status, and confirm that the remote contains the intended commit.

## 7. Planning automated testing

### Task I gave CodeZero

> Perform unit and automated testing for all the files in this repo.

CodeZero first entered a planning workflow instead of immediately changing files.

### Plan it prepared

**Frontend testing**

- Add Vitest and jsdom.
- Add React Testing Library.
- Add tests for frontend utilities and services.
- Add component/page tests for important user interactions.
- Mock API responses where appropriate.

**Backend testing**

- Make the backend application lifecycle testable while preserving normal startup.
- Add a Node test runner script.
- Use Supertest for API integration tests.
- Use an isolated temporary MongoDB test instance.
- Test authentication, validation, role-based access, task and employee operations, work updates, and analytics.

**Documentation**

- Update the root `README.md`.
- Update `docs/06_Testing_Documentation.md`.
- Update `test report.md`.

### Approval workflow

CodeZero submitted the plan for human approval. I reviewed and approved the plan in the CodeZero panel. After approval, the tasks became available in the Tasks panel, and I selected **Run all**.

The approved verification commands were:

```bash
npm --prefix client test -- --run
npm --prefix client run lint
npm --prefix client run build
npm --prefix server test
```

**Lesson:** For a large change such as adding a test suite, use the planning and approval workflow. Review the scope and commands before allowing the agent to execute them.

## 8. Automated tests added

CodeZero worked through the approved tasks in order.

### Frontend

It added automated tests for frontend service logic and rendered pages/components, including important user-facing behavior.

### Backend

It prepared a backend test harness and added API tests for validation, authorization, and HTTP behavior.

### Documentation

It updated:

- `README.md`
- `docs/06_Testing_Documentation.md`
- `test report.md`

### Verification results reported

| Check | Reported result |
|---|---:|
| Frontend automated tests | 16/16 passed |
| Backend automated tests | 10/10 passed |
| Frontend lint | Passed, clean |
| Frontend production build | Passed |

### Testing limitation

CodeZero explicitly reported that successful authenticated workflows which read or write MongoDB were not covered, including task and employee CRUD workflows and analytics.

It recommended running the documented manual checks against a dedicated test database before release.

**Important:** The reported 26 passing tests do not mean every possible application workflow or every source file has been fully tested. The MongoDB-backed authenticated workflows remained a testing gap.

## 9. Updating the root README project structure

### Task I gave CodeZero

> Change the root structure in the README file and make the root structure exactly like the one in the file.

### What CodeZero did

- Inspected the actual repository folders and files.
- Compared the current structure with the README.
- Updated the project tree in the root `README.md`.
- Included test folders and documentation files.
- Omitted generated and ignored folders such as `node_modules` and `dist`.

**Lesson:** The README project tree should represent the actual repository, not an assumed or outdated structure.

## 10. Pushing the latest changes

After the README structure update and automated testing work, I asked CodeZero to push the changes to GitHub.

### Result reported

| Item | Result |
|---|---|
| Branch | `code0/c-users-muthuselvi-code0-plans-task-flow-automated-tests` |
| Commit | `3be2a9e` |
| Remote | GitHub |
| Push | Successful |
| `.code0/` workflow metadata | Remained uncommitted locally |

The automated testing changes and README structure update were pushed to the feature branch. This is separate from the earlier push to `main`.

## 11. Commands and checks used through CodeZero

### Git and repository inspection

```powershell
git status --short
git status -sb
git diff --check
git diff --stat
git branch --show-current
git rev-parse HEAD
```

### Frontend checks

```bash
npm --prefix client test -- --run
npm --prefix client run lint
npm --prefix client run build
```

### Backend checks

```bash
npm --prefix server test
```

### Why these checks matter

| Command | Purpose |
|---|---|
| `git status` | Shows changed, staged, and untracked files. |
| `git diff --check` | Checks for whitespace errors in changes. |
| `npm test` | Runs the configured automated tests. |
| `npm run lint` | Finds code-quality and style issues. |
| `npm run build` | Checks whether the frontend can be built for production. |
| `git diff --stat` | Summarizes the size of the changes. |

## 12. My CodeZero workflow

```text
1. Open the correct project/repository in CodeZero
                    |
                    v
2. Give one clear task with the expected result
                    |
                    v
3. Let CodeZero inspect the existing code
                    |
                    v
4. Review the proposed plan (for larger changes)
                    |
                    v
5. Approve the plan when it is correct
                    |
                    v
6. Run the task or approved task sequence
                    |
                    v
7. Review changed files and the explanation
                    |
                    v
8. Run tests, lint, and build checks
                    |
                    v
9. Review Git status and the final diff
                    |
                    v
10. Commit and push the intended changes
```

For small, focused changes, I asked CodeZero to inspect and fix one issue at a time. For larger work, such as creating an automated test suite, I used the plan approval and task execution workflow.

## 13. Reusable prompts

These prompts are based on the way I used CodeZero and can be adapted for future projects.

### A. Repository review

```text
Review this repository and identify errors, bugs, code-quality
issues, and missing tests.

Run the appropriate checks. Document each finding, its file
location, severity, and recommended change in a separate
report file in the repository.

Do not make code changes yet. Give me the overall report.
```

### B. Safe refactoring

```text
Review the specified file and refactor it to improve code
organization.

Before moving any helper or constant, search for all usages
and imports. Update every affected import.

Preserve existing behavior and avoid unrelated changes.
Run lint and production build checks after the changes.
Report the files changed and verification results.
```

### C. Automated testing

```text
Analyze this repository and prepare a plan to add meaningful
frontend unit/component tests and backend API integration tests.

Use isolated test data. Do not connect tests to the development
or production database.

List the dependencies, files to be added or changed, commands
to run, and limitations. Wait for my approval before implementing.
```

### D. Documentation update

```text
Inspect the actual repository structure and update the project
structure in README.md to match it exactly.

Include relevant source, test, and documentation files.
Exclude generated and ignored folders such as node_modules and dist.

Do not modify application code.
```

### E. Push to GitHub

```text
Review all intended project changes and prepare them for GitHub.

Check the current branch, remote status, staged and unstaged
changes, and .gitignore rules.

Never commit .env files, credentials, or secrets.
Resolve any merge conflicts carefully without deleting useful
content. Verify the final commit and push result.
```

## 14. Important practices I learned

- Give CodeZero a clear task and expected outcome.
- Work on one issue at a time when fixing existing code.
- Ask it to inspect usages before moving shared code.
- State explicitly that existing application behavior must be preserved.
- Ask for a report with file paths and recommended changes.
- Review plans and commands before approving large changes.
- Use automated tests, lint, and production builds together.
- Treat passing tests as evidence for the covered behavior only.
- Check Git status and diffs before committing or pushing.
- Never expose API keys, database credentials, or `.env` files.
- Verify the target branch before pushing to GitHub.
- Keep documentation synchronized with the actual codebase.

## 15. Summary of work completed

| Activity | Main result |
|---|---|
| Initial repository review | Created `test report.md`. |
| Dashboard refactoring | Moved date-label calculation outside component rendering. |
| TaskList refactoring | Moved `formatDate` into `taskUtils.js`. |
| TaskForm refactoring | Moved shared `STATUSES` and `PRIORITIES` constants into `taskUtils.js`. |
| Git conflict resolution | Resolved the root README conflict. |
| First GitHub push | Pushed commit `3de2561` to `main`. |
| Automated testing | Added frontend and backend test foundations and tests. |
| Test verification | 16 frontend and 10 backend tests reported passing. |
| README structure | Updated the root project tree to match the repository. |
| Latest GitHub push | Pushed commit `3be2a9e` to the automated-testing feature branch. |

## 16. Final note

This document records the CodeZero actions and results visible in my project workflow. It is a reference of what I asked the tool to do, how I guided it, and what it reported.

Before relying on a result in a future session, verify the current repository state, branch, commit history, and test output. CodeZero's reported results describe the state at the time those tasks were performed; they do not guarantee that the repository has not changed since then.
