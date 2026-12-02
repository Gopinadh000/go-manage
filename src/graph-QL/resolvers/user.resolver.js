import { updateMyStatus } from '../services/users.service.js';

const userResolver = {
  Query: {
    userOptions: (parent, args, context, info) => {
      console.log({
        parent,
        args,
        context,
        info,
      });
      return [
        { id: 1, name: 'Gopinadh' },
        { id: 2, name: 'Vallabhaneni' },
      ];
    },

    userCards: () => {
      return [
        {
          id: 1,
          name: 'Gopinadh',
          email: 'gopi@gmail.com',
          role: 'Super Admin',
          status: 'active',
        },
      ];
    },
  },

  Mutation: {
    updateMyStatus: (_, { userStatus }, context) =>
      updateMyStatus({
        userId: context.userId,
        tenantId: context.tenantId,
        userStatus,
      }),
  },
};

export default userResolver;
