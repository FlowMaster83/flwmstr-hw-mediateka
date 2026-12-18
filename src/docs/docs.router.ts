import { readFileSync } from "node:fs";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { parse } from "yaml";

const OPENAPI_PATH = new URL("../../docs/openapi.yaml", import.meta.url);

export const openApiDocument = parse(
  readFileSync(OPENAPI_PATH, "utf8"),
) as swaggerUi.JsonObject;

export const docsRouter = Router();

docsRouter.use(swaggerUi.serve);
docsRouter.get("/", swaggerUi.setup(openApiDocument));
