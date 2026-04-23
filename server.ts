import express from "express";
import { z } from "zod";

const app = express();

app.use(express.json());

type RpcMethod<TParams, TResult> = {
  schema: z.ZodType<TParams>;
  handler: (params: TParams) => TResult | Promise<TResult>;
};

// zod Schemas
const rpcRequestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  method: z.string(),
  params: z.union([z.array(z.any()), z.object({})]).optional(),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
});

const methods = {
  add: {
    schema: z.tuple([z.number(), z.number()]),
    handler: ([a, b]: [number, number]) => a + b,
  },

  subtract: {
    schema: z.tuple([z.number(), z.number()]),
    handler: ([a, b]: [number, number]) => a - b,
  },
} satisfies Record<string, RpcMethod<any, any>>;

type MethodName = keyof typeof methods;

function success(id: any, result: any) {
  return { jsonrpc: "2.0", result, id };
}

function error(id: any, code: number, message: string) {
  return { jsonrpc: "2.0", error: { code, message }, id };
}

async function handleSingle(body: any) {
  const parseResult = rpcRequestSchema.safeParse(body);

  if (!parseResult.success) {
    return error(null, -32600, "Invalid Request");
  }

  const { method, params, id } = parseResult.data;

  if (method.startsWith("rpc.")) {
    return error(id, -32600, "Reserved method");
  }

  const methodDef = methods[method as MethodName];

  if (!methodDef) {
    return error(id, -32601, "Method not found");
  }

  const paramCheck = methodDef.schema.safeParse(params);

  if (!paramCheck.success) {
    return error(id, -32602, "Invalid params");
  }

  if (id === undefined) {
    try {
      methodDef.handler(paramCheck.data);
    } catch {}
    return null;
  }

  if (typeof id === "number" && !Number.isInteger(id)) {
    return error(id, -32600, "Invalid id");
  }

  try {
    const result = methodDef.handler(paramCheck.data);
    return success(id, result);
  } catch {
    return error(id, -32603, "Internal error");
  }
}

app.post("/", async (req, res) => {
  if (Array.isArray(req.body)) {
    if (req.body.length === 0) {
      return res.json(error(null, -32600, "Invalid Request"));
    }

    const responses = await Promise.all(
      req.body.map(async (r) => handleSingle(r)),
    );

    const filtered = responses.filter(Boolean);

    if (filtered.length === 0) {
      return res.status(204).send();
    }

    return res.json(filtered);
  } else {
    const response = await handleSingle(req.body);

    if (response === null) {
      return res.status(204).send();
    }

    return res.json(response);
  }
});

app.use((err: any, req: any, res: any, next: any) => {
  if (err instanceof SyntaxError) {
    return res.json({
      jsonrpc: "2.0",
      error: { code: -32700, message: "Parse error" },
      id: null,
    });
  }
  next();
});

app.listen(3000, () => {
  console.log("JSON-RPC server running!");
});
