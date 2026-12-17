import { Trash2 } from 'lucide-react';

export default function EmployeeCard({ employee, onDelete, deleting = false, deleteDisabled = false }) {
  return (
    <article className="employee-card">
      <div className="employee-card-heading">
        <h3>{employee.name}</h3>
        {onDelete && (
          <button
            type="button"
            className="employee-delete"
            aria-label={deleting ? `Deleting ${employee.name}` : `Delete ${employee.name}`}
            title="Delete employee"
            disabled={deleteDisabled}
            onClick={() => onDelete(employee)}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <dl>
        <div><dt>Username</dt><dd>{employee.username}</dd></div>
        <div><dt>Department</dt><dd>{employee.department}</dd></div>
        <div><dt>Role</dt><dd>{employee.role}</dd></div>
        <div><dt>Contact number</dt><dd>{employee.contactNumber || 'Not provided'}</dd></div>
      </dl>
    </article>
  );
}
