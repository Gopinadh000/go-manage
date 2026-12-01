import { useEffect } from "react";
import { useApi } from "../../../../../services/api";
import UserCard from "./components/UserCard";

interface UserRecord {
  userPublicId: string
  firstName: string
  lastName: string
  role?: string | { label?: string }
  email: string
  status: string
  profilePic?: string | null
}

interface UsersResponse {
  status: boolean
  statusMessage?: string
  data?: {
    items?: UserRecord[]
  }
}

const UserCards = ({ reloadTable }: { reloadTable: number | string }) => {
  const { GET, data, error, loading, status } = useApi<UsersResponse>()

  useEffect(() => {
    void GET('/users/table?page=1&pageSize=100')
  }, [GET, reloadTable])

  const users = data?.status ? data.data?.items ?? [] : []
  const errorMessage = error?.message || data?.statusMessage || 'Unable to load users.'

  return (
    <div
      className="
        h-full
        custom-scrollbar
        overflow-y-auto
        overflow-x-hidden
        bg-app-bg
        p-4
        tablet:p-5
        laptop:p-6
      "
    >
      <div
        className="
          grid
          grid-cols-1
          gap-4
          tablet:grid-cols-2
          laptop:grid-cols-3
          desktop:grid-cols-4
        "
      >
        {loading || status === "idle" ? (
          <p role="status" className="col-span-full py-8 text-center text-sm text-app-text-muted">
            Loading users...
          </p>
        ) : error || !data?.status ? (
          <p role="alert" className="col-span-full py-8 text-center text-sm text-app-error">
            {errorMessage}
          </p>
        ) : users.length > 0 ? (
          users.map((user) => (
            <UserCard key={user.userPublicId} user={user} />
          ))
        ) : (
          <p className="col-span-full py-8 text-center text-sm text-app-text-muted">
            No users found.
          </p>
        )}
      </div>
    </div>
  );
};

export default UserCards;
