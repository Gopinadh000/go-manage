export const UPDATE_MY_STATUS_MUTATION = `
  mutation UpdateMyStatus($userStatus: String!) {
    updateMyStatus(userStatus: $userStatus) {
      status
      statusMessage
      data {
        userStatus
      }
    }
  }
`
