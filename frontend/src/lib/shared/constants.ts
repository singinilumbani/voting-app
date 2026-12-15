export const TOKEN_PREFIX = "TK";
export const TOKEN_LENGTH = 12;
export const TOKEN_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const PASSWORD_HASH_ALGORITHM = "pbkdf2-sha256";
export const PASSWORD_POLICY = Object.freeze({
  minimumLength: 12,
  maximumLength: 128,
});
