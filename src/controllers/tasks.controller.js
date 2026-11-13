import { ReS, ReE } from '../utils/Res.utils.js';
import { db, executeTransaction } from '../db-config/mysql-config.js';
import { generateTaskId } from '../utils/common.js';

const taskError = (message, statusCode = 400) =>
  Object.assign(new Error(message), { statusCode });

const isProvided = (value) =>
  value !== undefined && value !== null && value !== '';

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
    ReS(res, {
      status: true,
      statusCode: 200,
      statusMessage: 'Task fetched successfully',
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

export const updateTask = async (req, res) => {
  try {
    ReS(res, {
      status: true,
      statusCode: 200,
      statusMessage: 'Task updated successfully',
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
