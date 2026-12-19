# Database Design

MongoDB stores three Mongoose collections. Mongoose timestamps add `createdAt` and `updatedAt` to user and task records, and to work updates.

## User

| Field | Description |
| --- | --- |
| `username` | Required, unique, lowercase, trimmed |
| `name` | Required display name |
| `department` | Required department |
| `role` | `manager` or `employee` |
| `contactNumber` | Optional, defaults to an empty string |
| `passwordHash` | Required bcrypt hash; excluded from normal queries |

## Task

| Field | Description |
| --- | --- |
| `title`, `description` | Task text |
| `status`, `priority` | Validated task status and priority |
| `startDate`, `dueDate` | Date strings in `YYYY-MM-DD` form |
| `progress` | Integer from 0 to 100 |
| `project`, `labels` | Optional project name and label list |
| `completedAt` | Completion timestamp or `null` |
| `owner` | Optional reference to the assigned `User`; indexed |
| `history` | Embedded task events |

Task history events store an actor reference and name, event type, details, and timestamp. History is capped at the most recent 100 events per task.

## WorkUpdate

Work updates reference an employee and task and store the employee name, task title, message, and timestamps. The employee reference is indexed.

## Relationships and deletion behavior

- A task's `owner` references a user with the employee role.
- A work update references its employee and task.
- Deleting an employee does not delete tasks or their histories. The API records an unassignment event and clears each task's owner before deleting the user.
- Task and work-update history keep display names and titles so the audit information remains useful.

## Indexes

- `User.username` has a unique index.
- `Task.owner` and `WorkUpdate.employee` have indexes for employee-scoped queries.
