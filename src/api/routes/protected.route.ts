import { FastifyInstance } from "fastify";

export async function protectedRoutes(app: FastifyInstance): Promise<void> {
  app.get("/whoami", async () => {
    return {
      authenticated: true,
      timestamp: new Date().toISOString(),
      message: "You provided a valid API key",
    };
  });
}
