import { gql, useApolloClient, type ApolloClient } from "@apollo/client";
import { usePlatformStore } from "@zstack/zsphere-platform-store";

export async function fetchCurrentUserRoles(apolloClient: ApolloClient<object>) {
  const { data } = await apolloClient.query({
    query: gql`
        query zsvUiPrivileges {
          zsvUiPrivileges {
            systemRoles {
              name
              uuid
            }
            customRoles {
              name
              uuid
            }
            customUIPrivilege
          }
        }
      `,
    fetchPolicy: "no-cache",
    context: { queryDeduplication: false },
  });
  const { systemRoles, customRoles, customUIPrivilege } = data?.zsvUiPrivileges || {};
  return { systemRoles, customRoles, customUIPrivilege };
}

export const useGetRole = () => {
  const setCurrentUser = usePlatformStore((state) => state.setCurrentUser);
  const apolloClient = useApolloClient();

  const getRole = async () => {
    const IAM1 = await fetchCurrentUserRoles(apolloClient);
    setCurrentUser((user) => ({ ...user, IAM1 }));
  };
  return { getRole };
};
