# Requirements

## Roles

### Manager

- Create, edit, assign, and delete tasks.
- Create and delete employee accounts.
- View team task data, analytics, employee performance, and work updates.
- Update personal profile and password.

### Employee

- View only tasks assigned to their account.
- Update task status and progress, add comments, and report work.
- View personal analytics and task history.
- Update personal profile and password.

## Functional requirements

- Sign-in accepts a username and password. Usernames are normalized to lowercase.
- Sessions use an HTTP-only cookie and expire after eight hours.
- Tasks support `Todo`, `In Progress`, `Review`, and `Done` statuses and `Low`, `Medium`, `High`, and `Urgent` priorities.
- A task may have a start date, due date, project, labels, progress, and history.
- Task start dates cannot be later than due dates. Progress is an integer from 0 to 100.
- Completing a task sets progress to 100 and records its completion time.
- Deleting an employee keeps their tasks and history but removes their assignment.
- Employee reports are scoped to the signed-in employee.

## Validation and limits

- Employee usernames: 3–30 lowercase letters, digits, dots, underscores, or hyphens.
- Temporary and changed passwords: at least 10 characters; bootstrap manager password: at least 12.
- Task title: at most 120 characters; description: at most 5,000; project: at most 100.
- Task comments: non-empty and at most 2,000 characters.
- JSON request bodies are limited to 100 KB.

## Operational and security requirements

- Configure a MongoDB URI, a private JWT secret of at least 32 characters, and the correct client origin.
- Use HTTPS for production and set `CLIENT_ORIGIN` to the deployed frontend origin.
- Keep environment files and credentials private.
- The API enforces authorization; hiding frontend controls is not a security boundary.
- A database outage must be reported as service unavailable rather than appearing as a successful health check.
