export function isInvalidAccessTokenError(error) {
  return error?.status === 400 ||
    error?.status === 401 ||
    (error?.status === 403 && error?.code === "bad_jwt");
}
