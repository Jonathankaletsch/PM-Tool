const original = process.env["DATABASE_URL"];

if (!original) {
  throw new Error(
    "DATABASE_URL must be set to run the api-server test suite.",
  );
}

export const testDbName = "heliumdb_apiserver_test";

export const adminUrl = original;

const parsed = new URL(original);
parsed.pathname = `/${testDbName}`;
export const testUrl = parsed.toString();
