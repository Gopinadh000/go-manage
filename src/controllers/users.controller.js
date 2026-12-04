import { ReE, ReS } from '../utils/Res.utils.js';
import bcrypt from 'bcryptjs';
import { generateUserId } from '../utils/common.js';
import { db } from '../db-config/mysql-config.js';

const saltRounds = 10;

const serializeProfilePic = (image, mimeType) => {
  if (
    !Buffer.isBuffer(image) ||
    !mimeType ||
    !/^image\/(png|jpe?g|gif|webp|bmp|avif)$/i.test(mimeType)
  ) {
    return null;
  }
  return `data:${mimeType};base64,${image.toString('base64')}`;
};

export const createUserInTenant = async (req, res) => {
  const { firstName, lastName, email, dob, role } = req.body || {};
  const normalizedFirstName =
    typeof firstName === 'string' ? firstName.trim() : '';
  const normalizedLastName =
    typeof lastName === 'string' ? lastName.trim() : '';
  const normalizedEmail =
    typeof email === 'string' ? email.trim().toLowerCase() : '';
  const roleId = Number(role);
  const dobParts =
    typeof dob === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dob)
      ? dob.split('-').map(Number)
      : [];
  const parsedDob =
    dobParts.length === 3
      ? new Date(Date.UTC(dobParts[0], dobParts[1] - 1, dobParts[2]))
      : null;
  const validDob =
    parsedDob !== null &&
    parsedDob.getUTCFullYear() === dobParts[0] &&
    parsedDob.getUTCMonth() === dobParts[1] - 1 &&
    parsedDob.getUTCDate() === dobParts[2];

  if (
    normalizedFirstName.length < 2 ||
    normalizedLastName.length < 2 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    !validDob ||
    !Number.isSafeInteger(roleId) ||
    roleId <= 0
  ) {
    return ReE(res, {
      status: false,
      statusCode: 400,
      statusMessage: 'Enter valid user details and select a role',
    });
  }

  if (!req.userId || !req.tenantId) {
    return ReE(res, {
      statusCode: 401,
      statusMessage: 'Authenticated tenant and user are required',
    });
  }

  try {
    const [creatorPermissions] = await db.query(
      `SELECT u.role_id AS roleId
       FROM users u
       JOIN role_permissions rp ON rp.role_id = u.role_id
       JOIN app_permissions ap ON ap.id = rp.permission_id
       WHERE u.id = ? AND u.tenant_id = ?
         AND ap.permission_name = 'users:create'
       LIMIT 1`,
      [req.userId, req.tenantId],
    );
    if (!creatorPermissions.length) {
      return ReE(res, {
        statusCode: 403,
        statusMessage: 'You do not have permission to add workspace users',
      });
    }

    const [roles] = await db.query(
      `SELECT id
       FROM app_roles
       WHERE id = ? AND (tenant_id IS NULL OR tenant_id = ?)
       LIMIT 1`,
      [roleId, req.tenantId],
    );
    if (!roles.length) {
      return ReE(res, {
        statusCode: 400,
        statusMessage: 'The selected role is not available in this workspace',
      });
    }

    const [unassignablePermissions] = await db.query(
      `SELECT 1
       FROM role_permissions target_permission
       LEFT JOIN role_permissions creator_permission
         ON creator_permission.role_id = ?
        AND creator_permission.permission_id = target_permission.permission_id
       WHERE target_permission.role_id = ?
         AND creator_permission.id IS NULL
       LIMIT 1`,
      [creatorPermissions[0].roleId, roleId],
    );
    if (unassignablePermissions.length) {
      return ReE(res, {
        statusCode: 403,
        statusMessage: 'You cannot assign a role with permissions you do not have',
      });
    }

    const [existingUsers] = await db.query(
      'SELECT id FROM users WHERE tenant_id = ? AND email = ? LIMIT 1',
      [req.tenantId, normalizedEmail],
    );
    if (existingUsers.length) {
      return ReE(res, {
        statusCode: 409,
        statusMessage: 'A user with this email already exists in the workspace',
      });
    }

    const formattedFirstName =
      normalizedFirstName.charAt(0).toUpperCase() +
      normalizedFirstName.slice(1).toLowerCase();
    const formattedLastName =
      normalizedLastName.charAt(0).toUpperCase() +
      normalizedLastName.slice(1).toLowerCase();
    const dobYear = new Date(`${dob}T00:00:00`).getFullYear();

    const password = `${formattedFirstName}${formattedLastName}@${dobYear}`;

    const hashedPassword = await bcrypt.hash(password, saltRounds);
    const userPublicId = generateUserId();

    await db.query(
      `INSERT INTO users
         (public_id, tenant_id, role_id, first_name, last_name, email, dob, password_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userPublicId,
        req.tenantId,
        roleId,
        normalizedFirstName,
        normalizedLastName,
        normalizedEmail,
        dob,
        hashedPassword,
      ],
    );

    return ReS(res, {
      status: true,
      statusCode: 201,
      statusMessage: 'User added to the workspace successfully',
      data: { userPublicId },
    });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      return ReE(res, {
        statusCode: 409,
        statusMessage: 'A user with this email already exists in the workspace',
      });
    }
    console.error('Failed to add user to workspace:', error);
    return ReE(res, {
      statusCode: 500,
      statusMessage: 'Failed to add user to the workspace',
    });
  }
};

export const getUsersTable = async (req, res) => {
  const reqQuery = req.query;
  try {
    const tenantId = req.tenantId;

    const page = Number(reqQuery.page) || 1;
    const pageSize = Number(reqQuery.pageSize) || 5;

    const offset = (page - 1) * pageSize;

    const [users] = await db.query(
      `
      SELECT 
       u.id as userid,
       u.public_id AS userPublicId,
        u.first_name AS firstName,
        u.last_name AS lastName,
        CONCAT_WS(' ', u.first_name, u.last_name) AS fullName,
        u.email,
        u.profile_pic AS profilePicBlob,
        u.profile_pic_mime_type AS profilePicMimeType,
        u.user_status AS status,
        JSON_OBJECT( 'id' , r.id,  'value' , r.id , 'label' , r.name ) AS role
      FROM users u
      LEFT JOIN app_roles r ON r.id = u.role_id
      WHERE u.tenant_id = ? 
      LIMIT ? OFFSET ?`,
      [tenantId, pageSize, offset],
    );
    const userItems = users.map((user) => {
      const { profilePicBlob, profilePicMimeType, ...userData } = user;
      return {
        ...userData,
        profilePic: serializeProfilePic(profilePicBlob, profilePicMimeType),
      };
    });

    const [countResult] = await db.query(
      `SELECT COUNT(*) AS totalItems FROM users  WHERE tenant_id = ? `,
      [tenantId],
    );

    const totalItems = countResult[0].totalItems;

    const totalPages = Math.ceil(totalItems / pageSize);

    const headers = [
      {
        fieldName: 'select',
        key: 'select',
        label: '',
      },
      {
        fieldName: 'fullName',
        key: 'fullName',
        label: 'User',
      },
      {
        fieldName: 'email',
        key: 'email',
        label: 'Email',
      },
      {
        fieldName: 'role',
        key: 'role',
        label: 'Role',
        customCell: true,
      },
      {
        fieldName: 'status',
        key: 'status',
        label: 'Status',
      },
      {
        fieldName: 'action',
        key: 'action',
        label: 'Action',
      },
    ];

    return ReS(res, {
      status: true,
      statusMessage: '',
      statusCode: 200,
      data: {
        headers: headers,
        items: userItems,
        pagination: {
          page,
          pageSize,
          totalItems,
          totalPages,
        },
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      status: false,
      statusCode: 500,
      message: 'Failed to fetch users',
    });
  }
};
