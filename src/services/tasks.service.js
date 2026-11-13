import { db, executeTransaction } from '../db-config/mysql-config.js';
import { generateTaskId } from '../utils/common.js';

const DEFAULT_TASK_TYPE = 'STORY';
const DEFAULT_PRIORITY = 'MEDIUM';

export class TaskCreationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'TaskCreationError';
    this.statusCode = statusCode;
  }
}

const isProvided = (value) =>
  value !== undefined && value !== null && value !== '';

const isValidDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const validateTaskInput = (input) => {
  const taskName =
    typeof input.taskName === 'string' ? input.taskName.trim() : '';

  if (!taskName || taskName.length > 150) {
    throw new TaskCreationError(
      'taskName is required and must be 150 characters or fewer',
    );
  }
  if (!isProvided(input.projectId)) {
    throw new TaskCreationError('projectId is required');
  }
  if (
    isProvided(input.description) &&
    (typeof input.description !== 'string' || input.description.length > 5000)
  ) {
    throw new TaskCreationError('description must be 5000 characters or fewer');
  }
  if (isProvided(input.startDate) && !isValidDate(input.startDate)) {
    throw new TaskCreationError(
      'startDate must be a valid date in YYYY-MM-DD format',
    );
  }
  if (isProvided(input.endDate) && !isValidDate(input.endDate)) {
    throw new TaskCreationError(
      'endDate must be a valid date in YYYY-MM-DD format',
    );
  }
  if (
    isProvided(input.startDate) &&
    isProvided(input.endDate) &&
    input.startDate > input.endDate
  ) {
    throw new TaskCreationError('startDate must be on or before endDate');
  }

  return { ...input, taskName };
};

const findIdByIdentifier = async (
  connection,
  { table, identifier, scopeColumn, scopeValue, notFoundMessage },
) => {
  const identifierColumn = /^\d+$/.test(String(identifier)) ? 'id' : 'public_id';
  const [rows] = await connection.query(
    `SELECT id FROM ${table}
     WHERE ${scopeColumn} = ? AND ${identifierColumn} = ?
     LIMIT 1`,
    [scopeValue, identifier],
  );
  if (!rows.length) {
    throw new TaskCreationError(notFoundMessage, 404);
  }
  return rows[0].id;
};

const findCatalogId = async (
  connection,
  { table, nameColumn, id, name, defaultName, fieldName },
) => {
  const hasProvidedValue = isProvided(id) || isProvided(name);
  const lookup = isProvided(id) ? id : isProvided(name) ? name : defaultName;
  const lookupColumn = /^\d+$/.test(String(lookup)) ? 'id' : nameColumn;
  const comparison =
    lookupColumn === 'id' ? `${lookupColumn} = ?` : `UPPER(${lookupColumn}) = UPPER(?)`;
  const [rows] = await connection.query(
    `SELECT id FROM ${table} WHERE ${comparison} LIMIT 1`,
    [lookup],
  );

  if (!rows.length) {
    const message = hasProvidedValue
      ? `Invalid ${fieldName}`
      : `Task configuration is missing the default ${fieldName}`;
    throw new TaskCreationError(message, hasProvidedValue ? 400 : 409);
  }
  return rows[0].id;
};

const findProjectStatusId = async (
  connection,
  projectId,
  status,
  statusId,
) => {
  const hasProvidedStatus = isProvided(status) || isProvided(statusId);
  if (hasProvidedStatus) {
    const lookup = isProvided(statusId) ? statusId : status;
    const lookupColumn = /^\d+$/.test(String(lookup)) ? 'id' : 'status_name';
    const comparison =
      lookupColumn === 'id'
        ? 'id = ?'
        : 'UPPER(status_name) = UPPER(?)';
    const [statuses] = await connection.query(
      `SELECT id FROM project_statuses
       WHERE project_id = ? AND is_active = TRUE AND ${comparison}
       LIMIT 1`,
      [projectId, lookup],
    );
    if (!statuses.length) {
      throw new TaskCreationError('Invalid status for this project');
    }
    return statuses[0].id;
  }

  const [statuses] = await connection.query(
    `SELECT id FROM project_statuses
     WHERE project_id = ? AND is_active = TRUE
     ORDER BY is_default DESC, display_order ASC, id ASC
     LIMIT 1`,
    [projectId],
  );
  if (statuses.length) {
    return statuses[0].id;
  }

  await connection.query(
    `INSERT INTO project_statuses (
       project_id, status_name, status_category, description, is_default
     ) VALUES (?, 'To Do', 'TODO', 'Default task status', TRUE)
     ON DUPLICATE KEY UPDATE is_active = TRUE, is_default = TRUE`,
    [projectId],
  );
  const [defaultStatuses] = await connection.query(
    `SELECT id FROM project_statuses
     WHERE project_id = ? AND status_name = 'To Do' AND is_active = TRUE
     LIMIT 1`,
    [projectId],
  );
  if (!defaultStatuses.length) {
    throw new TaskCreationError(
      'Could not set up a default status for this project',
      409,
    );
  }
  return defaultStatuses[0].id;
};

const findAssigneeId = async (connection, tenantId, assigneeId) => {
  if (!isProvided(assigneeId)) {
    return null;
  }
  return findIdByIdentifier(connection, {
    table: 'users',
    identifier: assigneeId,
    scopeColumn: 'tenant_id',
    scopeValue: tenantId,
    notFoundMessage: 'Assignee not found in this tenant',
  });
};

const findParentTaskId = async (
  connection,
  tenantId,
  projectId,
  parentTaskId,
) => {
  if (!isProvided(parentTaskId)) {
    return null;
  }
  const identifierColumn = /^\d+$/.test(String(parentTaskId))
    ? 'id'
    : 'public_id';
  const [tasks] = await connection.query(
    `SELECT id FROM tasks
     WHERE tenant_id = ? AND project_id = ? AND ${identifierColumn} = ?
     LIMIT 1`,
    [tenantId, projectId, parentTaskId],
  );
  if (!tasks.length) {
    throw new TaskCreationError('Parent task not found in this project');
  }
  return tasks[0].id;
};

const insertTask = async (
  connection,
  { input, tenantId, userId, projectId, parentTaskId, taskTypeId, priorityId, statusId, assigneeId },
) => {
  const [result] = await connection.query(
    `INSERT INTO tasks (
      public_id, tenant_id, project_id, parent_task_id, task_name,
      task_type_id, priority_id, status_id, assignee_id, created_by,
      description, start_date, end_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      generateTaskId(),
      tenantId,
      projectId,
      parentTaskId,
      input.taskName,
      taskTypeId,
      priorityId,
      statusId,
      assigneeId,
      userId,
      isProvided(input.description) ? input.description : null,
      isProvided(input.startDate) ? input.startDate : null,
      isProvided(input.endDate) ? input.endDate : null,
    ],
  );

  const [tasks] = await connection.query(
    `SELECT
       t.id AS taskDatabaseId,
       t.public_id AS taskId,
       t.task_name AS taskName,
       t.description AS taskDescription,
       tt.type_name AS taskType,
       pri.priority_name AS priority,
       ps.status_name AS status,
       t.assignee_id AS assigneeId,
       DATE_FORMAT(t.start_date, '%Y-%m-%d') AS startDate,
       DATE_FORMAT(t.end_date, '%Y-%m-%d') AS endDate,
       t.created_at AS createdAt
     FROM tasks t
     INNER JOIN app_task_types tt ON tt.id = t.task_type_id
     INNER JOIN app_priorities pri ON pri.id = t.priority_id
     INNER JOIN project_statuses ps ON ps.id = t.status_id
     WHERE t.id = ? AND t.tenant_id = ?`,
    [result.insertId, tenantId],
  );
  if (!tasks.length) {
    throw new Error('Task was created but could not be fetched');
  }
  return tasks[0];
};

export const createTaskRecord = async ({ input, tenantId, userId }) => {
  if (!tenantId || !userId) {
    throw new TaskCreationError(
      'Authenticated tenant and user are required',
      401,
    );
  }
  const validatedInput = validateTaskInput(input ?? {});

  return executeTransaction(async (connection) => {
    const projectId = await findIdByIdentifier(connection, {
      table: 'projects',
      identifier: validatedInput.projectId,
      scopeColumn: 'tenant_id',
      scopeValue: tenantId,
      notFoundMessage: 'Project not found',
    });

    const [existingTasks] = await connection.query(
      `SELECT id FROM tasks
       WHERE tenant_id = ? AND LOWER(TRIM(task_name)) = LOWER(?)
       LIMIT 1`,
      [tenantId, validatedInput.taskName],
    );
    if (existingTasks.length) {
      throw new TaskCreationError(
        'A task with this name already exists in this tenant',
        409,
      );
    }

    const [users] = await connection.query(
      'SELECT id FROM users WHERE id = ? AND tenant_id = ? LIMIT 1',
      [userId, tenantId],
    );
    if (!users.length) {
      throw new TaskCreationError(
        'Authenticated user not found in this tenant',
        401,
      );
    }

    const taskTypeId = await findCatalogId(connection, {
      table: 'app_task_types',
      nameColumn: 'type_name',
      id: validatedInput.taskTypeId,
      name: validatedInput.taskType,
      defaultName: DEFAULT_TASK_TYPE,
      fieldName: 'taskType',
    });
    const priorityId = await findCatalogId(connection, {
      table: 'app_priorities',
      nameColumn: 'priority_name',
      id: validatedInput.priorityId,
      name: validatedInput.priority,
      defaultName: DEFAULT_PRIORITY,
      fieldName: 'priority',
    });
    const statusId = await findProjectStatusId(
      connection,
      projectId,
      validatedInput.status,
      validatedInput.statusId,
    );
    const assigneeId = await findAssigneeId(
      connection,
      tenantId,
      validatedInput.assigneeId,
    );
    const parentTaskId = await findParentTaskId(
      connection,
      tenantId,
      projectId,
      validatedInput.parentTaskId,
    );

    return insertTask(connection, {
      input: validatedInput,
      tenantId,
      userId,
      projectId,
      parentTaskId,
      taskTypeId,
      priorityId,
      statusId,
      assigneeId,
    });
  });
};
