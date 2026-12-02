const userSchema = `#graphql

type UserOption {
  id: ID!
  name: String!
}

type UserCard {
  id: ID!
  name: String!
  email: String!
  role: String
  status: String
}

type UserStatusData {
  userStatus: String!
}

type UpdateMyStatusResponse {
  status: Boolean!
  statusMessage: String!
  data: UserStatusData!
}

type Query {
  userOptions: [UserOption!]!
  userCards: [UserCard!]!
}

type Mutation {
  updateMyStatus(userStatus: String!): UpdateMyStatusResponse!
}

`;

export default userSchema;