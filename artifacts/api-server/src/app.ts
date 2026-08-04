import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const pgErr = extractPostgresError(err);
  if (pgErr && pgErr.code === "23503") {
    const detail = pgErr.detail ?? "A referenced record does not exist.";
    res.status(400).json({ error: `Foreign key violation: ${detail}` });
    return;
  }
  if (pgErr && pgErr.code === "23505") {
    const detail = pgErr.detail ?? "";
    const field = detail.match(/\(([^)]+)\)=/)?.[1];
    const fieldLabel = field === "key" ? "project key" : field === "email" ? "email address" : "record";
    res.status(409).json({ error: `A ${fieldLabel} already exists.` });
    return;
  }
  logger.error(err);
  res.status(500).json({ error: "Internal server error" });
});

type PostgresError = { code: string; detail?: string };

function extractPostgresError(err: unknown): PostgresError | null {
  if (typeof err !== "object" || err === null) return null;
  if ("code" in err) return err as PostgresError;
  const cause = (err as { cause?: unknown }).cause;
  if (typeof cause === "object" && cause !== null && "code" in cause) {
    return cause as PostgresError;
  }
  return null;
}

export default app;
