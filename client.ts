type RpcRequest = {
  jsonrpc: "2.0";
  method: string;
  params?: unknown;
  id: number;
};

async function rpcCall<T>(req: RpcRequest): Promise<T> {
  const res = await fetch("http://localhost:3000", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });

  const data = await res.json();

  if (data.error) {
    throw new Error(data.error.message);
  }

  return data.result;
}

// usage
rpcCall<number>({
  jsonrpc: "2.0",
  method: "subtract",
  params: [2, 3],
  id: 1,
}).then(console.log);