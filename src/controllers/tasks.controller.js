import { ReS, ReE } from '../utils/Res.utils.js';
import { db, executeTransaction } from '../db-config/mysql-config.js';
import { generateTaskId } from '../utils/common.js';

const taskError = (message, statusCode = 400) =>
  Object.assign(new Error(message), { statusCode });

const isProvided = (value) =>
  value !== undefined && value !== null && value !== '';

const parseJsonValue = (value) => {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const normalizeDateTime = (value, fieldName) => {
  if (typeof value !== 'string') {
    throw taskError(`${fieldName} must be a valid date and time`);
  }
  const normalized = value.replace('T', ' ');
  const dateTime = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?::\d{2})?$/.test(normalized)
    ? `${normalized.length === 16 ? `${normalized}:00` : normalized}`
    : '';
  if (!dateTime || Number.isNaN(new Date(dateTime.replace(' ', 'T')).getTime())) {
    throw taskError(`${fieldName} must be a valid date and time`);
  }
  return dateTime;
};

const isValidDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
};

const findReferenceId = async ({
  connection,
  table,
  nameColumn,
  name,
  id,
  defaultName,
  fieldName,
}) => {
  const lookup = isProvided(id) ? id : isProvided(name) ? name : defaultName;
  const useId = /^\d+$/.test(String(lookup));
  const [rows] = await connection.query(
    `SELECT id FROM ${table}
     WHERE ${useId ? 'id = ?' : `UPPER(${nameColumn}) = UPPER(?)`}
     LIMIT 1`,
    [lookup],
  );
  if (!rows.length) {
    throw taskError(
      isProvided(id) || isProvided(name)
        ? `Invalid ${fieldName}`
        : `Task configuration is missing the default ${fieldName}`,
      isProvided(id) || isProvided(name) ? 400 : 409,
    );
  }
  return rows[0].id;
};

const findProjectStatusId = async (connection, projectId, status, statusId) => {
  if (isProvided(status) || isProvided(statusId)) {
    const lookup = isProvided(statusId) ? statusId : status;
    const useId = /^\d+$/.test(String(lookup));
    const [statuses] = await connection.query(
      `SELECT id FROM project_statuses
       WHERE project_id = ? AND is_active = TRUE
         AND ${useId ? 'id = ?' : 'UPPER(status_name) = UPPER(?)'}
       LIMIT 1`,
      [projectId, lookup],
    );
    if (!statuses.length) {
      throw taskError('Invalid status for this project');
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

  // Tasks require a status in the schema. Set up a default only for projects
  // that do not have any active statuses yet.
  await connection.query(
    `INSERT INTO project_statuses (
       project_id, status_name, status_category, description, is_default
     ) VALUES (?, 'To Do', 'TODO', 'Default task status', TRUE)
     ON DUPLICATE KEY UPDATE
       is_active = TRUE,
       is_default = TRUE`,
    [projectId],
  );
  const [defaultStatuses] = await connection.query(
    `SELECT id FROM project_statuses
     WHERE project_id = ? AND status_name = 'To Do' AND is_active = TRUE
     LIMIT 1`,
    [projectId],
  );
  if (!defaultStatuses.length) {
    throw taskError('Could not set up a default status for this project', 409);
  }
  return defaultStatuses[0].id;
};

const findTaskRecord = async (connection, taskId, tenantId) => {
  const identifier = String(taskId ?? '');
  if (!identifier) return null;

  const [tasks] = await connection.query(
    `SELECT id, project_id AS projectId
     FROM tasks
     WHERE tenant_id = ? AND (id = ? OR public_id = ?)
     LIMIT 1`,
    [tenantId, identifier, identifier],
  );
  return tasks[0] ?? null;
};

const fetchTaskDetails = async (connection, taskDatabaseId, tenantId) => {
  const [tasks] = await connection.query(
    `SELECT
       t.id AS taskId,
       t.public_id AS taskKey,
       t.task_name AS taskName,
       t.description,
       t.project_id AS projectId,
       p.project_name AS projectName,
       pri.priority_name AS priority,
       ps.status_name AS status,
       t.assignee_id AS assigneeId,
       t.labels,
       t.extra_fields AS extraFields,
       CASE
         WHEN assignee.id IS NULL THEN NULL
         ELSE JSON_OBJECT(
           'id', assignee.id,
           'name', CONCAT(assignee.first_name, ' ', assignee.last_name)
         )
       END AS assignee,
       t.created_by AS reporterId,
       CASE
         WHEN reporter.id IS NULL THEN NULL
         ELSE JSON_OBJECT(
           'id', reporter.id,
           'name', CONCAT(reporter.first_name, ' ', reporter.last_name)
         )
       END AS reporter,
       DATE_FORMAT(t.start_date, '%Y-%m-%d') AS startDate,
       DATE_FORMAT(t.end_date, '%Y-%m-%d') AS endDate,
       DATE_FORMAT(t.end_date, '%Y-%m-%d') AS dueDate,
       DATE_FORMAT(t.created_at, '%Y-%m-%dT%H:%i') AS createdAt,
       DATE_FORMAT(t.updated_at, '%Y-%m-%dT%H:%i') AS updatedAt
     FROM tasks t
     INNER JOIN projects p
       ON p.id = t.project_id AND p.tenant_id = t.tenant_id
     LEFT JOIN app_priorities pri ON pri.id = t.priority_id
     LEFT JOIN project_statuses ps ON ps.id = t.status_id
     LEFT JOIN users assignee
       ON assignee.id = t.assignee_id AND assignee.tenant_id = t.tenant_id
     LEFT JOIN users reporter
       ON reporter.id = t.created_by AND reporter.tenant_id = t.tenant_id
     WHERE t.id = ? AND t.tenant_id = ?
     LIMIT 1`,
    [taskDatabaseId, tenantId],
  );
  if (!tasks.length) return null;

  const [subtasks] = await connection.query(
    `SELECT id AS taskId, task_name AS taskName
     FROM tasks
     WHERE tenant_id = ? AND parent_task_id = ?
     ORDER BY created_at ASC, id ASC`,
    [tenantId, taskDatabaseId],
  );
  const [statuses] = await connection.query(
    `SELECT status_name AS value
     FROM project_statuses
     WHERE project_id = ? AND is_active = TRUE
     ORDER BY is_default DESC, display_order ASC, id ASC`,
    [tasks[0].projectId],
  );
  const [priorities] = await connection.query(
    `SELECT priority_name AS value
     FROM app_priorities
     ORDER BY id ASC`,
  );

  return {
    ...tasks[0],
    labels: parseJsonValue(tasks[0].labels) ?? [],
    extraFields: parseJsonValue(tasks[0].extraFields) ?? {},
    subtasks,
    statusOptions: statuses.map((status) => status.value),
    priorityOptions: priorities.map((priority) => priority.value),
  };
};

const writeTaskHistory = async (
  connection,
  { taskId, userId, fieldName, oldValue, newValue },
) => {
  await connection.query(
    `INSERT INTO tasks_history
       (task_id, user_id, action_type, field_name, old_value, new_value)
     VALUES (?, ?, 'FIELD_UPDATED', ?, ?, ?)`,
    [taskId, userId, fieldName, oldValue ?? null, newValue ?? null],
  );
};

export const createTask = async (req, res) => {
  try {
    const {
      projectId,
      parentTaskId,
      taskName,
      taskType,
      taskTypeId,
      priority,
      priorityId,
      status,
      statusId,
      assigneeId,
      description,
      startDate,
      endDate,
    } = req.body ?? {};
    const tenantId = req.tenantId;
    const userId = req.userId;
    const name = typeof taskName === 'string' ? taskName.trim() : '';

    if (!tenantId || !userId) {
      throw taskError('Authenticated tenant and user are required', 401);
    }
    if (!isProvided(projectId)) {
      throw taskError('projectId is required');
    }
    if (!name || name.length > 150) {
      throw taskError(
        'taskName is required and must be 150 characters or fewer',
      );
    }
    if (
      isProvided(description) &&
      (typeof description !== 'string' || description.length > 5000)
    ) {
      throw taskError('description must be 5000 characters or fewer');
    }
    if (isProvided(startDate) && !isValidDate(startDate)) {
      throw taskError('startDate must be a valid date in YYYY-MM-DD format');
    }
    if (isProvided(endDate) && !isValidDate(endDate)) {
      throw taskError('endDate must be a valid date in YYYY-MM-DD format');
    }
    if (isProvided(startDate) && isProvided(endDate) && startDate > endDate) {
      throw taskError('startDate must be on or before endDate');
    }

    const task = await executeTransaction(async (connection) => {
      const projectIdentifierIsNumeric = /^\d+$/.test(String(projectId));
      const [projects] = await connection.query(
        `SELECT id FROM projects
         WHERE tenant_id = ? AND ${projectIdentifierIsNumeric ? 'id = ?' : 'public_id = ?'}
         LIMIT 1`,
        [tenantId, projectId],
      );
      if (!projects.length) {
        throw taskError('Project not found', 404);
      }
      const projectDatabaseId = projects[0].id;

      const [existingTasks] = await connection.query(
        `SELECT id FROM tasks
         WHERE tenant_id = ? AND LOWER(TRIM(task_name)) = LOWER(?)
         LIMIT 1`,
        [tenantId, name],
      );
      if (existingTasks.length) {
        throw taskError(
          'A task with this name already exists in this tenant',
          409,
        );
      }

      const [users] = await connection.query(
        'SELECT id FROM users WHERE id = ? AND tenant_id = ? LIMIT 1',
        [userId, tenantId],
      );
      if (!users.length) {
        throw taskError('Authenticated user not found in this tenant', 401);
      }

      const taskTypeDatabaseId = await findReferenceId({
        connection,
        table: 'app_task_types',
        nameColumn: 'type_name',
        name: taskType,
        id: taskTypeId,
        defaultName: 'STORY',
        fieldName: 'taskType',
      });
      const priorityDatabaseId = await findReferenceId({
        connection,
        table: 'app_priorities',
        nameColumn: 'priority_name',
        name: priority,
        id: priorityId,
        defaultName: 'MEDIUM',
        fieldName: 'priority',
      });
      const statusDatabaseId = await findProjectStatusId(
        connection,
        projectDatabaseId,
        status,
        statusId,
      );

      let assigneeDatabaseId = null;
      if (isProvided(assigneeId)) {
        const assigneeIsNumeric = /^\d+$/.test(String(assigneeId));
        const [assignees] = await connection.query(
          `SELECT id FROM users
           WHERE tenant_id = ? AND ${assigneeIsNumeric ? 'id = ?' : 'public_id = ?'}
           LIMIT 1`,
          [tenantId, assigneeId],
        );
        if (!assignees.length) {
          throw taskError('Assignee not found in this tenant');
        }
        assigneeDatabaseId = assignees[0].id;
      }

      let parentTaskDatabaseId = null;
      if (isProvided(parentTaskId)) {
        const parentIsNumeric = /^\d+$/.test(String(parentTaskId));
        const [parentTasks] = await connection.query(
          `SELECT id FROM tasks
           WHERE tenant_id = ? AND project_id = ?
             AND ${parentIsNumeric ? 'id = ?' : 'public_id = ?'}
           LIMIT 1`,
          [tenantId, projectDatabaseId, parentTaskId],
        );
        if (!parentTasks.length) {
          throw taskError('Parent task not found in this project');
        }
        parentTaskDatabaseId = parentTasks[0].id;
      }

      const taskPublicId = generateTaskId();
      const [result] = await connection.query(
        `INSERT INTO tasks (
          public_id, tenant_id, project_id, parent_task_id, task_name,
          task_type_id, priority_id, status_id, assignee_id, created_by,
          description, start_date, end_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          taskPublicId,
          tenantId,
          projectDatabaseId,
          parentTaskDatabaseId,
          name,
          taskTypeDatabaseId,
          priorityDatabaseId,
          statusDatabaseId,
          assigneeDatabaseId,
          userId,
          isProvided(description) ? description : null,
          isProvided(startDate) ? startDate : null,
          isProvided(endDate) ? endDate : null,
        ],
      );

      const [createdTasks] = await connection.query(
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
      if (!createdTasks.length) {
        throw new Error('Task was created but could not be fetched');
      }
      await connection.query(
        `INSERT INTO tasks_history
           (task_id, user_id, action_type, field_name, new_value)
         VALUES (?, ?, 'TASK_CREATED', 'taskName', ?)`,
        [result.insertId, userId, name],
      );
      return createdTasks[0];
    });

    return ReS(res, {
      status: true,
      statusCode: 201,
      statusMessage: 'Task created successfully',
      data: {
        taskdata: task,
      },
    });
  } catch (error) {
    const statusCode = error.statusCode ?? 500;
    if (statusCode === 500) {
      console.error('Failed to create task:', error);
    }
    return ReE(res, {
      statusCode,
      statusMessage:
        statusCode === 500 ? 'Failed to create task' : error.message,
      error: statusCode === 500 ? error.message : {},
    });
  }
};

export const getAllTasks = async (req, res) => {
  try {
    ReS(res, {
      status: true,
      statusCode: 200,
      statusMessage: 'All tasks fetched successfully',
      data: {
        taskdata: [],
      },
    });
  } catch (error) {
    ReE(res, {
      error: error,
    });
  }
};

export const getTaskById = async (req, res) => {
  try {
    const taskRecord = await findTaskRecord(db, req.params.id, req.tenantId);
    if (!taskRecord) {
      return ReE(res, { statusCode: 404, statusMessage: 'Task not found' });
    }
    const task = await fetchTaskDetails(db, taskRecord.id, req.tenantId);
    ReS(res, {
      status: true,
      statusCode: 200,
      statusMessage: 'Task fetched successfully',
      data: {
        taskdata: task,
      },
    });
  } catch (error) {
    console.error('Failed to fetch task:', error);
    ReE(res, {
      statusCode: 500,
      statusMessage: 'Failed to fetch task',
    });
  }
};

export const updateTask = async (req, res) => {
  try {
    const task = await executeTransaction(async (connection) => {
      const taskRecord = await findTaskRecord(
        connection,
        req.params.id,
        req.tenantId,
      );
      if (!taskRecord) throw taskError('Task not found', 404);

      const changes = req.body ?? {};
      const assignments = [];
      const values = [];
      const history = [];
      const addChange = (column, fieldName, oldValue, newValue) => {
        assignments.push(`${column} = ?`);
        values.push(newValue);
        history.push({ fieldName, oldValue, newValue });
      };

      if (Object.prototype.hasOwnProperty.call(changes, 'taskName')) {
        const taskName = typeof changes.taskName === 'string'
          ? changes.taskName.trim()
          : '';
        if (!taskName || taskName.length > 150) {
          throw taskError('taskName is required and must be 150 characters or fewer');
        }
        const [current] = await connection.query(
          'SELECT task_name AS taskName FROM tasks WHERE id = ? AND tenant_id = ?',
          [taskRecord.id, req.tenantId],
        );
        if (current[0].taskName !== taskName) {
          addChange('task_name', 'taskName', current[0].taskName, taskName);
        }
      }

      if (Object.prototype.hasOwnProperty.call(changes, 'description')) {
        const description = changes.description;
        if (
          description !== null &&
          (typeof description !== 'string' || description.length > 5000)
        ) {
          throw taskError('description must be 5000 characters or fewer');
        }
        const [current] = await connection.query(
          'SELECT description FROM tasks WHERE id = ? AND tenant_id = ?',
          [taskRecord.id, req.tenantId],
        );
        if (current[0].description !== description) {
          addChange('description', 'description', current[0].description, description);
        }
      }

      if (Object.prototype.hasOwnProperty.call(changes, 'priority')) {
        const priorityId = await findReferenceId({
          connection,
          table: 'app_priorities',
          nameColumn: 'priority_name',
          name: changes.priority,
          fieldName: 'priority',
        });
        const [current] = await connection.query(
          `SELECT pri.priority_name AS priority
           FROM tasks t INNER JOIN app_priorities pri ON pri.id = t.priority_id
           WHERE t.id = ? AND t.tenant_id = ?`,
          [taskRecord.id, req.tenantId],
        );
        if (String(current[0].priority).toUpperCase() !== String(changes.priority).toUpperCase()) {
          addChange('priority_id', 'priority', current[0].priority, changes.priority);
          values[values.length - 1] = priorityId;
        } else {
          assignments.pop();
          values.pop();
        }
      }

      if (Object.prototype.hasOwnProperty.call(changes, 'status')) {
        const statusId = await findProjectStatusId(
          connection,
          taskRecord.projectId,
          changes.status,
        );
        const [current] = await connection.query(
          `SELECT ps.status_name AS status
           FROM tasks t INNER JOIN project_statuses ps ON ps.id = t.status_id
           WHERE t.id = ? AND t.tenant_id = ?`,
          [taskRecord.id, req.tenantId],
        );
        if (String(current[0].status).toUpperCase() !== String(changes.status).toUpperCase()) {
          addChange('status_id', 'status', current[0].status, changes.status);
          values[values.length - 1] = statusId;
        } else {
          assignments.pop();
          values.pop();
        }
      }

      if (Object.prototype.hasOwnProperty.call(changes, 'assigneeId')) {
        let assigneeId = null;
        if (isProvided(changes.assigneeId)) {
          const userIdentifier = String(changes.assigneeId);
          const [assignees] = await connection.query(
            `SELECT id FROM users
             WHERE tenant_id = ?
               AND ${/^\d+$/.test(userIdentifier) ? 'id = ?' : 'public_id = ?'}
             LIMIT 1`,
            [req.tenantId, userIdentifier],
          );
          if (!assignees.length) throw taskError('Assignee not found in this tenant');
          assigneeId = assignees[0].id;
        }
        const [current] = await connection.query(
          'SELECT assignee_id AS assigneeId FROM tasks WHERE id = ? AND tenant_id = ?',
          [taskRecord.id, req.tenantId],
        );
        if (String(current[0].assigneeId ?? '') !== String(assigneeId ?? '')) {
          addChange('assignee_id', 'assignee', current[0].assigneeId, assigneeId);
        }
      }

      if (Object.prototype.hasOwnProperty.call(changes, 'reporterId')) {
        const reporterIdentifier = String(changes.reporterId ?? '');
        const [reporters] = await connection.query(
          `SELECT id FROM users
           WHERE tenant_id = ?
             AND ${/^\d+$/.test(reporterIdentifier) ? 'id = ?' : 'public_id = ?'}
           LIMIT 1`,
          [req.tenantId, reporterIdentifier],
        );
        if (!reporters.length) throw taskError('Reporter not found in this tenant');
        const [current] = await connection.query(
          'SELECT created_by AS reporterId FROM tasks WHERE id = ? AND tenant_id = ?',
          [taskRecord.id, req.tenantId],
        );
        if (String(current[0].reporterId) !== String(reporters[0].id)) {
          addChange('created_by', 'reporter', current[0].reporterId, reporters[0].id);
        }
      }

      for (const field of ['startDate', 'endDate', 'dueDate']) {
        if (!Object.prototype.hasOwnProperty.call(changes, field)) continue;
        const value = changes[field] || null;
        if (value !== null && !isValidDate(value)) {
          throw taskError(`${field} must be a valid date in YYYY-MM-DD format`);
        }
        const column = field === 'startDate' ? 'start_date' : 'end_date';
        const historyField = field === 'dueDate' ? 'dueDate' : field;
        const [current] = await connection.query(
          `SELECT DATE_FORMAT(${column}, '%Y-%m-%d') AS fieldValue
           FROM tasks WHERE id = ? AND tenant_id = ?`,
          [taskRecord.id, req.tenantId],
        );
        if (current[0].fieldValue !== value) {
          addChange(column, historyField, current[0].fieldValue, value);
        }
      }

      if (
        ['startDate', 'endDate', 'dueDate'].some((field) =>
          Object.prototype.hasOwnProperty.call(changes, field),
        )
      ) {
        const [current] = await connection.query(
          `SELECT DATE_FORMAT(start_date, '%Y-%m-%d') AS startDate,
                  DATE_FORMAT(end_date, '%Y-%m-%d') AS endDate
           FROM tasks WHERE id = ? AND tenant_id = ?`,
          [taskRecord.id, req.tenantId],
        );
        const startDate = Object.prototype.hasOwnProperty.call(changes, 'startDate')
          ? changes.startDate || null
          : current[0].startDate;
        const endDate = Object.prototype.hasOwnProperty.call(changes, 'dueDate')
          ? changes.dueDate || null
          : Object.prototype.hasOwnProperty.call(changes, 'endDate')
            ? changes.endDate || null
            : current[0].endDate;
        if (startDate && endDate && startDate > endDate) {
          throw taskError('startDate must be on or before endDate');
        }
      }

      if (Object.prototype.hasOwnProperty.call(changes, 'labels')) {
        if (
          !Array.isArray(changes.labels) ||
          changes.labels.some((label) => typeof label !== 'string')
        ) {
          throw taskError('labels must be an array of strings');
        }
        const labels = changes.labels.map((label) => label.trim()).filter(Boolean);
        const [current] = await connection.query(
          'SELECT labels FROM tasks WHERE id = ? AND tenant_id = ?',
          [taskRecord.id, req.tenantId],
        );
        const oldLabels = parseJsonValue(current[0].labels) ?? [];
        if (JSON.stringify(oldLabels) !== JSON.stringify(labels)) {
          addChange('labels', 'labels', JSON.stringify(oldLabels), JSON.stringify(labels));
        }
      }

      if (Object.prototype.hasOwnProperty.call(changes, 'extraFields')) {
        if (
          typeof changes.extraFields !== 'object' ||
          changes.extraFields === null ||
          Array.isArray(changes.extraFields)
        ) {
          throw taskError('extraFields must be an object');
        }
        const [current] = await connection.query(
          'SELECT extra_fields AS extraFields FROM tasks WHERE id = ? AND tenant_id = ?',
          [taskRecord.id, req.tenantId],
        );
        const oldFields = parseJsonValue(current[0].extraFields) ?? {};
        const serializedFields = JSON.stringify(changes.extraFields);
        if (JSON.stringify(oldFields) !== serializedFields) {
          addChange(
            'extra_fields',
            'extraFields',
            JSON.stringify(oldFields),
            serializedFields,
          );
        }
      }

      for (const field of ['createdAt', 'updatedAt']) {
        if (!Object.prototype.hasOwnProperty.call(changes, field)) continue;
        const value = normalizeDateTime(changes[field], field);
        const column = field === 'createdAt' ? 'created_at' : 'updated_at';
        const [current] = await connection.query(
          `SELECT DATE_FORMAT(${column}, '%Y-%m-%d %H:%i:%s') AS fieldValue
           FROM tasks WHERE id = ? AND tenant_id = ?`,
          [taskRecord.id, req.tenantId],
        );
        if (current[0].fieldValue !== value) {
          addChange(column, field, current[0].fieldValue, value);
        }
      }

      if (assignments.length) {
        await connection.query(
          `UPDATE tasks SET ${assignments.join(', ')}
           WHERE id = ? AND tenant_id = ?`,
          [...values, taskRecord.id, req.tenantId],
        );
      }
      for (const item of history) {
        await writeTaskHistory(connection, {
          taskId: taskRecord.id,
          userId: req.userId,
          ...item,
        });
      }
      return fetchTaskDetails(connection, taskRecord.id, req.tenantId);
    });

    ReS(res, {
      status: true,
      statusCode: 200,
      statusMessage: 'Task updated successfully',
      data: {
        taskdata: task,
      },
    });
  } catch (error) {
    const statusCode = error.statusCode ?? 500;
    if (statusCode === 500) console.error('Failed to update task:', error);
    ReE(res, {
      statusCode,
      statusMessage: statusCode === 500 ? 'Failed to update task' : error.message,
    });
  }
};

export const getTaskComments = async (req, res) => {
  try {
    const taskRecord = await findTaskRecord(db, req.params.id, req.tenantId);
    if (!taskRecord) {
      return ReE(res, { statusCode: 404, statusMessage: 'Task not found' });
    }
    const [comments] = await db.query(
      `SELECT
         c.id,
         c.comment,
         c.created_at AS createdAt,
         JSON_OBJECT(
           'id', u.id,
           'name', CONCAT(u.first_name, ' ', u.last_name)
         ) AS author
       FROM task_comments c
       INNER JOIN users u ON u.id = c.user_id AND u.tenant_id = ?
       WHERE c.task_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [req.tenantId, taskRecord.id],
    );
    ReS(res, {
      status: true,
      statusCode: 200,
      statusMessage: 'Task comments fetched successfully',
      data: { comments },
    });
  } catch (error) {
    console.error('Failed to fetch task comments:', error);
    ReE(res, { statusCode: 500, statusMessage: 'Failed to fetch task comments' });
  }
};

export const addTaskComment = async (req, res) => {
  try {
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
    if (!comment || comment.length > 5000) {
      return ReE(res, {
        statusCode: 400,
        statusMessage: 'Comment is required and must be 5000 characters or fewer',
      });
    }

    const createdComment = await executeTransaction(async (connection) => {
      const taskRecord = await findTaskRecord(
        connection,
        req.params.id,
        req.tenantId,
      );
      if (!taskRecord) throw taskError('Task not found', 404);
      const [result] = await connection.query(
        `INSERT INTO task_comments (task_id, user_id, comment)
         VALUES (?, ?, ?)`,
        [taskRecord.id, req.userId, comment],
      );
      await connection.query(
        `INSERT INTO tasks_history
           (task_id, user_id, action_type, field_name, new_value)
         VALUES (?, ?, 'COMMENT_ADDED', 'comment', ?)`,
        [taskRecord.id, req.userId, comment],
      );
      const [rows] = await connection.query(
        `SELECT c.id, c.comment, c.created_at AS createdAt,
           JSON_OBJECT(
             'id', u.id,
             'name', CONCAT(u.first_name, ' ', u.last_name)
           ) AS author
         FROM task_comments c
         INNER JOIN users u ON u.id = c.user_id AND u.tenant_id = ?
         WHERE c.id = ?`,
        [req.tenantId, result.insertId],
      );
      return rows[0];
    });

    ReS(res, {
      status: true,
      statusCode: 201,
      statusMessage: 'Task comment added successfully',
      data: { comment: createdComment },
    });
  } catch (error) {
    const statusCode = error.statusCode ?? 500;
    if (statusCode === 500) console.error('Failed to add task comment:', error);
    ReE(res, {
      statusCode,
      statusMessage: statusCode === 500 ? 'Failed to add task comment' : error.message,
    });
  }
};

export const getTaskHistory = async (req, res) => {
  try {
    const taskRecord = await findTaskRecord(db, req.params.id, req.tenantId);
    if (!taskRecord) {
      return ReE(res, { statusCode: 404, statusMessage: 'Task not found' });
    }
    const [history] = await db.query(
      `SELECT
         h.id,
         h.action_type AS actionType,
         h.field_name AS fieldName,
         h.old_value AS oldValue,
         h.new_value AS newValue,
         h.created_at AS createdAt,
         JSON_OBJECT(
           'id', u.id,
           'name', CONCAT(u.first_name, ' ', u.last_name)
         ) AS actor
       FROM tasks_history h
       INNER JOIN users u ON u.id = h.user_id AND u.tenant_id = ?
       WHERE h.task_id = ?
       ORDER BY h.created_at DESC, h.id DESC
       LIMIT 100`,
      [req.tenantId, taskRecord.id],
    );
    ReS(res, {
      status: true,
      statusCode: 200,
      statusMessage: 'Task history fetched successfully',
      data: { history },
    });
  } catch (error) {
    console.error('Failed to fetch task history:', error);
    ReE(res, { statusCode: 500, statusMessage: 'Failed to fetch task history' });
  }
};

export const deleteTask = async (req, res) => {
  try {
    ReS(res, {
      status: true,
      statusCode: 200,
      statusMessage: 'Task deleted successfully',
      data: {
        taskdata: {},
      },
    });
  } catch (error) {
    ReE(res, {
      error: error,
    });
  }
};

export const tasksDataTable = async (req, res) => {
  try {
    const { page: requestedPage = '1', pageSize: requestedPageSize = '20' } =
      req.query;
    const { projectId, assignedToMe } = req.query;
    const tenantId = req.tenantId;

    const page = Number(requestedPage);
    const pageSize = Number(requestedPageSize);

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 100
    ) {
      return ReE(res, {
        statusCode: 400,
        statusMessage:
          'Page must be positive and pageSize must be between 1 and 100',
      });
    }

    const isProjectQuery = projectId !== undefined;
    const isMyTasksQuery = assignedToMe === 'true';
    if (isProjectQuery === isMyTasksQuery) {
      return ReE(res, {
        statusCode: 400,
        statusMessage: 'Provide either a projectId or assignedToMe=true',
      });
    }

    if (isProjectQuery && !/^\d+$/.test(projectId)) {
      return ReE(res, {
        statusCode: 400,
        statusMessage: 'projectId must be a valid project ID',
      });
    }

    if (isMyTasksQuery && !req.userId) {
      return ReE(res, {
        statusCode: 401,
        statusMessage: 'Authenticated user ID is missing',
      });
    }

    const offset = (page - 1) * pageSize;
    const filterSql = isProjectQuery ? 't.project_id = ?' : 't.assignee_id = ?';
    const filterValue = isProjectQuery ? projectId : req.userId;
    const queryValues = [tenantId, filterValue];

    const headers = [
      { fieldName: 'select', key: 'select', label: '' },
      { fieldName: 'taskName', key: 'taskName', label: 'Task Name' },
      {
        fieldName: 'taskDescription',
        key: 'taskDescription',
        label: 'Description',
      },
      ...(isMyTasksQuery
        ? [{ fieldName: 'projectName', key: 'projectName', label: 'Project' }]
        : []),
      { fieldName: 'priority', key: 'priority', label: 'Priority' },
      { fieldName: 'status', key: 'status', label: 'Status' },
      { fieldName: 'dueDate', key: 'dueDate', label: 'Due Date' },
      { fieldName: 'assignee', key: 'assignee', label: 'Assignee' },
    ];

    const [tasks] = await db.query(
      `
        SELECT
          t.id AS taskId,
          t.task_name AS taskName,
          t.description AS taskDescription,
          p.project_name AS projectName,
          pri.priority_name AS priority,
          ps.status_name AS status,
          DATE_FORMAT(t.end_date, '%Y-%m-%d') AS dueDate,
          CONCAT(u.first_name, ' ', u.last_name) AS assignee
        FROM tasks t
        INNER JOIN projects p
          ON p.id = t.project_id
          AND p.tenant_id = t.tenant_id
        LEFT JOIN app_priorities pri
          ON pri.id = t.priority_id
        LEFT JOIN project_statuses ps
          ON ps.id = t.status_id
        LEFT JOIN users u
          ON u.id = t.assignee_id
          AND u.tenant_id = t.tenant_id
        WHERE t.tenant_id = ?
          AND ${filterSql}
        ORDER BY t.created_at DESC
        LIMIT ? OFFSET ?
        `,
      [...queryValues, pageSize, offset],
    );

    const [countResult] = await db.query(
      `
        SELECT COUNT(*) AS totalItems
        FROM tasks t
        WHERE t.tenant_id = ?
          AND ${filterSql}
        `,
      queryValues,
    );

    const totalItems = countResult[0].totalItems;
    const totalPages = Math.ceil(totalItems / pageSize);

    return ReS(res, {
      status: true,
      statusMessage: 'Tasks fetched successfully',
      statusCode: 200,
      data: {
        headers,
        items: tasks,
        pagination: {
          page,
          pageSize,
          totalItems,
          totalPages,
        },
      },
    });
  } catch (error) {
    console.error('Failed to fetch tasks table data:', error);
    return ReE(res, {
      error,
      statusMessage: 'Failed to fetch tasks',
    });
  }
};
