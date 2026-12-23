/**
 * Checks whether the user has a specific grant.
 *
 * @param userGrants - The grants assigned to the user.
 * @param requiredGrant - The grant required to perform the action.
 * @returns `true` if the user has the required grant; otherwise, `false`.
 *
 * @example
 * hasAccess(['user.read', 'user.create'], 'user.read')
 * // => true
 *
 * @example
 * hasAccess(['user.read'], 'user.delete')
 * // => false
 *
 * @example
 * hasAccess(undefined, 'user.read')
 * // => false
 */
export const hasAccess = (
  userGrants: string[] | undefined,
  requiredGrant: string,
): boolean => {
  if (!userGrants) {
    return false;
  }

  return userGrants.includes(requiredGrant);
};

/**
 * Checks whether the user has at least one of the required grants.
 *
 * @param userGrants - The grants assigned to the user.
 * @param requiredGrants - The grants required for the action.
 * @returns `true` if the user has at least one required grant; otherwise, `false`.
 *
 * @example
 * hasAnyAccess(
 *   ['user.read', 'user.create'],
 *   ['user.read', 'user.delete']
 * )
 * // => true
 *
 * @example
 * hasAnyAccess(
 *   ['user.read'],
 *   ['user.update', 'user.delete']
 * )
 * // => false
 *
 * @example
 * hasAnyAccess(undefined, ['user.read', 'user.create'])
 * // => false
 *
 * @example
 * hasAnyAccess(['user.read'], [])
 * // => false
 */
export const hasAnyAccess = (
  userGrants: string[] | undefined,
  requiredGrants: string[],
): boolean => {
  if (!userGrants) {
    return false;
  }

  return requiredGrants.some((grant) => userGrants.includes(grant));
};

/**
 * Checks whether the user has all of the required grants.
 *
 * @param userGrants - The grants assigned to the user.
 * @param requiredGrants - The grants required for the action.
 * @returns `true` if the user has all required grants; otherwise, `false`.
 *
 * @example
 * hasAllAccess(
 *   ['user.read', 'user.create', 'user.update'],
 *   ['user.read', 'user.create']
 * )
 * // => true
 *
 * @example
 * hasAllAccess(
 *   ['user.read', 'user.create'],
 *   ['user.read', 'user.create', 'user.delete']
 * )
 * // => false
 *
 * @example
 * hasAllAccess(undefined, ['user.read'])
 * // => false
 *
 * @example
 * hasAllAccess(['user.read'], [])
 * // => true
 */
export const hasAllAccess = (
  userGrants: string[] | undefined,
  requiredGrants: string[],
): boolean => {
  if (!userGrants) {
    return false;
  }

  return requiredGrants.every((grant) => userGrants.includes(grant));
};

export default {
  hasAccess,
  hasAnyAccess,
  hasAllAccess,
};