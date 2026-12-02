import { db, executeTransaction } from '../db-config/mysql-config.js';
import { ReS } from '../utils/Res.utils.js';

const defaultProjectStatuses = [
  { name: 'New', category: 'NEW' },
  { name: 'In Progress', category: 'IN_PROGRESS' },
  { name: 'On Hold', category: 'ON_HOLD' },
  { name: 'Done', category: 'DONE' },
];

const categoryToDatabase = {
  new: 'NEW',
  inprogress: 'IN_PROGRESS',
  onhold: 'ON_HOLD',
  done: 'DONE',
  todo: 'NEW',
};

const categoryToClient = {
  NEW: 'new',
  TODO: 'new',
  IN_PROGRESS: 'inprogress',
  ON_HOLD: 'onhold',
  DONE: 'done',
};

const findProjectId = async (executor, tenantId, identifier) => {
  const projectIdentifier = String(identifier ?? '');
  const isDatabaseId = /^\d+$/.test(projectIdentifier);
  const [projects] = await executor.query(
    `SELECT id
     FROM projects
     WHERE tenant_id = ? AND ${isDatabaseId ? 'id = ?' : 'public_id = ?'}
     LIMIT 1`,
    [tenantId, projectIdentifier],
  );
  return projects[0]?.id ?? null;
};

const findUserByPublicId = async (executor, tenantId, publicId) => {
  const [users] = await executor.query(
    `SELECT id, public_id
     FROM users
     WHERE tenant_id = ? AND public_id = ?
     LIMIT 1`,
    [tenantId, publicId],
  );
  return users[0] ?? null;
};

const seedDefaultProjectStatuses = async (executor, projectId) => {
  const [activeStatuses] = await executor.query(
    `SELECT id
     FROM project_statuses
     WHERE project_id = ? AND is_active = TRUE
     LIMIT 1`,
    [projectId],
  );
  if (activeStatuses.length) return;

  for (const [index, status] of defaultProjectStatuses.entries()) {
    await executor.query(
      `INSERT IGNORE INTO project_statuses (
         project_id, status_name, status_category, display_order, is_default
       ) VALUES (?, ?, ?, ?, ?)`,
      [projectId, status.name, status.category, index, index === 0],
    );
  }
};

const readProjectStatuses = async (executor, projectId) => {
  const [statuses] = await executor.query(
    `SELECT id, status_name AS name, status_category AS category,
            display_order AS displayOrder, is_default AS isDefault
     FROM project_statuses
     WHERE project_id = ? AND is_active = TRUE
     ORDER BY display_order, id`,
    [projectId],
  );
  return statuses.map((status) => {
    const category = categoryToClient[String(status.category).toUpperCase()];
    if (!category) {
      throw new Error(
        `Unsupported project status category: ${status.category}`,
      );
    }
    return { ...status, id: String(status.id), category };
  });
};

const projectError = (res, error, message = 'Project request failed') => {
  console.error(message, error);
  const statusCode =
    error.statusCode || (error.code === 'ER_DUP_ENTRY' ? 409 : 500);
  const statusMessage =
    error.statusCode || error.code === 'ER_DUP_ENTRY'
      ? error.code === 'ER_DUP_ENTRY'
        ? 'A project status with this name already exists'
        : error.message
      : message;
  return res.status(statusCode).json({
    status: false,
    statusCode,
    statusMessage,
  });
};

//Projects Data Table

export const projectsDataTable = async (req, res) => {
  const reqQuery = req?.query;
  const tenantId = req.tenantId;

  const page = Number(reqQuery.page) || 1;
  const pageSize = Number(reqQuery.pageSize) || 20;

  const offset = (page - 1) * pageSize;

  const headers = [
    {
      fieldName: 'select',
      key: 'select',
      label: '',
    },
    {
      fieldName: 'projectName',
      key: 'projectName',
      label: 'Project Name',
    },
    {
      fieldName: 'projectkey',
      key: 'projectkey',
      label: 'Project Key',
      customCell: true,
    },
    {
      fieldName: 'description',
      key: 'description',
      label: 'Description',
    },
    {
      fieldName: 'tasks_count',
      key: 'tasks_count',
      label: 'Tasks Count',
    },
    {
      fieldName: 'projectOwner',
      key: 'projectOwner',
      label: 'Project Owner',
      customCell: true,
    },
    {
      fieldName: 'status',
      key: 'status',
      label: 'Status',
      customCell: true,
    },
    {
      fieldName: 'action',
      key: 'action',
      label: 'Action',
    },
  ];

  const [projects] = await db.query(
    `
      SELECT 
      p.id as projectid,
      p.public_id as projectPublicId,
      p.project_name as projectName,
      p.project_icon AS projectIcon,
       p.description,
         p.project_key AS projectkey, 
         p.project_status AS status ,
         p.start_date as startDate , 
         p.end_date as endDate ,
         p.created_at,
         p.created_by ,
         JSON_OBJECT( 'id' , u.id,  'value' , u.id , 'label' , u.first_name ) AS  projectOwner,
         (
           SELECT COUNT(*)
           FROM tasks t
           WHERE t.project_id = p.id
             AND t.tenant_id = p.tenant_id
         ) AS tasks_count
         FROM projects p
         LEFT JOIN users u ON u.id = p.owner_id
         WHERE p.tenant_id = ? 
          LIMIT ? OFFSET ?
         `,
    [tenantId, pageSize, offset],
  );

  const [countResult] = await db.query(
    `SELECT COUNT(*) AS totalItems FROM projects  WHERE tenant_id = ? `,
    [tenantId],
  );
  const totalItems = countResult[0].totalItems;
  const totalPages = Math.ceil(totalItems / pageSize);

  try {
    return ReS(res, {
      status: true,
      statusMessage: '',
      statusCode: 200,
      data: {
        headers: headers,
        items: projects,
        pagination: {
          page,
          pageSize,
          totalItems,
          totalPages,
        },
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: error.message });
  }
};

export const getAllProjectMembers = async (req, res) => {
  const tenantId = req.tenantId;

  try {
    const [projectmembers] = await db.query(
      `SELECT
             public_id AS id,
             CONCAT(first_name, ' ', last_name) AS label,
             id AS value
           FROM users
           WHERE tenant_id = ?
         `,
      [tenantId],
    );
    return ReS(res, {
      status: true,
      statusMessage: '',
      statusCode: 200,
      data: { members: projectmembers },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProjectDetails = async (req, res) => {
  try {
    const projectId = await findProjectId(
      db,
      req.tenantId,
      req.params.projectId,
    );
    if (!projectId) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        statusMessage: 'Project not found',
      });
    }

    const [projects] = await db.query(
      `SELECT p.id, p.project_name AS name, p.description,
              p.project_icon AS icon, p.project_key AS \`key\`
       FROM projects p
       WHERE p.id = ? AND p.tenant_id = ?
       LIMIT 1`,
      [projectId, req.tenantId],
    );
    return ReS(res, {
      status: true,
      statusMessage: '',
      statusCode: 200,
      data: { project: projects[0] },
    });
  } catch (error) {
    return projectError(res, error, 'Could not load project details');
  }
};

export const getProjectMembers = async (req, res) => {
  try {
    const projectId = await findProjectId(
      db,
      req.tenantId,
      req.params.projectId,
    );
    if (!projectId) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        statusMessage: 'Project not found',
      });
    }

    const [members] = await db.query(
      `SELECT u.public_id AS id,
              CONCAT_WS(' ', u.first_name, u.last_name) AS name,
              COALESCE(r.name, '') AS role,
              (pm.user_id IS NOT NULL OR p.owner_id = u.id) AS isMember,
              (p.owner_id = u.id) AS isOwner
       FROM users u
       INNER JOIN projects p
         ON p.id = ? AND p.tenant_id = u.tenant_id
       LEFT JOIN project_members pm
         ON pm.project_id = p.id AND pm.user_id = u.id
       LEFT JOIN app_roles r
         ON r.id = u.role_id
       WHERE u.tenant_id = ?
       ORDER BY isMember DESC, u.first_name, u.last_name`,
      [projectId, req.tenantId],
    );

    return ReS(res, {
      status: true,
      statusMessage: '',
      statusCode: 200,
      data: { members },
    });
  } catch (error) {
    return projectError(res, error, 'Could not load project members');
  }
};

export const addProjectMember = async (req, res) => {
  const userPublicId = String(req.body?.userId ?? '');
  if (!userPublicId) {
    return res.status(400).json({
      status: false,
      statusCode: 400,
      statusMessage: 'A user ID is required',
    });
  }

  try {
    const projectId = await findProjectId(
      db,
      req.tenantId,
      req.params.projectId,
    );
    if (!projectId) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        statusMessage: 'Project not found',
      });
    }
    const user = await findUserByPublicId(db, req.tenantId, userPublicId);
    if (!user) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        statusMessage: 'User not found in this workspace',
      });
    }

    await db.query(
      `INSERT IGNORE INTO project_members (tenant_id, project_id, user_id)
       VALUES (?, ?, ?)`,
      [req.tenantId, projectId, user.id],
    );
    return ReS(res, {
      status: true,
      statusMessage: 'Project member added',
      statusCode: 200,
      data: { userId: user.public_id },
    });
  } catch (error) {
    return projectError(res, error, 'Could not add project member');
  }
};

export const removeProjectMember = async (req, res) => {
  try {
    const projectId = await findProjectId(
      db,
      req.tenantId,
      req.params.projectId,
    );
    if (!projectId) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        statusMessage: 'Project not found',
      });
    }
    const user = await findUserByPublicId(db, req.tenantId, req.params.userId);
    if (!user) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        statusMessage: 'User not found in this workspace',
      });
    }

    const [projects] = await db.query(
      `SELECT owner_id AS ownerId
       FROM projects
       WHERE id = ? AND tenant_id = ?`,
      [projectId, req.tenantId],
    );
    if (Number(projects[0]?.ownerId) === Number(user.id)) {
      return res.status(409).json({
        status: false,
        statusCode: 409,
        statusMessage: 'Change the project owner before removing them',
      });
    }

    await db.query(
      `DELETE FROM project_members
       WHERE project_id = ? AND user_id = ? AND tenant_id = ?`,
      [projectId, user.id, req.tenantId],
    );
    return ReS(res, {
      status: true,
      statusMessage: 'Project member removed',
      statusCode: 200,
      data: { userId: user.public_id },
    });
  } catch (error) {
    return projectError(res, error, 'Could not remove project member');
  }
};

export const updateProjectOwner = async (req, res) => {
  const ownerPublicId = String(req.body?.ownerId ?? '');
  if (!ownerPublicId) {
    return res.status(400).json({
      status: false,
      statusCode: 400,
      statusMessage: 'An owner ID is required',
    });
  }

  try {
    const owner = await executeTransaction(async (connection) => {
      const projectId = await findProjectId(
        connection,
        req.tenantId,
        req.params.projectId,
      );
      if (!projectId) {
        throw Object.assign(new Error('Project not found'), {
          statusCode: 404,
        });
      }

      const user = await findUserByPublicId(
        connection,
        req.tenantId,
        ownerPublicId,
      );
      if (!user) {
        throw Object.assign(new Error('User not found in this workspace'), {
          statusCode: 404,
        });
      }

      await connection.query(
        `INSERT IGNORE INTO project_members (tenant_id, project_id, user_id)
         VALUES (?, ?, ?)`,
        [req.tenantId, projectId, user.id],
      );
      await connection.query(
        `UPDATE projects
         SET owner_id = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND tenant_id = ?`,
        [user.id, projectId, req.tenantId],
      );
      return user.public_id;
    });

    return ReS(res, {
      status: true,
      statusMessage: 'Project owner updated',
      statusCode: 200,
      data: { ownerId: owner },
    });
  } catch (error) {
    return projectError(res, error, 'Could not update project owner');
  }
};

export const getProjectStatuses = async (req, res) => {
  try {
    const projectId = await findProjectId(
      db,
      req.tenantId,
      req.params.projectId,
    );
    if (!projectId) {
      return res.status(404).json({
        status: false,
        statusCode: 404,
        statusMessage: 'Project not found',
      });
    }

    await seedDefaultProjectStatuses(db, projectId);
    const statuses = await readProjectStatuses(db, projectId);
    return ReS(res, {
      status: true,
      statusMessage: '',
      statusCode: 200,
      data: { statuses },
    });
  } catch (error) {
    return projectError(res, error, 'Could not load project statuses');
  }
};

export const updateProjectStatuses = async (req, res) => {
  const providedStatuses = req.body?.statuses;
  if (!Array.isArray(providedStatuses) || providedStatuses.length === 0) {
    return res.status(400).json({
      status: false,
      statusCode: 400,
      statusMessage: 'At least one project status is required',
    });
  }

  const statuses = [];
  const uniqueNames = new Set();
  for (const status of providedStatuses) {
    const name = String(status?.name ?? '').trim();
    const categoryKey = String(status?.category ?? '')
      .toLowerCase()
      .replace(/[\s_-]+/g, '');
    const category = Object.hasOwn(categoryToDatabase, categoryKey)
      ? categoryToDatabase[categoryKey]
      : null;
    if (!name || name.length > 50 || !category) {
      return res.status(400).json({
        status: false,
        statusCode: 400,
        statusMessage:
          'Each status needs a name of up to 50 characters and a valid category',
      });
    }
    const normalizedName = name.toLowerCase();
    if (uniqueNames.has(normalizedName)) {
      return res.status(400).json({
        status: false,
        statusCode: 400,
        statusMessage: 'Project status names must be unique',
      });
    }
    uniqueNames.add(normalizedName);
    statuses.push({ id: String(status.id ?? ''), name, category });
  }

  try {
    const projectId = await executeTransaction(async (connection) => {
      const projectId = await findProjectId(
        connection,
        req.tenantId,
        req.params.projectId,
      );
      if (!projectId) {
        throw Object.assign(new Error('Project not found'), {
          statusCode: 404,
        });
      }

      for (const [index, status] of statuses.entries()) {
        if (/^\d+$/.test(status.id)) {
          const [existing] = await connection.query(
            `SELECT id
             FROM project_statuses
             WHERE id = ? AND project_id = ?`,
            [status.id, projectId],
          );
          if (!existing.length) {
            throw Object.assign(new Error('Project status not found'), {
              statusCode: 404,
            });
          }
          await connection.query(
            `UPDATE project_statuses
             SET status_name = ?, status_category = ?, display_order = ?,
                 is_default = ?, is_active = TRUE
             WHERE id = ? AND project_id = ?`,
            [
              status.name,
              status.category,
              index,
              index === 0,
              status.id,
              projectId,
            ],
          );
        } else {
          await connection.query(
            `INSERT INTO project_statuses (
               project_id, status_name, status_category, display_order, is_default
             ) VALUES (?, ?, ?, ?, ?)`,
            [projectId, status.name, status.category, index, index === 0],
          );
        }
      }
      return projectId;
    });

    const savedStatuses = await readProjectStatuses(db, projectId);
    return ReS(res, {
      status: true,
      statusMessage: 'Project statuses updated',
      statusCode: 200,
      data: { statuses: savedStatuses },
    });
  } catch (error) {
    return projectError(res, error, 'Could not update project statuses');
  }
};
