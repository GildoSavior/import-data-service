import { FastifyInstance } from "fastify";
import { z } from "zod";
import { OpportunityRepository } from "../../persistence/repositories/OpportunityRepository.js";
import { AlertNotifiedRepository } from "../../persistence/repositories/AlertNotifiedRepository.js";
import { TelegramMessageFormatter } from "../../services/TelegramMessageFormatter.js";
import { opportunityListQuerySchema } from "../schemas/opportunities.schema.js";
import { paginated } from "../schemas/pagination.js";
import { ValidationError, NotFoundError } from "../errors/index.js";
import { AlertAction, AlertType } from "../../domain/AlertNotified.js";

const oppRepo = new OpportunityRepository();
const alertRepo = new AlertNotifiedRepository();
const formatter = new TelegramMessageFormatter();

const productIdParamSchema = z.object({
  productId: z.coerce.number().int().positive(),
});

const actionBodySchema = z.object({
  action: z.enum(["bought", "ignored", "radar"]),
  alertType: z
    .enum(["opportunity_detected", "price_drop", "back_in_stock"])
    .default("opportunity_detected"),
});

export async function opportunitiesRoutes(app: FastifyInstance): Promise<void> {
  // GET /opportunities — listagem paginada (já existe)
  app.get("/opportunities", async (request) => {
    const parsed = opportunityListQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new ValidationError("Invalid query", parsed.error.flatten());
    }
    const q = parsed.data;

    const result = await oppRepo.findOpportunities({
      marketplace: q.marketplace,
      minDiscountPct: q.minDiscountPct,
      maxPriceUsd: q.maxPrice,
      limit: q.limit,
      offset: q.offset,
      cardGroup: q.cardGroup,
      exchangeRate: q.exchangeRate,
    });

    return paginated(result.items, result.total, {
      limit: q.limit,
      offset: q.offset,
    });
  });

  // GET /opportunities/pending-alerts — oportunidades ainda NÃO notificadas
  // (o n8n chama este endpoint a cada 30 min)
  app.get("/opportunities/pending-alerts", async (request) => {
    const parsed = opportunityListQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new ValidationError("Invalid query", parsed.error.flatten());
    }
    const q = parsed.data;

    // Buscar TODAS oportunidades primeiro (a view já limita para últimas 24h)
    const all = await oppRepo.findOpportunities({
      marketplace: q.marketplace,
      minDiscountPct: q.minDiscountPct,
      maxPriceUsd: q.maxPrice,
      limit: 100, // buscamos até 100, depois filtramos localmente
      offset: 0,
      cardGroup: q.cardGroup ?? "local",
      exchangeRate: q.exchangeRate,
    });

    // Filtrar as já notificadas
    const pending = [];
    for (const opp of all.items) {
      const notified = await alertRepo.wasNotified(
        opp.productId,
        "opportunity_detected"
      );
      if (!notified) {
        const message = formatter.formatOpportunityAlert(opp);
        pending.push({
          ...opp,
          telegram: message, // n8n usa: message.text e message.replyMarkup
        });
        if (pending.length >= q.limit) break;
      }
    }

    return {
      items: pending,
      total: pending.length,
    };
  });

  // POST /opportunities/:productId/mark-notified — marca como notificada
  // (o n8n chama após enviar a mensagem no Telegram)
  app.post("/opportunities/:productId/mark-notified", async (request, reply) => {
    const parsed = productIdParamSchema.safeParse(request.params);
    if (!parsed.success) {
      throw new ValidationError("Invalid productId", parsed.error.flatten());
    }
    const bodyParsed = z
      .object({
        alertType: z
          .enum(["opportunity_detected", "price_drop", "back_in_stock"])
          .default("opportunity_detected"),
        metadata: z.record(z.unknown()).optional(),
      })
      .safeParse(request.body ?? {});
    if (!bodyParsed.success) {
      throw new ValidationError("Invalid body", bodyParsed.error.flatten());
    }

    await alertRepo.markNotified(
      parsed.data.productId,
      bodyParsed.data.alertType as AlertType,
      bodyParsed.data.metadata
    );

    reply.code(204).send();
  });

  // POST /opportunities/:productId/action — regista ação do utilizador
  // (o n8n chama quando o utilizador clica num botão inline no Telegram)
  app.post("/opportunities/:productId/action", async (request, reply) => {
    const paramsParsed = productIdParamSchema.safeParse(request.params);
    if (!paramsParsed.success) {
      throw new ValidationError("Invalid productId", paramsParsed.error.flatten());
    }
    const bodyParsed = actionBodySchema.safeParse(request.body);
    if (!bodyParsed.success) {
      throw new ValidationError("Invalid body", bodyParsed.error.flatten());
    }

    const opp = await oppRepo.findByProductId(paramsParsed.data.productId);
    if (!opp) {
      throw new NotFoundError(`Product ${paramsParsed.data.productId} not found`);
    }

    await alertRepo.recordAction(
      paramsParsed.data.productId,
      bodyParsed.data.alertType as AlertType,
      bodyParsed.data.action as AlertAction
    );

    reply.code(204).send();
  });
}
