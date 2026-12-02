import { db } from '../../db-config/mysql-config.js';

const userStatuses = new Set(['active', 'inactive']);

export const updateMyStatus = async ({ userId, tenantId, userStatus }) => {
  const normalizedStatus = String(userStatus).toLowerCase();
  if (!userStatuses.has(normalizedStatus)) {
    throw new Error('Status must be either active or inactive');
  }

  if (!userId || !tenantId) {
    throw new Error('Authenticated user and tenant are required');
  }

  await db.query(
    `UPDATE users
     SET user_status = ?
     WHERE id = ? AND tenant_id = ?`,
    [normalizedStatus, userId, tenantId],
  );

  const [users] = await db.query(
    `SELECT user_status AS userStatus
     FROM users
     WHERE id = ? AND tenant_id = ?
     LIMIT 1`,
    [userId, tenantId],
  );

  if (!users.length) {
    throw new Error('Authenticated user was not found');
  }

  return {
    status: true,
    statusMessage: 'Your status was updated successfully',
    data: { userStatus: users[0].userStatus },
  };
};