import { db } from '../db-config/mysql-config.js';
import { ReE, ReS } from '../utils/Res.utils.js';

const toCount = (value) => Number(value) || 0;

const displayStatus = (value) =>
  String(value ?? '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const taskMetricDefinitions = [
  { label: 'To Do', icon: 'new' },
  { label: 'In Progress', icon: 'inProgress' },
  { label: 'Completed', icon: 'completed' },
  { label: 'On Hold', icon: 'onHold' },
];

const getTaskIcon = (category, label) => {
  const normalized = `${category ?? ''} ${label ?? ''}`
    .toLowerCase()
    .replace(/[_-]+/g, ' ');
  if (normalized.includes('complete') || normalized.includes('done')) {
    return 'completed';
  }
  if (normalized.includes('progress') || normalized.includes('review')) {
    return 'inProgress';
  }
  if (normalized.includes('hold') || normalized.includes('block')) {
    return 'onHold';
  }
  if (
    normalized.includes('todo') ||
    normalized.includes('to do') ||
    normalized.includes('new') ||
    normalized.includes('backlog') ||
    normalized.includes('open')
  ) {
    return 'new';
  }
  return null;
};

const getActivityAction = ({ actionType, fieldName }) => {
  if (actionType === 'TASK_CREATED') return 'created a task';
  if (actionType === 'COMMENT_ADDED') return 'commented on a task';
  if (fieldName) {
    const field = String(fieldName)
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase();
    return `updated ${field}`;
  }
  return 'updated a task';
};

export const getDashboardOverview = async (req, res) => {
  if (req.tenantId == null || req.userId == null) {
    return ReE(res, {
      statusCode: 401,
      statusMessage: 'Authenticated user and tenant are required',
    });
  }

  try {
    const tenantId = req.tenantId;
    const userId = req.userId;
    const [
      [projectStatusRows],
      [taskStatusRows],
      [activityRows],
      [upcomingTaskRows],
    ] = await Promise.all([
      db.query(
        `SELECT project_status AS status, COUNT(*) AS count
         FROM projects
         WHERE tenant_id = ?
         GROUP BY project_status
         ORDER BY project_status`,
        [tenantId],
      ),
      db.query(
        `SELECT ps.status_name AS label,
                ps.status_category AS category,
                COUNT(t.id) AS value
         FROM project_statuses ps
         INNER JOIN projects p
           ON p.id = ps.project_id AND p.tenant_id = ?
         LEFT JOIN tasks t
           ON t.project_id = p.id
          AND t.status_id = ps.id
          AND t.tenant_id = p.tenant_id
          AND t.assignee_id = ?
         WHERE ps.is_active = TRUE
         GROUP BY ps.status_name, ps.status_category
         ORDER BY MIN(ps.display_order), ps.status_name`,
        [tenantId, userId],
      ),
      db.query(
        `SELECT h.id,
                h.action_type AS actionType,
                h.field_name AS fieldName,
                CONCAT_WS(' ', u.first_name, u.last_name) AS actorName,
                t.task_name AS subject,
                p.project_name AS project,
                DATE_FORMAT(h.created_at, '%Y-%m-%dT%H:%i:%s') AS time
         FROM tasks_history h
         INNER JOIN tasks t
           ON t.id = h.task_id AND t.tenant_id = ?
         INNER JOIN projects p
           ON p.id = t.project_id AND p.tenant_id = t.tenant_id
         INNER JOIN users u
           ON u.id = h.user_id AND u.tenant_id = t.tenant_id
         ORDER BY h.created_at DESC, h.id DESC
         LIMIT 5`,
        [tenantId],
      ),
      db.query(
        `SELECT t.id,
                t.task_name AS title,
                p.project_name AS project,
                DATE_FORMAT(t.end_date, '%Y-%m-%d') AS dueDate
         FROM tasks t
         INNER JOIN projects p
           ON p.id = t.project_id AND p.tenant_id = t.tenant_id
         WHERE t.tenant_id = ?
           AND t.assignee_id = ?
           AND t.end_date >= CURRENT_DATE
         ORDER BY t.end_date ASC, t.id DESC
         LIMIT 5`,
        [tenantId, userId],
      ),
    ]);

    const projectStatuses = projectStatusRows.map((row) => ({
      label: displayStatus(row.status),
      value: toCount(row.count),
    }));
    const taskMetricCounts = Object.fromEntries(
      taskMetricDefinitions.map(({ icon }) => [icon, 0]),
    );
    const customTaskMetrics = [];
    taskStatusRows.forEach((row) => {
      const icon = getTaskIcon(row.category, row.label);
      if (icon) {
        taskMetricCounts[icon] += toCount(row.value);
      } else {
        customTaskMetrics.push({
          label: row.label,
          value: toCount(row.value),
          icon: 'new',
        });
      }
    });
    const taskMetrics = [
      ...taskMetricDefinitions.map(({ label, icon }) => ({
        label,
        value: taskMetricCounts[icon],
        icon,
      })),
      ...customTaskMetrics,
    ];
    const taskStatuses = taskStatusRows.map((row) => ({
      label: row.label,
      value: toCount(row.value),
    }));
    const totalProjects = projectStatuses.reduce(
      (total, status) => total + status.value,
      0,
    );
    const completedProjects = projectStatusRows.reduce((total, row) => {
      const status = String(row.status ?? '').toLowerCase();
      return status.includes('complete') || status.includes('done')
        ? total + toCount(row.count)
        : total;
    }, 0);

    return ReS(res, {
      statusMessage: 'Dashboard overview loaded successfully',
      data: {
        projectMetrics: [
          { label: 'Total Projects', value: totalProjects, icon: 'projects' },
          {
            label: 'Completed Projects',
            value: completedProjects,
            icon: 'completed',
          },
        ],
        taskMetrics,
        projectStatuses,
        taskStatuses,
        totalProjects,
        activities: activityRows.map((activity) => ({
          id: activity.id,
          actorName: activity.actorName || 'User',
          action: getActivityAction(activity),
          subject: activity.subject,
          project: activity.project,
          time: activity.time,
        })),
        upcomingTasks: upcomingTaskRows.map((task) => ({
          id: task.id,
          title: task.title,
          project: task.project,
          dueDate: task.dueDate,
          icon: 'task',
        })),
      },
    });
  } catch (error) {
    console.error('Failed to load dashboard overview:', error);
    return ReE(res, {
      statusCode: 500,
      statusMessage: 'Failed to load dashboard overview',
    });
  }
};
