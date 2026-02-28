import express from "express";
import { getAuthContext } from "../auth";
import { sendSuccess, sendError } from "../utils/response";
import { NL2CypherService } from "../services/nl2cypher";

const router = express.Router();

router.post("/nl2cypher/parse", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { text } = req.body;

    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return sendError(res, 400, "Query text is required", "BAD_REQUEST");
    }

    const result = await NL2CypherService.parseQuery(text);

    sendSuccess(res, {
      result,
      tenantId: auth.tenantId,
    });
  } catch (error) {
    console.error("Error parsing NL2Cypher query:", error);
    sendError(
      res,
      500,
      "Failed to parse NL2Cypher query",
      "INTERNAL_ERROR",
      error,
    );
  }
});

router.post("/nl2cypher/parse-and-execute", async (req, res) => {
  try {
    const auth = getAuthContext(req);
    const { text } = req.body;

    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return sendError(res, 400, "Query text is required", "BAD_REQUEST");
    }

    const result = await NL2CypherService.parseQuery(text);

    sendSuccess(res, {
      parsed: result,
      executionNote:
        "Cypher execution requires Neo4j integration (coming soon)",
      tenantId: auth.tenantId,
    });
  } catch (error) {
    console.error("Error in NL2Cypher parse and execute:", error);
    sendError(
      res,
      500,
      "Failed to process NL2Cypher query",
      "INTERNAL_ERROR",
      error,
    );
  }
});

export default router;
